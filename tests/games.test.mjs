import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { SongBoard } from '../worker/game.mjs';
import { handleAPI } from '../worker/api.mjs';
import pool from '../worker/game-pool.json' with {type:'json'};

const board=()=>{
  const db=new DatabaseSync(':memory:');
  const sql={exec:(q,...params)=>db.prepare(q).all(...params)};
  return new SongBoard({storage:{sql,transactionSync:callback=>callback()}});
};
const identity={artist:'natori',mode:'picture'};
const testPlayer='a'.repeat(32);
const origin='https://otoha.example/api/games/';
const api=(body,env={},suffix='play?artist=natori&mode=picture')=>
  handleAPI(new Request(origin+suffix,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),env);

test('ranked challenges have 5 unique questions, one reveal and answer per round, with server scoring',async()=>{
  const b=board();
  const game=async(player,delays)=>{
    let time=1000;
    const run=extra=>b.run({...identity,...extra},time);
    const {token,song}=await run({action:'start',player}).json();
    let current=song;
    const tracks=new Set();
    for(let round=0;round<5;round++){
      const reveal={action:'reveal',round,token},answer={action:'answer',token,round};
      const {options}=await run(reveal).json();
      assert.equal(run(reveal).status,409);
      assert.equal(new Set(options).size,4);
      assert.ok(options.includes(current));
      const choice=options.indexOf(current);
      assert.equal(run({...answer,choice}).status,409);
      time+=delays[round]||500;
      const result=await run({...answer,choice:delays[round]?choice:-1}).json();
      assert.equal(result.hit,!!delays[round]);
      assert.equal(run({...answer,choice}).status,409);
      tracks.add(current);
      current=result.next;
    }
    assert.equal(tracks.size,5);
  };
  await game(testPlayer,[450,800,1200,1000,1900]);
  await game(testPlayer,[201,0,0,0,0]);
  await game('b'.repeat(32),[400,300,400,400,400]);
  await game('c'.repeat(32),[0,0,0,0,0]);
  const {total,speed}=b.board();
  assert.equal(total.length,2);assert.equal(total[0].code,'bbbbbb');
  assert.equal(total[1].total,5350);assert.equal(speed[0].fastest,201);
  assert.equal(speed[0].code,'aaaaaa');
  assert.equal([...b.sql.exec('SELECT * FROM sessions')].length,0);
});
test('play requests reject injected scores, invalid board names, oversized input and replay',async()=>{
  const b=board();
  const env={GAME_BOARDS:{idFromName:name=>name,get:()=>({fetch:(u,i)=>b.fetch(new Request(u,i))})}};
  const body={action:'start',player:crypto.randomUUID()};
  assert.equal((await api({...body,ms:1},env)).status,400);
  assert.equal((await api(body,env,'play?artist=constructor&mode=picture')).status,400);
  assert.equal((await api({...body,player:'x'.repeat(650)},env)).status,400);
  assert.equal((await api(body,{})).status,503);
  const res=await api(body,env);
  const {token,song}=await res.json();
  assert.ok(pool.natori.visual.includes(song));
  assert.ok(![...b.sql.exec('SELECT * FROM sessions')][0].state.includes(body.player));
  const answer={action:'answer',choice:0,round:0,token};
  assert.equal((await api(answer,env)).status,409);
  assert.equal((await api({...answer,choice:4},env)).status,400);
  assert.equal((await api({action:'reveal',token,round:0},env)).status,200);
  assert.equal((await api({action:'reveal',token,round:0},env)).status,409);
  assert.equal((await api(undefined,env,'board?artist=natori&mode=picture')).status,200);
});
test('listening requires a playback interval and unfinished sessions expire',async()=>{
  const b=board();
  const run=(data,t)=>b.run({...identity,mode:'listen',...data},t);
  const {token}=await run({action:'start',player:testPlayer},1000).json();
  const request={action:'reveal',token,round:0};
  assert.equal(run(request,1400).status,409);
  assert.equal(run(request,6000).status,200);
  assert.equal(run({action:'answer',token,round:0,choice:1},999999).status,409);
  await b.alarm();
  assert.equal([...b.sql.exec('SELECT * FROM sessions')].length,0);
});
test('complete and reversible fan rankings for every draw size',()=>{
  const c=vm.createContext({document:{addEventListener(){}},window:{}});
  const code=readFileSync(new URL('../public/games.js',import.meta.url),'utf8');
  vm.runInContext(code.replace('window.OtohaGames={','window.OtohaGames={compareSongs,maxRounds,'),c);
  const {compareSongs,maxRounds}=c.window.OtohaGames;
  for(let n=2;n<=32;n++){
    const ids=Array.from({length:n},(_,i)=>(i*17+3)%37);
    const votes=[],limit=maxRounds(n);
    for(;;){
      const {pair,order}=compareSongs(ids,votes);
      if(order){assert.deepEqual([...order],ids.slice().sort((a,b)=>b-a));break}
      assert.ok(votes.length<limit);
      assert.notEqual(pair[0],pair[1]);
      votes.push(pair[0]>pair[1]?0:1);
    }
    votes.pop();assert.ok(compareSongs(ids,votes).pair);
  }
});
test('unplayable media can be replaced without losing points or replaying an open question',async()=>{
  const b=board();
  const run=(data,t)=>b.run({...identity,mode:'listen',...data},t);
  const {token,song}=await run({action:'start',player:testPlayer},1000).json();
  const {options}=await run({action:'reveal',token,round:0},6200).json();
  assert.equal((await run({action:'answer',round:0,token,choice:options.indexOf(song)},7200).json()).hit,true);
  const replace={action:'replace',token,round:1};
  const next=await run(replace,7600).json();
  assert.notEqual(next.song,song);
  assert.equal(run({action:'reveal',token,round:1},14000).status,200);
  assert.equal(run(replace,14400).status,409);
  const state=JSON.parse([...b.sql.exec('SELECT state FROM sessions')][0].state);
  assert.equal(state.hits,1);
  assert.equal(state.round,1);
});
test('every artist has enough distinct tracks for both games',()=>{
  for(const {songs,visual} of Object.values(pool)){
    for(const ids of [songs,visual]){
      assert.ok(ids.length>=5);
      assert.equal(new Set(ids).size,ids.length);
    }
    assert.ok(visual.every(id=>songs.includes(id)));
  }
});
test('private audio practice matches local titles and unique aliases only',()=>{
  const c=vm.createContext({document:{addEventListener(){}},window:{},norm:s=>s.trim().toLowerCase()});
  const code=readFileSync(new URL('../public/games.js',import.meta.url),'utf8');
  vm.runInContext(code.replace('window.OtohaGames={','window.OtohaGames={matchFiles,'),c);
  const tracks=[{id:'1',title:'A',titleAliases:['あ','abc']},{id:'2',title:'B',titleAliases:['abc']}];
  const files=['01 Artist - あ.mp3','A.wav','abc.m4a','B.txt','C.ogg'].map(name=>({name}));
  const result=c.window.OtohaGames.matchFiles(tracks,files);
  assert.equal(result.size,1);
  assert.equal(result.get('1'),files[0]);
});
