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
const identity={artist:'natori',mode:'clip',ids:pool.natori.songs.slice(0,5)};
const testPlayer='a'.repeat(32);
const origin='https://otoha.example/api/games/';
const api=(body,env={},suffix='play?artist=natori&mode=clip')=>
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
      time+=5000;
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
  const body={action:'start',player:crypto.randomUUID(),ids:identity.ids};
  assert.equal((await api({...body,ms:1},env)).status,400);
  assert.equal((await api(body,env,'play?artist=constructor&mode=clip')).status,400);
  assert.equal((await api({...body,player:'x'.repeat(650)},env)).status,400);
  assert.equal((await api(body,{})).status,503);
  const res=await api(body,env);
  const {token,song}=await res.json();
  assert.ok(body.ids.includes(song));
  assert.ok(![...b.sql.exec('SELECT * FROM sessions')][0].state.includes(body.player));
  const answer={action:'answer',choice:0,round:0,token};
  assert.equal((await api(answer,env)).status,409);
  assert.equal((await api({...answer,choice:4},env)).status,400);
  b.sql.exec("UPDATE sessions SET state=json_set(state,'$.ready',0)");
  assert.equal((await api({action:'reveal',token,round:0},env)).status,200);
  assert.equal((await api({action:'reveal',token,round:0},env)).status,409);
  assert.equal((await api(undefined,env,'board?artist=natori&mode=clip')).status,200);
});
test('listening requires a playback interval and unfinished sessions expire',async()=>{
  const b=board();
  const run=(data,t)=>b.run({...identity,...data},t);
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
test('clip boards accept five distinct IDs of the selected artist only',async()=>{
  const body={action:'start',player:crypto.randomUUID(),ids:identity.ids};
  assert.deepEqual(Object.keys(pool).sort(),['kitani','natori','yonezu']);
  for(const [id,{songs}] of Object.entries(pool)){
    assert.equal(songs.length,new Set(songs).size);
    assert.equal((await api({...body,ids:songs.slice(-5)},{},'play?artist='+id+'&mode=clip')).status,503);
  }
  for(const query of ['artist=natori&mode=listen','artist=natori&mode=picture','artist=aimyon&mode=clip']){
    assert.equal((await api(body,{},'play?'+query)).status,400);
  }
  for(const ids of [null,[],body.ids.slice(1),Array(5).fill(body.ids[0]),pool.kitani.songs.slice(0,5),[...body.ids.slice(1),'https://example.org/a.mp3']]){
    assert.equal((await api({...body,ids})).status,400);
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

const frontEnd=readFileSync(new URL('../public/games.js',import.meta.url),'utf8');
test('extract exactly five seconds of audible PCM, fade both ends and reject short or silent recordings',()=>{
  const c=vm.createContext({document:{addEventListener(){}},window:{}});
  vm.runInContext(frontEnd.replace('window.OtohaGames={','window.OtohaGames={cutClip,'),c);
  const {cutClip,canGuess}=c.window.OtohaGames;
  for(const id of ['natori','kitani','yonezu'])assert.equal(canGuess(id),true);
  assert.equal(canGuess('vaundy'),false);
  for(const rate of [8000,24000,44100,48000]){
    const input=new Float32Array(16*rate);
    const audio={sampleRate:rate,length:input.length,numberOfChannels:1,getChannelData:()=>input};
    assert.throws(()=>cutClip(audio),/silent/);
    assert.throws(()=>cutClip({...audio,length:rate*5-1}),/short/);
    for(let i=rate*5;i<rate*11;i++)input[i]=Math.sin(2*Math.PI*440*i/rate)*.6;
    const pcm=cutClip(audio,()=>.5);
    assert.equal(pcm.length,120000);
    assert.equal(pcm.byteLength,240000);
    assert.ok(pcm[0]===0&&pcm.at(-1)===0);
    assert.ok(pcm.some(v=>v>2000));
    assert.ok(pcm.every(v=>Math.abs(v)<30000));
  }
});
test('blind game starts once, never displays the playing title, waits for audio end, and advances automatically',async()=>{
  const tracks=identity.ids.map((id,i)=>({id,title:'Secret '+i}));
  const main={querySelectorAll:()=>[]},document={hidden:false,addEventListener(){}};
  const view={getBoundingClientRect:()=>({bottom:30}),focus(){},scrollIntoView(){}};
  let playing,advance,starts=0;
  const sound={
    state:'running',createBufferSource(){return {connect(){},disconnect(){},start(){starts++;playing=this},stop(){}}}
  };
  const c=vm.createContext({
    main,document,dlg:{open:false},window:{scrollTo(){},innerHeight:800},performance,
    esc:x=>x,crumb:()=>'',getSong:id=>tracks.find(t=>t.id===id),read:(_,fallback)=>fallback,write:()=>true,
    $:()=>view,setTimeout:fn=>{advance=fn},clearTimeout(){},setInterval(){},clearInterval(){},tracks,sound
  });
  const hook=`window.OtohaGames={answer,prepare,interruptClip,playClip,getRound:()=>round,startMock:(s,group)=>{
    artist={id:'natori',name:'なとり'};sound=s;history=[];round={ranked:false,group,rows:[],buffers:new Map(group.map(t=>[t.id,t.id]))};
    chime=()=>{};prepare();
  },`;
  vm.runInContext(frontEnd.replace('window.OtohaGames={',hook),c);
  const g=c.window.OtohaGames;
  g.startMock(sound,tracks);
  const first=playing.buffer;
  document.hidden=true;g.interruptClip();
  assert.equal(playing.onended,null);
  assert.match(main.innerHTML,/播放已暫停/);
  document.hidden=false;g.playClip(1);assert.equal(playing.buffer,first);
  const seen=new Set();
  for(let i=0;i<5;i++){
    assert.doesNotMatch(main.innerHTML,/Secret|iframe|<img|youtube|ytimg|class="gm-option"|播放片段/i);
    assert.match(main.innerHTML,/仔細聽/);
    seen.add(playing.buffer);
    await g.answer(0);
    assert.equal(g.getRound().rows.length,i);
    playing.onended();
    assert.equal(g.getRound().options.length,4);
    assert.match(main.innerHTML,/剛才聽到哪首歌/);
    await g.answer(g.getRound().options.indexOf(playing.buffer));
    if(i<4)advance();
  }
  assert.equal(starts,6);
  assert.equal(seen.size,5);
  assert.equal(g.getRound().record.hits,5);
});
