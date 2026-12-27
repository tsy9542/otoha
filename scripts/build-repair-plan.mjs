// Build the scheduler input from the same catalogue and aliases that the browser uses.
// This is a metadata-only release artifact. No lyrics or user data are written.
import {readFileSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const read=file=>readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const c=vm.createContext({Intl,URL,URLSearchParams,document:{addEventListener(){}}});
c.window=c;
for(const name of ['tracks','mv-catalog','artists-data','more-artists','discovery-songs','timing','natori-works','channel-index','reading-index','services','alignment','version-pairs','media-catalog','cue-profiles','recording-pairs','auto-sync','sing','artist-pages']){
  vm.runInContext(read(name+'.js'),c,{filename:name+'.js'});
}
c.rows=JSON.parse(read('search-backup.json'));
const songs=vm.runInContext(`indexTracks(rows);
allJPTracks().map(s=>{
  const a=artistOf(s.artist),audio=verifiedAudio(s);
  const pins=[s.video,audio].filter(id=>id&&MV_LYRIC_PAIRS[id]);
  const titles=[...new Set([s.title,...(s.titleAliases||[])].filter(Boolean))].slice(0,5);
  return {id:s.id,artist:s.artist,titles,seconds:s.duration||undefined,
    audio:audio||undefined,video:s.video||undefined,pins:[...new Set(pins)],
    reading:s.readingRecord?.record||window.OTOHA_READING_IDS?.[s.artist]?.[s.title],
    artists:[...new Set([s.artist,a?.name,a?.latin,...(a?.aliases||[])].filter(Boolean))]};
})`,c);
const artists={},jobs=[];
for(const {artists:names,...job} of songs){
  artists[job.artist]=names;
  job.base=createHash('sha256').update(JSON.stringify(job)).digest('hex').slice(0,16);
  jobs.push(job);
}
jobs.sort((a,b)=>a.base<b.base?-1:1);
const revision=createHash('sha256').update(JSON.stringify({artists,jobs})).digest('hex').slice(0,16);
const pairs=read('recording-pairs.js').replace(/^window\.OTOHA_CATALOG_REVISION=.*\n/m,'');
writeFileSync(new URL('../public/recording-pairs.js',import.meta.url),
  pairs.trimEnd()+`\nwindow.OTOHA_CATALOG_REVISION='${revision}';\n`);
writeFileSync(new URL('../worker/repair-plan.json',import.meta.url),
  '{"revision":"'+revision+'","artists":'+JSON.stringify(artists)+',"jobs":[\n'+jobs.map(j=>JSON.stringify(j)).join(',\n')+'\n]}\n');
console.log('Scheduled songs:',jobs.length);
