import pool from './game-pool.json' with {type:'json'};
import {readBounded} from './upstream.mjs';

const err=(status,error)=>Response.json({error},{status});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const validKey=(a,m)=>Object.hasOwn(pool,a)&&['picture','listen'].includes(m);
const TTL=15*60*1000, QUESTIONS=5, LIMIT=15000;

export async function gameAPI(request,env){
  const url=new URL(request.url);
  const artist=url.searchParams.get('artist'),mode=url.searchParams.get('mode');
  if([...url.searchParams].length!==2||!validKey(artist,mode))return err(400,'invalid board');
  const read=url.pathname==='/api/games/board';
  let data={action:'board'};
  if(!read){
    if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return err(415,'expected JSON');
    try{data=JSON.parse(new TextDecoder().decode(await readBounded(request.body,512)))}
    catch{return err(400,'invalid body')}
    const fields={start:['player'],replace:['token','round'],reveal:['token','round'],answer:['token','round','choice']};
    if(!data||!Object.hasOwn(fields,data.action)||typeof data.action!=='string')return err(400,'invalid action');
    const keys=['action',...fields[data.action]];
    if(Object.keys(data).length!==keys.length||!keys.every(k=>Object.hasOwn(data,k)))return err(400,'invalid fields');
    if(typeof (data.player??data.token)!=='string'||!uuid.test(data.player??data.token))return err(400,'invalid handle');
    if(data.action!=='start'&&(!Number.isInteger(data.round)||data.round<0||data.round>=QUESTIONS))return err(400,'invalid round');
    if(data.action==='answer'&&(!Number.isInteger(data.choice)||data.choice< -1||data.choice>3))return err(400,'invalid choice');
    if(data.action==='start'){
      // Derive an unlinkable key per board. Never persist the device secret or an IP.
      const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(artist+'/'+mode+'/'+data.player));
      data.player=Array.from(new Uint8Array(bytes).slice(0,16),v=>v.toString(16).padStart(2,'0')).join('');
    }
  }
  if(!env.GAME_BOARDS)return err(503,'practice only');
  const boards=env.GAME_BOARDS;
  const id=boards.idFromName(artist+':'+mode);
  return boards.get(id).fetch('https://board.internal/',{method:'POST',body:JSON.stringify({...data,artist,mode})});
}

