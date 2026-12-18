import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
function client(){
  const c=vm.createContext({URL,URLSearchParams,Intl,setTimeout,clearTimeout,AbortController,
    addEventListener(){},document:{addEventListener(){},querySelector(){return null}}});
  c.window=c;
  for(const name of ['tracks','mv-catalog','artists-data','more-artists','discovery-songs','timing',
      'natori-works','channel-index','reading-index','services','alignment','version-pairs','media-catalog',
      'cue-profiles','recording-pairs','auto-sync','sing','artist-pages','playlist-match','playlists']){
    vm.runInContext(read(name+'.js'),c,{filename:name+'.js'});
  }
  c.indexTracks(JSON.parse(read('search-backup.json')));
  c.index=c.playlistIndex();
  c.resolve=(title,author_name,video='newUpload01')=>c.resolvePlaylistItem(c.index,{title,author_name,video});
  return c;
}

test('playlist text joins an existing recording without writing a clock for the upload',()=>{
  const c=client();
  for(const [title,author,name] of [
    ['Nostalgia','natori - Topic','帰りの会'],
    ['【MV】なとり - ＬＯＶＥ ＳＯＮＧ','natori','ラブソング'],
    ['LIVING DEAD','なとり / natori','リビングデッド'],
    ['星野源「恋」(Official Music Video)','Gen Hoshino','恋'],
    ['Fujii Kaze - Shinunoga E-Wa (Not a MV)','Fujii Kaze','死ぬのがいいわ'],
    ['人間みたいね / キタニタツヤ – HUMANLIKE / Tatsuya Kitani','キタニタツヤ','人間みたいね'],
    ['KICK BACK','Kenshi Yonezu 米津玄師','KICK BACK']
  ]){
    const item=c.resolve(title,author);
    assert.equal(c.playlistSong(item).title,name);
    assert.equal(item.songId,item.matchId);
    assert.ok(c.hasTiming(c.playlistSong(item)));
    assert.equal(item.video,'newUpload01');
    assert.equal(c.MV_LYRIC_PAIRS[item.video],undefined);
  }
  assert.equal(c.resolve('unknown','', 'KMdTrqzEI0I').songId,c.resolve('Koi','Gen Hoshino').songId);
});

test('covers, live versions, ambiguous names and unrelated channels cannot inherit studio timing',()=>{
  const c=client();
  for(const [name,artist] of [['恋',''],['恋','Unknown'],['Overdose','米津玄師'],
    ['Overdose (Acoustic)','natori'],['Overdose (Live)','natori'],['Overdose / 歌ってみた','guest'],
    ['Overdose - remix','なとり'],['Overdose / Covered by Guest','Guest'],['【翻唱】Overdose','Guest']]){
    const row=c.resolve(name,artist);
    assert.equal(row.songId,'yt-newUpload01',name);
    assert.equal(c.hasTiming(c.playlistSong(row)),false);
  }
  assert.equal(c.resolve('Overdose (Acoustic)','natori').alternateId,'featured-natori');
  assert.equal(c.resolve('恋','Unknown').alternateId,undefined);
  assert.notEqual(c.resolve('Koi','back number').songId,c.resolve('Koi','Gen Hoshino').songId);
});

test('reopening repairs legacy swapped fields and preserves personal lyrics and order',()=>{
  const c=client(),p={items:[
    {video:'newUpload01',songId:'yt-newUpload01',song:{title:'Tatsuya Kitani',artist:'PANOPTICON'},kind:'review'},
    {video:'newUpload02',songId:'yt-newUpload02',song:{title:'恋風邪にのせて',artist:'Vaundy：MUSIC VIDEO'},kind:'music'},
    {video:'newUpload03',songId:'yt-newUpload03',song:{title:'Nostalgia',artist:'natori'},kind:'music'}
  ]};
  vm.runInContext("imported['yt-newUpload03']={text:'わたしの歌詞'}",c);
  assert.ok(c.resolveStoredPlaylist(p));
  assert.equal(c.playlistSong(p.items[0]).title,'パノプティコン');
  assert.equal(p.items[0].kind,'music');
  assert.equal(c.playlistSong(p.items[1]).artist,'Vaundy');
  assert.equal(p.items[2].songId,'yt-newUpload03');
  assert.equal(p.items[2].video,'newUpload03');
  c.resolveStoredPlaylist(p);
  assert.equal(c.resolveStoredPlaylist(p),false);
});

