// Run locally from the repository root, with sources cleared for public game use.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, readdirSync, writeFileSync } from 'node:fs';
import { join, parse, sep } from 'node:path';
import pool from '../worker/game-pool.json' with {type:'json'};

const [flag,dir]=process.argv.slice(2);
if(flag!=='--licensed-dir'||!dir)throw Error('Usage: node scripts/build-quiz-clips.mjs --licensed-dir /path/to/cleared-audio');
const root=realpathSync(process.cwd()),input=realpathSync(dir);
if(input===root||input.startsWith(root+sep))throw Error('Keep source recordings outside the project.');
const manifest=JSON.parse(readFileSync('public/quiz-clips.json','utf8'));
const allowed=new Map(Object.entries(pool).flatMap(([artist,{songs}])=>songs.map(id=>[id,artist])));
const batch=new Map();
for(const entry of readdirSync(input,{withFileTypes:true})){
  if(!entry.isFile()||!/\.(wav|mp3|flac|m4a|ogg|opus|aac|webm)$/i.test(entry.name))continue;
  const file=join(input,entry.name),id=parse(entry.name).name,artist=allowed.get(id);
  if(!artist||batch.has(id))throw Error('Unknown or duplicate song ID: '+id);
  const run=(tool,args)=>{
    const r=spawnSync(tool,args,{maxBuffer:1024*1024,timeout:30000});
    if(r.status!==0)throw Error(tool+' failed on '+id);
    return r.stdout;
  };
  const duration=Number(run('ffprobe',['-v','error','-protocol_whitelist','file','-show_entries','format=duration','-of','csv=p=0',file]));
  if(!Number.isFinite(duration)||duration<5)throw Error('At least 5 seconds required for '+id);
  const src=['-hide_banner','-nostdin','-loglevel','error','-protocol_whitelist','file','-ss',String((duration-5)*.36),'-i',file,
    '-map','0:a:0','-vn','-sn','-dn','-t','5','-map_metadata','-1','-map_chapters','-1','-ac','1','-ar','24000'];
  const pcm=run('ffmpeg',[...src,'-f','s16le','pipe:1']);
  if(pcm.length<240000||!new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2).some(v=>Math.abs(v)>120))throw Error('Short or silent excerpt: '+id);
  const bytes=run('ffmpeg',[...src,'-af','afade=t=in:d=0.035,afade=t=out:st=4.9:d=0.1','-c:a','libmp3lame','-b:a','96k',
    '-id3v2_version','0','-write_id3v1','0','-write_xing','0','-f','mp3','pipe:1']);
  const name=createHash('sha256').update(bytes).digest('hex').slice(0,32)+'.mp3';
  if([...batch.values()].some(item=>item.name===name))throw Error('Duplicate audio: '+id);
  manifest[artist][id]=name;
  batch.set(id,{name,bytes});
}
if(!batch.size)throw Error('No recordings found');
mkdirSync('public/quiz-clips',{recursive:true});
for(const {name,bytes} of batch.values())writeFileSync(join('public/quiz-clips',name),bytes);
writeFileSync('public/quiz-clips.json',JSON.stringify(manifest,null,2)+'\n');
console.log('Prepared '+batch.size+' five-second clips. Check the preview before publishing.');
