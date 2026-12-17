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