test('server pages and iframe fallback preserve duplicates and resolve the same study song',async()=>{
  const c=client(),video='newUpload01';
  const data={video,title:'Birthday Song',author_name:'natori - Topic'};
  let calls=0;
  c.fetchJSON=async()=>++calls===1?{tracks:[data],cursor:'next'}:{tracks:[data]};
  const pages=[];
  const result=await c.playlistDetails('testPlaylist',[],items=>pages.push(items.length));
  assert.deepEqual(pages,[1,2]);
  assert.equal(result.items.length,2);
  assert.equal(c.mergePlaylistPage(result.items.slice(0,1),result.items).length,2);
  assert.equal(result.items[0].songId,'work-386490');
  c.fetchJSON=async()=>{throw Error('HTTP 403')};
  c.ytPlaylistIds=async()=>[video,'newUpload02',video];
  c.metadata=async id=>{if(id===video)return data;throw Error('metadata unavailable')};
  const partial=await c.playlistDetails('testPlaylist');
  assert.equal(partial.partial,true);
  assert.equal(partial.items[1].kind,'review');
  assert.equal(partial.items[2].songId,result.items[0].songId);
});

test('warm requests are shared with playback, failed or empty results can be retried',async()=>{
  const c=client(),s=c.playlistSong(c.resolve('Koi','Gen Hoshino'));
  const record=c.MV_LYRIC_PAIRS[c.verifiedAudio(s)];
  let requests=0;
  c.fetch=async()=>{requests++;return Response.json({id:record.record,trackName:record.title,artistName:record.artist,plainLyrics:'あいうえお'})};
  const url='https://lrclib.net/api/get/'+record.record;
  const [preview]=await Promise.all([c.probePlaylistSong(s),c.syncJSON(url,4000)]);
  assert.equal(preview,'lyrics');
  assert.equal(requests,1);
  const source=c.playlistSong(c.resolve('Unknown','Guest - Topic'));
  c.fetch=async()=>{requests++;return Response.json({records:[]})};
  await Promise.all([c.lyricSourceRecords(source),c.lyricSourceRecords(source)]);
  assert.equal(requests,2);
  await c.lyricSourceRecords(source);
  assert.equal(requests,3);
  await Promise.all([c.fetchVideoSources(source,source.video),c.fetchVideoSources(source,source.video)]);
  assert.equal(requests,4);
  await c.fetchVideoSources(source,source.video);
  assert.equal(requests,5);
});

test('full title wins over another song whose name is a subtitle or an album alias',()=>{
  const c=client();
  for(const s of c.allJPTracks().filter(t=>c.hasTiming(t))){
    const item=c.resolve(s.artist+' - '+s.title+' (Official Music Video)',s.artist);
    if(item.matchId)assert.equal(item.matchId,s.id,s.title);
  }
});

test('only the matched upload can enable timed seeking and active-line tracking',async()=>{
  const c=client();
  let now=100;
  c.performance={now:()=>now};
  const item=c.resolve('Nostalgia','natori - Topic');
  const song=c.playlistSong(item),audio=c.verifiedAudio(song),p=c.MV_LYRIC_PAIRS[audio];
  const words=['あさ','ひる','よる'];
  const record={id:p.record,trackName:p.title,artistName:p.artist,duration:p.seconds,
    syncedLyrics:words.map((text,i)=>'[00:0'+(i+1)+'.15]'+text).join('\n'),plainLyrics:words.join('\n')};
  c.syncJSON=async url=>{if(url.endsWith('/'+record.id))return record;throw Error('not this version')};
  const sheet=await c.autoVersionSheet(song,audio,null,p.seconds);
  assert.ok(sheet.verified);
  assert.equal(await c.autoVersionSheet(song,item.video,null,p.seconds),null);
  assert.equal(await c.autoVersionSheet(song,audio,null,p.seconds+8),null);
  const SingPage=vm.runInContext('SingPage',c),player=new SingPage(song);
  let elapsed=0;
  Object.assign(player,{id:audio,ready:true,sheet,lines:sheet.lines,msg(){},highlight(i){this.current=i},
    yt:{seekTo(t){elapsed=t},playVideo(){},getCurrentTime(){return elapsed},getDuration(){return p.seconds}}});
  player.seek(1);
  assert.equal(elapsed,0);
  player.timed=true;
  player.seek(1);
  assert.equal(elapsed,2.15);
  now+=500;player.tick();now+=100;elapsed+=0.1;player.tick();
  assert.equal(player.current,1);
  elapsed=3.21;player.tick();
  assert.equal(player.current,2);
});
