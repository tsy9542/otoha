// Only scheduled events can write. Web requests read the last completed snapshot.
import plan from './repair-plan.json' with {type:'json'};
import index from './recording-index.json' with {type:'json'};
import {safeUpstream} from './upstream.mjs';
import {findRecording,recordingRecord} from './song.mjs';
const key='otoha:catalog:v1', minute=60000;
const clean=x=>String(x||'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const videoId=/^[\w-]{11}$/;
const otherVersion=/\b(?:live|instrumental|remix|karaoke|acoustic|cover|short ver|the first take)\b|カラオケ|弾き語り|ライブ版/i;
const ids=new Map(plan.jobs.map(j=>[j.id,j]));
const json=async url=>(await safeUpstream(url)).json();

export function validRecord(r,pair){
  if(!r||r.id!==pair.record||!r.syncedLyrics||!r.plainLyrics||r.instrumental||
     !/[ぁ-ヿ]/.test(r.plainLyrics)||clean(r.artistName)!==clean(pair.artist)||
     clean(r.trackName)!==clean(pair.title)||!Number.isFinite(r.duration)||
     Math.abs(r.duration-pair.seconds)>2.5)return false;
  const text=[];let last=-1,offset=0;
  const found=r.syncedLyrics.match(/^\[offset:\s*([+-]?\d+)\s*\]/im);
  if(found)offset=Number(found[1])/1000;
  for(const raw of r.syncedLyrics.split(/\r?\n/)){
    const line=raw.trim();
    if(!line||/^\[[a-z][\w-]*:/i.test(line))continue;
    const m=line.match(/^\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]\s*(.*)$/);
    if(!m)return false;
    const t=Number(m[1])*60+Number(m[2])+Number('0.'+(m[3]||0))-offset;
    if(t<0||t>pair.seconds)return false;
    if(!m[4])continue;
    if(t<=last||t>=pair.seconds)return false;
    last=t;text.push(m[4]);
  }
  return text.length>=3&&clean(text.join(''))===clean(r.plainLyrics);
}

async function mediaOK(id){
  if(!videoId.test(id))return false;
  const url='https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+id);
  const data=await json(url);
  return Boolean(data.title&&data.author_name);
}
async function checkPair(id,pair){
  const [media,lyrics]=await Promise.allSettled([mediaOK(id),json('https://lrclib.net/api/get/'+pair.record)]);
  for(const x of [media,lyrics])if(x.status==='rejected'&&!/HTTP (404|410)$/.test(x.reason?.message))throw x.reason;
  return {media:media.value===true,lyrics:validRecord(lyrics.value,pair)};
}

export async function inspectSong(job,previous,round=0){
  const artists=plan.artists[job.artist],titles=job.titles;
  const original=previous?.video||job.audio;
  const pins=previous?[previous.video]:job.pins;
  const blocked=new Set();
  let working=false;
  for(const id of pins){
    const pair=previous?.pair||index[id];
    if(!pair)continue;
    const health=await checkPair(id,pair);
    if(!health.media)blocked.add(id);
    if(health.media&&health.lyrics)working=true;
  }
  if(working&&!blocked.size)return {status:'healthy'};
  if(otherVersion.test(titles[0]))return {status:'version'};
  // A failed MV can be replaced by a recording. Never move its clock to another upload.
  const latin=artists.find(a=>/^[\x20-\x7e]+$/.test(a));
  const alias=titles.find(t=>/^[\x20-\x7e]+$/.test(t)&&t!==titles[0]);
  const alternate=!!(round%2);
  const queries=[[titles,artists]];
  if(alias||latin&&latin!==artists[0])queries.push([alias?[alias,...titles]:titles,latin?[latin,...artists]:artists]);
  if(alternate)queries.reverse();
  const fits=v=>!blocked.has(v.id)&&!otherVersion.test(v.album)&&
    (!job.seconds||Math.abs(v.seconds-job.seconds)<=3);
  let audio;
  for(const [names,performers] of queries){
    audio=await findRecording(names,performers,'TW',fits,true);
    if(audio)break;
  }
  if(!audio)return {status:'no-audio'};
  if(!await mediaOK(audio.id))return {status:'unavailable'};
  const r=await recordingRecord(audio,titles,artists);
  if(!r)return {status:'no-clock'};
  const pair={record:r.id,title:r.trackName,artist:r.artistName,seconds:audio.seconds,channelId:audio.channelId};
  if(!validRecord(r,pair)||!Number.isSafeInteger(pair.record)||!pair.title||!pair.artist||
      pair.title.length>180||pair.artist.length>180)return {status:'rejected'};
  return {status:original===audio.id?'repaired':'matched',patch:{base:job.base,video:audio.id,pair}};
}

export function initialState(){
  return {version:1,cursor:0,attempts:0,lastRun:0,counts:{},patches:{},retry:[]};
}
export async function runRepair(env,now,inspect=inspectSong,jobs=plan.jobs){
  const kv=env.REPAIR_STATE;
  if(!kv||!jobs.length)throw Error('Missing repair storage or catalog');
  const state=await kv.get(key,'json')||initialState();
  if(state.version!==1)throw Error('Unexpected repair state');
  if(now<=state.lastRun||now<(state.cooldown||0))return;
  // Limit retries to every fourth invocation so they cannot starve the main scan.
  let job,tries=0;
  if(state.attempts%4===3){
    const i=state.retry.findIndex(r=>r.after<=now);
    if(i!==-1){
      const [r]=state.retry.splice(i,1);
      job=jobs===plan.jobs?ids.get(r.id):jobs.find(j=>j.id===r.id);
      tries=r.tries;
    }
  }
  if(!job){job=jobs[state.cursor%jobs.length];state.cursor++}
  const prior=state.patches[job.id];
  if(prior&&prior.base!==job.base)delete state.patches[job.id];
  let result;
  try{result=await inspect(job,state.patches[job.id],Math.floor((state.cursor-1)/jobs.length))}
  catch(error){
    result={status:/429/.test(error?.message)?'limited':'temporary'};
    if(result.status==='limited')state.cooldown=now+30*minute;
  }
  if(result.patch)state.patches[job.id]=result.patch;
  // No transport error, ambiguous record or negative search may clear a good pair.
  state.retry=state.retry.filter(r=>r.id!==job.id);
  if(['temporary','limited','unavailable'].includes(result.status)&&tries<3&&state.retry.length<96){
    const delay=[15,75,360][tries];
    state.retry.push({id:job.id,tries:tries+1,after:now+delay*minute});
  }
  state.attempts++;state.lastRun=now;
  state.counts[result.status]=(state.counts[result.status]||0)+1;
  await kv.put(key,JSON.stringify(state));
  return result.status;
}

export async function readRepairs(env){
  const state=env.REPAIR_STATE?await env.REPAIR_STATE.get(key,{type:'json',cacheTtl:90}):null;
  const updates=Object.entries(state?.patches||{}).filter(([id,p])=>ids.get(id)?.base===p.base)
    .map(([id,p])=>({id,video:p.video,pair:p.pair}));
  return Response.json({version:1,total:plan.jobs.length,lastRun:state?.lastRun||null,
    attempts:state?.attempts||0,counts:state?.counts||{},updates});
}
