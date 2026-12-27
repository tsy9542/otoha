import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runRepair, readRepairs, validRecord} from '../worker/repair.mjs';
import {handleAPI} from '../worker/api.mjs';
import plan from '../worker/repair-plan.json' with {type:'json'};

function storage(){
  let data;
  return {REPAIR_STATE:{async get(){return data&&JSON.parse(data)},async put(_,s){data=s}}};
}
const pair={seconds:34,artist:'歌手',title:'曲',record:10};
const lyrics={id:10,artistName:'歌手',trackName:'曲',duration:34,
  plainLyrics:'あい\nうえ\nおか',syncedLyrics:'[00:02]あい\n[00:10]うえ\n[00:19]おか'};
test('background check verifies title, artist, bounds, order and full text',()=>{
  assert.equal(validRecord(lyrics,pair),true);
  for(const change of [{trackName:'曲 Live'},{artistName:'別人'},{duration:120},{plainLyrics:'あい'}, {syncedLyrics:lyrics.syncedLyrics.replace('19','09')},{syncedLyrics:lyrics.syncedLyrics.replace('19','35')}]){
    assert.equal(validRecord({...lyrics,...change},pair),false);
  }
});
test('good patch survives failed searches, limits, and duplicate ticks',async()=>{
  const env=storage(),job=plan.jobs[0],jobs=[job];
  const video='abcdefghijk',patch={base:job.base,video,pair};
  await runRepair(env,60000,async()=>({status:'matched',patch}),jobs);
  await runRepair(env,60000,async()=>{throw Error('duplicate')},jobs);
  await runRepair(env,120000,async()=>({status:'no-clock'}),jobs);
  await runRepair(env,180000,async()=>{throw Error('Source HTTP 429')},jobs);
  await runRepair(env,240000,async()=>({status:'matched',patch:{}}),jobs);
  const data=await (await readRepairs(env)).json();
  assert.equal(data.attempts,3);assert.equal(data.counts.limited,1);
  assert.deepEqual(data.updates,[{id:job.id,video,pair}]);
  assert.equal((await env.REPAIR_STATE.get()).retry.length,1);
});
test('scheduled work continues after a failure, with retries capped',async()=>{
  const env=storage(),ids=[];
  for(let i=1;i<=5;i++)await runRepair(env,i*1800000,async j=>{
    ids.push(j.id);if(i===1)throw Error('temporary');return {status:'healthy'};
  });
  assert.deepEqual(ids,[0,1,2,0,3].map(i=>plan.jobs[i].id));
  assert.equal((await env.REPAIR_STATE.get()).retry.length,0);
});
test('public API cannot trigger repairs, select a target or edit data',async()=>{
  const env=storage();
  for(const [method,query,status] of [['GET','',200],['POST','',405],['GET','?id=a',400]]){
    const response=await handleAPI(new Request('https://example.org/api/repairs'+query,{method}),env);
    assert.equal(response.status,status);
  }
  assert.equal(await env.REPAIR_STATE.get(),undefined);
});

test('a removed recording is replaced only with an official track and matching lyric clock',async t=>{
  const job=plan.jobs.find(j=>j.id==='work-387282');
  const next='newVideoId1',channelId='UC'+'b'.repeat(22);
  const meta={title:job.titles[0],artist:job.artist};
  const record={...lyrics,artistName:meta.artist,trackName:meta.title,duration:150,syncedLyrics:lyrics.syncedLyrics.replace('00:19','02:19')};
  const column=runs=>({musicResponsiveListItemFlexColumnRenderer:{text:{runs}}});
  const playNavigationEndpoint={watchEndpoint:{videoId:next,watchEndpointMusicSupportedConfigs:{watchEndpointMusicConfig:{musicVideoType:'MUSIC_VIDEO_TYPE_ATV'}}}};
  const row={playlistItemData:{videoId:next},overlay:{musicItemThumbnailOverlayRenderer:{content:{musicPlayButtonRenderer:{playNavigationEndpoint}}}},
    flexColumns:[column([{text:meta.title}]),column([
      {text:meta.artist,navigationEndpoint:{browseEndpoint:{browseId:channelId}}},
      {text:'album',navigationEndpoint:{browseEndpoint:{browseId:'MPREexample'}}},{text:'2:30'}])]};
  const tab={tabRenderer:{content:{sectionListRenderer:{contents:[{musicShelfRenderer:{contents:[{musicResponsiveListItemRenderer:row}]}}]}}}};
  let accepted=false;
  t.mock.method(globalThis,'fetch',async url=>{
    if(url.hostname==='music.youtube.com')return Response.json({contents:{tabbedSearchResultsRenderer:{tabs:[tab]}}});
    if(url.hostname==='www.youtube.com'&&url.searchParams.get('url')?.endsWith(next))
      return Response.json({title:meta.title,author_name:meta.artist,author_url:'https://www.youtube.com/channel/'+(accepted?channelId:'wrong')});
    if(url.pathname==='/api/search')return Response.json([record]);
    return new Response(null,{status:404});
  });
  const env=storage(),jobs=[job];
  assert.equal(await runRepair(env,100,undefined,jobs),'unavailable');
  assert.equal((await (await readRepairs(env)).json()).updates.length,0);
  accepted=true;
  assert.equal(await runRepair(env,180100,undefined,jobs),'matched');
  const data=await (await readRepairs(env)).json();
  assert.equal(data.updates[0].video,next);assert.equal(data.updates[0].pair.record,10);
  assert.ok(!JSON.stringify(data).includes('syncedLyrics'));
});