function mix(items){
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){
    const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
const order={total:'hits DESC, total ASC, fastest ASC, stamp ASC',speed:'fastest ASC, hits DESC, stamp ASC'};
const invalid=()=>err(409,'round expired or already used');

// All requests on one board use a single synchronous transaction.
// No user-entered names, elapsed times, song IDs or score totals are accepted.
export class SongBoard{
  constructor(ctx){
    this.ctx=ctx;
    this.sql=ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, expires INTEGER, state TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS scores(player TEXT, kind TEXT, hits INTEGER, total INTEGER, fastest INTEGER, song TEXT, stamp INTEGER, PRIMARY KEY(player,kind))');
  }
  async fetch(req){
    const data=await req.json();
    if(!validKey(data.artist,data.mode))return err(400,'invalid board');
    if(data.action==='start'&&this.ctx.storage.getAlarm&&await this.ctx.storage.getAlarm()===null){
      await this.ctx.storage.setAlarm(Date.now()+TTL+1000);
    }
    const now=Date.now();
    return this.ctx.storage.transactionSync(()=>this.run(data,now));
  }
  async alarm(){
    this.sql.exec('DELETE FROM sessions WHERE expires<=?',Date.now());
    const [{next}]=this.sql.exec('SELECT min(expires) AS next FROM sessions');
    if(next)await this.ctx.storage.setAlarm(next+1000);
  }
  board(){
    const result={};
    for(const [kind,sort] of Object.entries(order)){
      result[kind]=[...this.sql.exec('SELECT substr(player,1,6) AS code,hits,total,fastest,song FROM scores WHERE kind=? ORDER BY '+sort+' LIMIT 10',kind)];
    }
    return result;
  }
  run(data,now){
    const {action,artist,mode}=data;
    if(action==='board')return Response.json(this.board());
    const entries=pool[artist];
    if(action==='start'){
      this.sql.exec('DELETE FROM sessions WHERE expires<=?',now);
      if([...this.sql.exec('SELECT COUNT(*) AS n FROM sessions')][0].n>=512)return err(429,'busy');
      const token=crypto.randomUUID();
      const candidates=mode==='picture'?entries.visual:entries.songs;
      const questions=mix(candidates).slice(0,QUESTIONS).map(song=>({
        song, options:mix([song,...mix(candidates.filter(t=>t!==song)).slice(0,3)])
      }));
      const state={player:data.player,round:0,questions,hits:0,total:0,fastest:null,song:null,ready:now};
      this.sql.exec('INSERT INTO sessions VALUES(?,?,?)',token,now+TTL,JSON.stringify(state));
      return Response.json({token,code:data.player.slice(0,6),song:questions[0].song});
    }
    const [row]=this.sql.exec('SELECT state FROM sessions WHERE token=? AND expires>?',data.token,now);
    if(!row)return invalid();
    const s=JSON.parse(row.state);
    if(s.round!==data.round)return invalid();
    const current=s.questions[s.round];
    const save=()=>this.sql.exec('UPDATE sessions SET state=? WHERE token=?',JSON.stringify(s),data.token);
    if(action==='replace'){
      // A blocked embed can only be replaced before the choices are available.
      const removed=s.removed||[];
      if(mode!=='listen'||s.started||removed.length>=3)return invalid();
      const skip=new Set([...removed,...s.questions.map(q=>q.song)]);
      const [song]=mix(entries.songs.filter(id=>!skip.has(id)));
      if(!song)return invalid();
      s.removed=[...removed,current.song];
      s.questions[s.round]={song,options:mix([song,...mix(entries.songs.filter(t=>t!==song)).slice(0,3)])};
      s.ready=now;
      save();
      return Response.json({song});
    }
    if(action==='reveal'){
      if(s.started||mode==='listen'&&now-s.ready<4500)return invalid();
      s.started=now;
      save();
      return Response.json({options:current.options});
    }
    if(action!=='answer'||!s.started)return invalid();
    const ms=now-s.started;
    if(ms<150&&data.choice!==-1)return invalid();
    const hit=ms<=LIMIT+1500&&current.options[data.choice]===current.song;
    if(hit){
      s.hits++;s.total+=ms;
      if(s.fastest===null||ms<s.fastest){s.fastest=ms;s.song=current.song}
    }else s.total+=LIMIT+1500;
    const response={hit,ms:hit?ms:null};
    s.round++;
    if(s.round<QUESTIONS){
      delete s.started;s.ready=now;save();
      return Response.json({...response,next:s.questions[s.round].song});
    }
    this.sql.exec('DELETE FROM sessions WHERE token=?',data.token);
    if(s.hits>0){
      for(const [kind,sort] of Object.entries(order)){
        const [prev]=this.sql.exec('SELECT hits,total,fastest FROM scores WHERE player=? AND kind=?',s.player,kind);
        const better=!prev||(kind==='speed'?s.fastest<prev.fastest:
          s.hits>prev.hits||s.hits===prev.hits&&(s.total<prev.total||s.total===prev.total&&s.fastest<prev.fastest));
        if(!better)continue;
        this.sql.exec('INSERT OR REPLACE INTO scores VALUES(?,?,?,?,?,?,?)',s.player,kind,s.hits,s.total,s.fastest,s.song,now);
        this.sql.exec('DELETE FROM scores WHERE kind=? AND player NOT IN (SELECT player FROM scores WHERE kind=? ORDER BY '+sort+' LIMIT 30)',kind,kind);
      }
    }
    return Response.json({...response,finished:true,board:this.board()});
  }
}
