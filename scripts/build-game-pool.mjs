import fs from 'node:fs'
import vm from 'node:vm';
const c=vm.createContext({URL,URLSearchParams,Intl,setTimeout,clearTimeout,AbortController,document:{addEventListener(){}}});
c.window=c;
for(const name of ['tracks','mv-catalog','artists-data','more-artists','discovery-songs','timing','natori-works','channel-index','reading-index','services','alignment','version-pairs','media-catalog','cue-profiles','recording-pairs','auto-sync','sing','artist-pages','artist-discovery']){
  vm.runInContext(fs.readFileSync('public/'+name+'.js','utf8'),c,{filename:name+'.js'});
}
c.indexTracks(JSON.parse(fs.readFileSync('public/search-backup.json')));
let profiles=vm.runInContext('artistData',c);
// Keep the same canonical IDs as the learning page, without storing any media.
const pool={};
for(const {id} of profiles){
  const seen=new Set(),albums=new Set(),priority=[],rest=[];
  for(const song of c.allJPTracks()){
    if(c.artistOf(song.artist)?.id!==id)continue;
    const media=song.video||c.verifiedAudio(song)||'';
    const key=song.title.replace(/\s*[(（](?:feat\.|.*?edit|.*?ver\.?|acapella|ballad|demo|.*?version).*$/i,'').normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'');
    if(!/^[\w-]{11}$/.test(media)||!key||seen.has(key)||seen.has(media))continue;
    if(/\b(live|remix|instrumental|karaoke|acoustic)\b|カラオケ|オフボーカル/i.test(song.title))continue;
    seen.add(key);seen.add(media);
    const album=song.album||song.id;
    (song.video||!albums.has(album)?priority:rest).push(song.id);
    albums.add(album);
  }
  const songs=[...priority,...rest];
  if(songs.length<5)throw Error('Not enough songs for '+id);
  pool[id]={songs,visual:priority.length>=5?priority:songs.slice(0,5)};
}
fs.writeFileSync('worker/game-pool.json',JSON.stringify(pool,null,2)+'\n');
