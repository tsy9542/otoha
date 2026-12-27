import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {appleCatalog} from '../worker/apple.mjs';
import {findRecording} from '../worker/song.mjs';
import index from '../worker/recording-index.json' with {type:'json'};

const read=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
const snapshot=read('search-backup.json');
function client(){
  const c=vm.createContext({URL,URLSearchParams,Intl,setTimeout,clearTimeout,AbortController,document:{addEventListener(){}}});
  c.window=c;
  for(const name of ['tracks','mv-catalog','artists-data','more-artists','discovery-songs','timing','natori-works','channel-index','reading-index','services','alignment','version-pairs','media-catalog','cue-profiles','recording-pairs','auto-sync','sing','artist-pages','artist-discovery']){
    vm.runInContext(read(name+'.js'),c,{filename:name+'.js'});
  }
  c.fetch=async url=>{
    if(url==='/search-backup.json')return Response.json(JSON.parse(snapshot));
    throw Error('upstream offline');
  };
  return c;
}
test('search, artist pages and direct links share the same offline catalog',async()=>{
  const c=client();
  await c.loadCatalog();
  const hits=await c.searchApple('Gen Hoshino');
  assert.ok(hits.length>=70);
  const koi=hits.find(s=>s.title==='恋');
  assert.equal(c.verifiedAudio(koi),'KMdTrqzEI0I');
  assert.equal(c.artistRoute(koi),'#artists/gen');
  assert.equal(c.localSearch('星野源 Koi')[0].id,koi.id);
  assert.ok(c.localSearch('POP VIRUS').some(s=>s.id===koi.id));
  assert.equal(vm.runInContext("getSong('apple-1444990824').id",c),koi.id);
  assert.ok(c.hasTiming(c.localSearch('紅蓮華')[0]));
  assert.ok(c.hasTiming(c.localSearch('ずうっといっしょ！')[0]));
  const tracks=c.allJPTracks();
  assert.equal(new Set(tracks.map(t=>t.id)).size,tracks.length);
  assert.ok(tracks.filter(c.hasTiming).length>=1200);
  for(const t of tracks){
    for(const v of [t.video,c.verifiedAudio(t)]){
      const p=c.MV_LYRIC_PAIRS[v];
      if(p)assert.equal(index[v]?.record,p.record,t.title);
    }
  }
});
test('same-origin catalog fallback obeys entity and limit',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:503}));
  const env={ASSETS:{fetch:async req=>{
    assert.equal(new URL(req.url).pathname,'/search-backup.json');
    return new Response(snapshot);
  }}};
  const api=kind=>appleCatalog(new Request('https://test.invalid/api/apple?operation=search&term=星野源&limit=3&entity='+kind),env);
  const songs=await (await api('song')).json();
  assert.equal(songs.source,'catalog');
  assert.equal(songs.results.length,3);
  assert.equal((await api('album')).status,503);
  assert.equal((await api('invalid')).status,400);
});
test('a fragment of a different title cannot claim a recording',async t=>{
  const row={playlistItemData:{videoId:'abcdefghijk'},flexColumns:['逆光 - replica - - Backlight','Vaundy'].map(text=>({musicResponsiveListItemFlexColumnRenderer:{text:{runs:[{text}]}}}))};
  const section={musicShelfRenderer:{contents:[{musicResponsiveListItemRenderer:row}]}};
  const tab={tabRenderer:{content:{sectionListRenderer:{contents:[section]}}}};
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({contents:{tabbedSearchResultsRenderer:{tabs:[tab]}}})});
  assert.equal(await findRecording(['replica'],['Vaundy']),null);
  assert.equal(calls,1);
});
test('stalled seek reloads the same upload once and preserves the selected line',()=>{
  const c=client();
  const page=vm.runInContext('Object.create(SingPage.prototype)',c);
  let now=100,clock=25,seekCalls=0,reloads=0,message='';
  c.performance={now:()=>now};c.navigator={onLine:true};c.external=url=>url;
  Object.assign(page,{id:'KMdTrqzEI0I',ready:true,timed:true,loop:-1,current:0,offset:0,
    lines:[{t:25},{t:112.96},{t:120}],sheet:{gaps:[]},controls(){},msg(){},highlight(i){this.current=i},
    el:()=>({insertAdjacentHTML:(_,html)=>{message=html}}),
    yt:{getCurrentTime:()=>clock,seekTo:()=>seekCalls++,playVideo(){},loadVideoById(data){
      assert.equal(data.videoId,page.id);assert.equal(data.startSeconds,112.96);reloads++;
    }}});
  page.seek(1);now+=3000;page.tick();now+=4000;page.tick();now+=8100;page.tick();
  assert.equal(seekCalls,2);assert.equal(reloads,1);assert.equal(page.pendingSeek,null);
  assert.match(message,/KMdTrqzEI0I&t=112s/);
  page.seek(1);clock=113;now+=550;page.tick();clock=113.3;now+=300;page.tick();
  assert.equal(page.pendingSeek,null);assert.equal(page.current,1);
  assert.equal(reloads,1);
});

