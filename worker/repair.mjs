// Only scheduled events can write. Web requests read the last completed snapshot.
import plan from './repair-plan.json' with {type:'json'};
import index from './recording-index.json' with {type:'json'};
import {safeUpstream} from './upstream.mjs';
import {findRecording,assessRecording,clockEvidence} from './song.mjs';
const key='otoha:catalog:v1', minute=60000;
const clean=x=>String(x||'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const videoId=/^[\w-]{11}$/;
const otherVersion=/\b(?:live|instrumental|remix|karaoke|acoustic|cover|short ver|live\d+|the first take|tour|concert|arena|dome)\b|カラオケ|弾き語り|ライブ版|[（(]ライブ[）)]/i;
const ids=new Map(plan.jobs.map(j=>[j.id,j]));
const json=async url=>(await safeUpstream(url,url.startsWith('https://lrclib.net/')?
  {headers:{'User-Agent':'OTOHA/1.1 (https://github.com/tsy9542/otoha)'}}:{})).json();

export function validRecord(r,pair){
  if(!r||r.id!==pair.record||!r.syncedLyrics||!r.plainLyrics||r.instrumental||
     !/[ぁ-ヿ]/.test(r.plainLyrics)||clean(r.artistName)!==clean(pair.artist)||
     clean(r.trackName)!==clean(pair.title)||!Number.isFinite(r.duration)||
     Math.abs(r.duration-pair.seconds)>2.5)return false;
  return Boolean(clockEvidence(r,pair.seconds));
}

async function mediaOK(id,channelId){
  if(!videoId.test(id))return false;
  const url='https://www.youtube.com/oembed?format=json&url='+encodeURIComponent('https://www.youtube.com/watch?v='+id);
  let data;
  try{data=await json(url)}
  catch(error){
    if(/HTTP (401|403|404|410)$/.test(error.message))return false;
    throw error;
  }
  return Boolean(data.title&&data.author_name&&(!channelId||data.author_url==='https://www.youtube.com/channel/'+channelId));
}
async function checkPair(id,pair){
  const [media,lyrics]=await Promise.allSettled([mediaOK(id,pair.channelId),json('https://lrclib.net/api/get/'+pair.record)]);
  // A simultaneous transport failure must not hide a provider's rate limit.
  const failed=[media,lyrics].filter(x=>x.status==='rejected'&&!/HTTP (404|410)$/.test(x.reason?.message));
  if(failed.length)throw (failed.find(x=>/HTTP 429$/.test(x.reason?.message))||failed[0]).reason;
  return {media:media.value===true,lyrics:validRecord(lyrics.value,pair)};
}

export async function inspectSong(job,previous,round=0,review=false){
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
  if(working)return {status:'healthy'};
  if(otherVersion.test(titles[0]))return {status:'version'};
  // A failed MV can be replaced by a recording. Never move its clock to another upload.
  const latin=artists.find(a=>/^[\x20-\x7e]+$/.test(a));
  const alias=titles.find(t=>/^[\x20-\x7e]+$/.test(t)&&t!==titles[0]);
  const alternate=!!(round%2);
  const queries=[[titles,artists]];
  if(alias||latin&&latin!==artists[0])queries.push([alias?[alias,...titles]:titles,latin?[latin,...artists]:artists]);
  if(alternate)queries.reverse();
  const expected=job.seconds||index[job.audio]?.seconds||previous?.pair?.seconds;
  const fits=v=>!blocked.has(v.id)&&!otherVersion.test(v.album)&&
    (!expected||Math.abs(v.seconds-expected)<=3);
  let audio;
  for(const [names,performers] of queries){
    audio=await findRecording(names,performers,'TW',fits,true);
    if(audio)break;
  }
  if(!audio)return {status:'no-audio'};
  if(!await mediaOK(audio.id,audio.channelId))return {status:'unavailable'};
  // Bound expensive lyric searches per tick, alternating local and English names.
  const paths=[
    {track_name:titles[0],artist_name:artists[0]},
    {track_name:alias||audio.title,artist_name:latin||audio.artist},
    {track_name:titles[0]}
  ];
  const unique=[...new Set(paths.map(p=>String(new URLSearchParams(p))))];
  // Reading IDs identify text, NOT timings. Keep both normal searches first.
  // Only after an empty scan on this exact audio may the next pass use the
  // remaining query form and an ID lookup, still at most two lyric requests.
  const eligible=!pins.length&&job.audio===audio.id&&Number.isSafeInteger(job.reading)&&job.reading>0;
  const direct=eligible&&review;
  const candidates=new Map();
  for(let i=0;i<(direct?1:2);i++){
    const query=unique[(round+(direct?1:i))%unique.length];
    const rows=await json('https://lrclib.net/api/search?'+query);
    if(!Array.isArray(rows))throw Error('Bad lyrics response');
    for(const row of rows)if(Number.isSafeInteger(row?.id))candidates.set(row.id,row);
  }
  if(direct&&!candidates.has(job.reading)){
    let row;
    try{row=await json('https://lrclib.net/api/get/'+job.reading)}
    catch(error){
      if(!/HTTP (404|410)$/.test(error.message))throw error;
    }
    if(row?.id===job.reading)candidates.set(row.id,row);
  }
  const {record:r,status}=assessRecording(audio,titles,artists,[...candidates.values()],direct);
  if(!r)return {status,review:eligible&&!direct&&status==='no-clock'&&!candidates.has(job.reading)};
  // Do not publish an unrelated result from a reduced query set.
  if(direct&&r.id!==job.reading)return {status:'unconfirmed'};
  const pair={record:r.id,title:r.trackName,artist:r.artistName,seconds:audio.seconds,channelId:audio.channelId};
  // assessRecording already checked the full text, bounds and tighter 1.5 s tolerance.
  if(!Number.isSafeInteger(pair.record)||pair.record<1||typeof pair.title!=='string'||!pair.title||
      typeof pair.artist!=='string'||!pair.artist||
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
  // Retire redundant patches only once their exact recording is in this release.
  // Keep the KV object bounded even if the retry queue remains saturated.
  if(jobs===plan.jobs&&state.revision!==plan.revision){
    for(const [id,p] of Object.entries(state.patches)){
      const j=ids.get(id);
      if(j?.audio===p.video&&j.pins.includes(p.video)&&index[p.video]?.record===p.pair?.record&&j.base!==p.base)
        delete state.patches[id];
    }
    delete state.review;
    state.revision=plan.revision;
  }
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
  const round=Math.floor((state.cursor-1)/jobs.length);
  const review=!tries&&state.review?.[job.base]===round;
  let result;
  try{result=await inspect(job,state.patches[job.id],round,review)}
  catch(error){
    const malformed=error instanceof SyntaxError||error?.message==='Bad lyrics response';
    result={status:/429/.test(error?.message)?'limited':malformed?'malformed':'temporary'};
    if(result.status==='limited')state.cooldown=now+30*minute;
  }
  if(result.patch)state.patches[job.id]=result.patch;
  // No transport error, ambiguous record or negative search may clear a good pair.
  state.retry=state.retry.filter(r=>r.id!==job.id);
  if(['temporary','limited','unavailable','malformed'].includes(result.status)&&tries<3){
    if(state.retry.length<96){
      const delay=[15,75,360][tries];
      state.retry.push({id:job.id,tries:tries+1,after:now+delay*minute});
    }else state.queueFull=(state.queueFull||0)+1;
  }
  // One-cycle markers for known reading IDs use space reclaimed from promoted
  // metadata, independently of retries. They never
  // schedule a tick, displace a retry, contain text or persist across revisions.
  if(state.review||result.review){
    const markers=state.review||{};
    if(!tries)delete markers[job.base];
    if(!tries&&result.review)markers[job.base]=round+1;
    const keep=Object.entries(markers).filter(([,due])=>due>=round);
    const slots=128;
    if(keep.length)state.review=Object.fromEntries(keep.slice(0,slots));
    else delete state.review;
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
  return Response.json({version:1,revision:plan.revision,enabled:Boolean(env.REPAIR_STATE),total:plan.jobs.length,lastRun:state?.lastRun||null,
    cursor:(state?.cursor||0)%plan.jobs.length,cycles:Math.floor((state?.cursor||0)/plan.jobs.length),
    queued:state?.retry?.length||0,cooldownUntil:state?.cooldown||null,
    attempts:state?.attempts||0,counts:state?.counts||{},queueFull:state?.queueFull||0,updates});
}
