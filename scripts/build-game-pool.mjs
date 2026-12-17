import fs from 'node:fs'
import vm from 'node:vm';
const c=vm.createContext({URL,URLSearchParams,Intl,setTimeout,clearTimeout,AbortController,document:{addEventListener(){}}});
c.window=c;
for(const name of ['tracks','mv-catalog','artists-data','more-artists','discovery-songs','timing','natori-works','channel-index','reading-index','services','alignment','version-pairs','media-catalog','cue-profiles','recording-pairs','auto-sync','sing','artist-pages','artist-discovery']){
  vm.runInContext(fs.readFileSync('public/'+name+'.js','utf8'),c,{filename:name+'.js'});
}
c.indexTracks(JSON.parse(fs.readFileSync('public/search-backup.json')));
// For the blind challenge, eligibility is independent of video availability.
const pool={},normalize=vm.runInContext('norm',c);
for(const artist of ['kitani','yonezu','natori']){
  const songs=[],seen=new Set();
  for(const song of c.allJPTracks()){
    if(c.artistOf(song.artist)?.id!==artist)continue;
    const key=normalize(song.title);
    if(!key||seen.has(key)||/\b(instrumental|karaoke)\b|カラオケ|オフボーカル/i.test(song.title))continue;
    seen.add(key);songs.push(song.id);
  }
  if(songs.length<5)throw Error('Not enough songs for '+artist);
  pool[artist]={songs};
}
fs.writeFileSync('worker/game-pool.json',JSON.stringify(pool,null,2)+'\n');