test('scheduled replacements are applied by stable ID only, without changing the music video',async()=>{
  const c=client();
  const fetchStatic=c.fetch;
  const id='work-387282',video='abcdefghijk';
  const pair={title:'LIVING DEAD',artist:'natori',record:101,seconds:150,channelId:'UC'+'a'.repeat(22)};
  c.fetch=async url=>url==='/api/repairs'?Response.json({version:1,revision:c.OTOHA_CATALOG_REVISION,updates:[
    {id:'unknown',video:'XXXXXXXXXXX',pair},{id,video,pair},
    {id,video:'YYYYYYYYYYY',pair:{...pair,record:13.5}},
    {id,video:'ZZZZZZZZZZZ',pair:{...pair,channelId:''}}
  ]}):fetchStatic(url);
  const original=vm.runInContext("getSong('work-387282').video",c);
  await c.loadCatalog();
  const track=c.localSearch('リビングデッド').find(t=>t.id===id);
  assert.ok(track);assert.equal(track.video,original);
  assert.equal(c.verifiedAudio(track),video);assert.ok(c.hasTiming(track));
  assert.equal(c.MV_LYRIC_PAIRS[video].record,pair.record);
  for(const bad of ['XXXXXXXXXXX','YYYYYYYYYYY','ZZZZZZZZZZZ'])assert.equal(c.MV_LYRIC_PAIRS[bad],undefined);
});

test('offline catalog retains the verified natori releases and a consistent scheduler index',async()=>{
  const c=client();
  await c.loadCatalog();
  const snapshot=JSON.parse(readFileSync(new URL('../worker/repair-plan.json',import.meta.url),'utf8'));
  assert.equal(snapshot.revision,c.OTOHA_CATALOG_REVISION);
  const jobs=new Map(snapshot.jobs.map(j=>[j.id,j]));
  const all=c.allJPTracks();
  assert.equal(jobs.size,all.length);
  for(const s of all){
    const job=jobs.get(s.id);
    assert.ok(job&&job.artist===s.artist&&job.titles.includes(s.title),s.id);
    assert.equal(job.audio,c.verifiedAudio(s)||undefined,s.id);
    assert.equal(Boolean(job.pins.length),c.hasTiming(s),s.id);
  }
  assert.ok(all.filter(c.hasTiming).length>=1850);
  for(const title of ['リビングデッド','金木犀','夜の歯車','pupa','SPEED']){
    const song=all.find(t=>t.artist==='なとり'&&t.title===title);
    assert.ok(song&&c.hasTiming(song),title);
    assert.equal(index[c.verifiedAudio(song)].studio,true);
  }
});

test('local choices work while a single catalog patch is still in flight, stale revisions are ignored',async()=>{
  for(const stale of [false,true]){
    const c=client(), base=c.fetch, deferred=Promise.withResolvers();
    let calls=0, touched;
    c.onCatalogUpdate=set=>{touched=set};
    c.fetch=url=>{
      if(url!=='/api/repairs')return base(url);
      calls++;
      return deferred.promise;
    };
    await Promise.all([c.loadCatalog(),c.loadCatalog()]);
    const hits=c.localSearch('Love Song');
    assert.equal(hits[0].title,'ラブソング');
    assert.equal(hits[0].artist,'なとり');
    assert.ok(hits.some(s=>s.title==='トリセツ'));
    assert.ok(c.allJPTracks().filter(c.hasTiming).length>=2044);
    const video='stableAudio',id='work-387282';
    const pair={title:'LIVING DEAD',artist:'natori',record:101,seconds:150,channelId:'UC'+'a'.repeat(22)};
    deferred.resolve(Response.json({version:1,revision:stale?'previous':c.OTOHA_CATALOG_REVISION,
      updates:[{id,video,pair}]}));
    await new Promise(resolve=>setImmediate(resolve));
    await c.loadCatalog();
    assert.equal(calls,1);
    assert.equal(!!touched?.has(id),!stale);
    assert.equal(!!c.MV_LYRIC_PAIRS[video],!stale);
  }
});

test('failed asset retries are bounded and do not restart the repairs call',async()=>{
  const c=client(), base=c.fetch;
  let patches=0, assets=0;
  c.fetch=async url=>{
    if(url==='/api/repairs'){patches++;throw Error('temporarily unavailable')}
    if(++assets<=2)throw Error('offline');
    return base(url);
  };
  await c.loadCatalog();
  assert.equal(assets,2);
  await c.loadCatalog();
  assert.equal(assets,3);
  assert.equal(patches,1);
  assert.ok(c.localSearch('星野源').length>=80);
});

test('returning through an artist restores a filtered library entry and isolates a fresh query',()=>{
  const history={state:{other:true},replaceState(value){this.state=value}};
  const c=vm.createContext({window:{history},document:{querySelector(){return {}}}});
  vm.runInContext(read('app.js').split('function library()')[0],c);
  const position=c.listPosition('library/');
  Object.assign(position,{limit:120,timed:true,y:4312});
  const library=history.state;
  assert.equal(library.other,true);
  history.state=null;
  Object.assign(c.listPosition('artists/natori'),{limit:40,timed:false,y:0});
  history.state=library;
  assert.equal(c.listPosition('library/'),position);
  assert.equal(position.limit,120);
  assert.equal(position.timed,true);
  assert.equal(position.y,4312);
  history.state=null;
  assert.equal(c.listPosition('library/').limit,undefined);
  for(let i=0;i<12;i++){history.state=null;c.listPosition('search/'+i)}
  assert.equal(vm.runInContext('listPositions.size',c),6);
});