test('an absent reading ID gets a budget-neutral second pass, never an unchecked clock',async t=>{
  const job=plan.jobs.find(j=>j.audio&&j.reading&&!j.pins.length&&j.seconds>=60&&j.titles.length>1);
  const env=storage(),queries=[],id=job.audio,channelId='UC'+'p'.repeat(22);
  const record={...lyrics,id:job.reading,duration:job.seconds,artistName:job.artist,trackName:job.titles[0]};
  const column=runs=>({musicResponsiveListItemFlexColumnRenderer:{text:{runs}}});
  const playNavigationEndpoint={watchEndpoint:{videoId:id,watchEndpointMusicSupportedConfigs:{watchEndpointMusicConfig:{musicVideoType:'MUSIC_VIDEO_TYPE_ATV'}}}};
  const row={playlistItemData:{videoId:id},overlay:{musicItemThumbnailOverlayRenderer:{content:{musicPlayButtonRenderer:{playNavigationEndpoint}}}},
    flexColumns:[column([{text:record.trackName}]),column([
      {text:job.artist,navigationEndpoint:{browseEndpoint:{browseId:channelId}}},
      {text:'album',navigationEndpoint:{browseEndpoint:{browseId:'MPREexample'}}},
      {text:Math.floor(job.seconds/60)+':'+String(job.seconds%60).padStart(2,'0')}])]};
  const tab={tabRenderer:{content:{sectionListRenderer:{contents:[{musicShelfRenderer:{contents:[{musicResponsiveListItemRenderer:row}]}}]}}}};
  let calls=0,found=[];
  t.mock.method(globalThis,'fetch',async url=>{
    calls++;
    if(url.hostname==='music.youtube.com')return Response.json({contents:{tabbedSearchResultsRenderer:{tabs:[tab]}}});
    if(url.hostname==='www.youtube.com')return Response.json({title:record.trackName,author_name:job.artist,author_url:'https://www.youtube.com/channel/'+channelId});
    queries.push(url.pathname+url.search);
    if(url.pathname==='/api/search')return Response.json(found);
    if(url.pathname==='/api/get/'+job.reading)return Response.json(record);
    if(url.pathname==='/api/get/'+(job.reading+5))return new Response(null,{status:404});
    throw Error('unexpected URL');
  });
  const check=(target,n)=>runRepair(target,n*180000,undefined,[job]);
  assert.equal(await check(env,1),'no-clock');
  assert.equal(calls,4);
  assert.equal((await (await readRepairs(env)).json()).updates.length,0);
  assert.equal(await check(env,2),'repaired');
  assert.equal(calls,8);
  assert.equal(queries.at(-1),'/api/get/'+job.reading);
  assert.equal(new Set(queries.slice(0,3)).size,3);
  const state=await env.REPAIR_STATE.get();
  assert.equal(state.patches[job.id].pair.record,job.reading);
  assert.equal(state.review,undefined);
  assert.ok(!JSON.stringify(state).includes('syncedLyrics'));

  const contested=storage();
  assert.equal(await check(contested,1),'no-clock');
  found=[{...record,id:record.id+1,syncedLyrics:record.syncedLyrics.replace('00:10','00:11')}];
  assert.equal(await check(contested,2),'ambiguous');
  assert.equal((await (await readRepairs(contested)).json()).updates.length,0);
  found.push({...record,id:record.id+2});
  assert.equal(await check(contested,3),'ambiguous');
  assert.equal((await contested.REPAIR_STATE.get()).review,undefined);

  // A broken result in either scan cannot be reinterpreted as no evidence.
  const malformed={...record,id:record.id+3,plainLyrics:'ちがう'};
  const invalid=storage();
  found=[malformed];
  assert.equal(await check(invalid,1),'invalid-clock');
  assert.equal((await invalid.REPAIR_STATE.get()).review,undefined);
  found=[];
  assert.equal(await check(invalid,2),'no-clock');
  found=[malformed];
  assert.equal(await check(invalid,3),'invalid-clock');
  assert.equal((await (await readRepairs(invalid)).json()).updates.length,0);
  found=[{...malformed,syncedLyrics:''}];
  assert.equal(await check(invalid,4),'incomplete');
  assert.equal((await invalid.REPAIR_STATE.get()).review,undefined);

  // A stale, previously successful pairing stays pinned during a failed repair.
  const stale=storage(),prior={base:job.base,video:id,pair:{record:record.id+5,
    seconds:job.seconds,title:job.titles[0],artist:job.artist,channelId}};
  await runRepair(stale,100,async()=>({status:'matched',patch:prior}),[job]);
  found=[malformed];
  assert.equal(await check(stale,1),'invalid-clock');
  const old=await stale.REPAIR_STATE.get();
  assert.equal(old.review,undefined);
  assert.deepEqual(old.patches[job.id],prior);
});
test('review markers never displace retries or expose more than aggregate queue metrics',async()=>{
  const env=storage();
  const jobs=plan.jobs.slice(0,102);
  const tick=i=>runRepair(env,i*100,async()=>{if(i===1)return {status:'no-clock',review:true};throw Error('temporary')},jobs);
  await tick(1);
  assert.equal((await env.REPAIR_STATE.get()).review[jobs[0].base],1);
  for(let i=2;i<=98;i++)await tick(i);
  const saved=await env.REPAIR_STATE.get();
  assert.equal(saved.review[jobs[0].base],1);
  assert.equal(saved.retry.length,96);
  const result=await (await readRepairs(env)).json();
  assert.equal(result.queueFull,1);
  assert.equal(result.review,undefined);
  assert.equal(result.attempts,98);
});
