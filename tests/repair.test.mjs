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
