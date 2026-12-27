import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const mv='aaaaaaaaaaa', audio='bbbbbbbbbbb';
const song={id:'practice',title:'練習',artist:'バンド',video:mv,audioVideo:audio};

function client(...names){
  const c=vm.createContext({URL,URLSearchParams,Intl,TextEncoder,AbortController,setTimeout,clearTimeout,
    setInterval,clearInterval,read:(_,fallback)=>fallback,write(){},navigator:{onLine:true},
    nanProfiles:{},MV_LYRIC_PAIRS:{[audio]:{record:1,seconds:20}}});
  c.window=c;
  for(const file of names)vm.runInContext(readFileSync(new URL('../public/'+file+'.js',import.meta.url),'utf8'),c);
  return c;
}

function player(){
  const c=client('sing');
  const Page=vm.runInContext('SingPage',c);
  c.setInterval=()=>0;
  const open=async (intent,changes={})=>{
    const page=new Page({...song,...changes},intent);
    page.reference=async()=>null;
    page.advance=()=>{};
    await page.open();
    return page;
  };
  return {c,open};
}

test('an audio-first entry never waits on a separate MV lookup or changes a selected version',async()=>{
  const {c,open}=player();
  // No player, timers, remote probes or fallback imports needed to choose a source.
  c.setTimeout=()=>{throw Error('blocked by timer')};
  c.fetchJSON=()=>{throw Error('unselected version queried')};
  assert.deepEqual([...(await open()).videos],[audio,mv]);
  assert.deepEqual([...(await open('mv')).videos],[mv,audio]);
  assert.equal((await open('',{preferMV:true})).id,mv);
  c.MV_LYRIC_PAIRS[mv]={record:2,seconds:22};
  assert.equal((await open()).id,mv);
  assert.equal((await open('audio')).id,audio);
  delete c.MV_LYRIC_PAIRS[mv];
  assert.equal((await open('audio',{playlistVariant:true})).id,mv);
  assert.equal((await open('audio',{id:'yt-'+mv})).id,mv);
  vm.runInContext("overrides.set('practice','ccccccccccc')",c);
  assert.equal((await open('audio')).id,'ccccccccccc');
});

test('a cached MV clock stays available and an explicit MV is never replaced by a slow response',async()=>{
  const {c,open}=player();
  c.validTimeline=()=>true;
  c.read=()=>({[mv]:{expires:Date.now()+60000,rows:[{t:0}]}});
  assert.equal((await open()).id,mv);
  const page=await open('mv');
  Object.assign(page,{attempt:1,ready:true,timed:false,applySheet:async()=>{},root:{classList:{remove(){}}},
    advance(){throw Error('replaced selected video')},scheduleSheetRetry(){}});
  await page.finishOpening(1);
  assert.equal(page.id,mv);
});

test('single preflight follows the selected version and a failed probe can use a separate fallback',async()=>{
  const {open,c}=player();
  const page=await open();
  const probes=[],preflights=[];
  c.currentLines=[];
  c.external=()=>'';
  c.prepareSources=(_,id)=>{preflights.push(id);return {id}};
  Object.assign(page,{root:{classList:{remove(){},add(){}}},list:{replaceChildren(){}},el:()=>({}),
    probeVideo:async id=>{probes.push(id);page.probeError=101;return id===mv},
    finishOpening(){assert.equal(this.id,mv);assert.equal(this.preflight.id,mv)}});
  delete page.advance;
  await page.advance();
  assert.deepEqual(probes,[audio,mv]);
  assert.deepEqual(preflights,probes);
});

test('user navigation pauses following, resume seeks the current row and annotations preserve position',async()=>{
  const {open}=player(),page=await open();
  const follow={checked:true,nextElementSibling:{}},events={};
  const list={scrollTop:140,getBoundingClientRect:()=>({top:0,height:200,bottom:200}),
    addEventListener:(name,fn)=>{events[name]=fn}};
  let height=100;
  list.children=Array.from({length:7},(_,i)=>({getBoundingClientRect:()=>({
    top:i*height-list.scrollTop,bottom:(i+1)*height-list.scrollTop,height})}));
  Object.assign(page,{list,current:5,timed:true,el:()=>follow});
  page.bindFollow();
  events.touchmove();
  assert.equal(follow.checked,false);
  page.scrollToLine(list.children[5]);assert.equal(list.scrollTop,140);
  page.keepVerse(()=>{height=120});
  assert.equal(list.scrollTop,160);
  follow.checked=true;follow.onchange();
  assert.equal(list.scrollTop,554);
  events.click({target:{closest:()=>true}});
  assert.equal(follow.checked,false);
});

test('translation prioritizes the selected verse and neighbors while preserving duplicates, order and privacy',async()=>{
  const c=client('auto-translation');
  const starts=[];
  c.fetch=()=>{throw Error('network forbidden')};
  c.Translator={availability:async()=>'available',create:async()=>({translate:async line=>{
    starts.push(line);
    return '譯'+line;
  }})};
  const result=await c.otohaTranslateRows(['花','春','雨','山','川','山','雪'],{priority:()=>3,localOnly:true});
  assert.deepEqual(starts.slice(0,3),['山','川','雨']);
  assert.equal(starts.length,6);
  assert.deepEqual(Array.from(result.rows,x=>x.text),['譯花','譯春','譯雨','譯山','譯川','譯山','譯雪']);
});

test('an embed changing video ID after playback never keeps the old timeline',async()=>{
  const {open,c}=player();
  const page=await open('mv');
  let events,actual=mv,fallback=0;
  c.location={origin:'https://example.invalid'};
  c.esc=x=>x;
  c.YT={Player:class {
    constructor(frame,config){events=config.events}
    getDuration(){return 20}
    getVideoData(){return {video_id:actual}}
  }};
  Object.assign(page,{el:()=>({querySelector(){return {}}}),tick(){},msg(){},advance(){fallback++}});
  const probe=page.probeVideo(mv,page.attempt);
  await new Promise(resolve=>setImmediate(resolve));
  events.onReady({target:page.yt});
  assert.equal(await probe,true);
  page.ready=page.timed=true;
  await events.onStateChange({target:page.yt,data:1});
  assert.equal(page.timed,true);
  actual=audio;
  await events.onStateChange({target:page.yt,data:1});
  assert.equal(page.timed,false);
  assert.equal(fallback,1);
});

test('romaji toggles leave the active translation running but switching versions invalidates it',async()=>{
  const c=client('sing'),handlers={};
  const ro={hidden:true,dataset:{romaji:0},isConnected:true};
  c.document={addEventListener(name,handler){handlers[name]=handler}};
  c.main={querySelectorAll:selector=>selector==='[data-zh]'?[]:[ro]};
  c.options={meaning:true,romaji:false};
  c.activeSong=song;c.currentLines=[{jp:'おはよう'}];
  c.otohaRomanizeLines=async()=>['ohayou'];
  let runs=0,active;
  c.otohaTranslateRows=async(lines,config)=>{runs++;active=config.isActive};
  vm.runInContext(readFileSync(new URL('../public/features.js',import.meta.url),'utf8'),c);
  c.resumeAnnotations(song,c.currentLines);
  handlers.change({target:{dataset:{pref:'romaji'},checked:true}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(runs,1);
  assert.equal(ro.hidden,false);
  assert.equal(ro.textContent,'ohayou');
  assert.equal(active(),true);
  c.currentLines=[];
  assert.equal(active(),false);
});
