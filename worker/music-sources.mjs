import recordingIndex from './recording-index.json' with {type:'json'};
import { safeUpstream } from './upstream.mjs';
import { inspectVideo, findRecording, lyricCandidates } from './song.mjs';

const idPattern = /^[\w-]{11}$/;
const norm = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const versions = /\b(?:cover(?:ed)?|live|remix|acoustic|instrumental|karaoke|reaction|short version|trailer|teaser)\b|歌ってみた|弾き語り|カラオケ|ライブ版/i;
const list = (url, key) => [...new Set(url.searchParams.getAll(key).map(x=>x.trim()).filter(x=>x && x.length<=160))].slice(0,6);
const japan = 'https://www.uta-net.com';
const youtube = 'https://www.youtube.com';

async function get(url, type='text') {
  const r=await safeUpstream(url,{signal:AbortSignal.timeout(5000)});
  if(!r.ok) throw Error('Source HTTP '+r.status);
  return r[type]();
}
function* results(value) {
  if(!value || typeof value!=='object') return;
  if(value.videoRenderer) { yield value.videoRenderer; return; }
  for(const child of Object.values(value)) yield* results(child);
}
const runs = field => field?.runs?.map(x=>x.text).join('') || field?.simpleText || '';
const has = (values,value) => values.some(x=>norm(x)===norm(value));
function titleMatches(titles, value) {
  const cleaned=value.replace(/(?:【|\[|\(|（)\s*(?:official(?: music)? video|music video|lyric video|official audio|MV|ミュージックビデオ)\s*(?:】|\]|\)|）)/ig,'');
  const parts=cleaned.split(/\s+[-−–—]\s+/);
  const quoted=[...cleaned.matchAll(/[「『]([^」』]+)[」』]/g)].map(m=>m[1]);
  return [cleaned,...quoted,parts[0],...(parts.length===2?[parts[1]]:[])].some(t=>has(titles,t));
}
async function videoSearch(url,titles,artists) {
  const region=(url.searchParams.get('region')||'TW').toUpperCase();
  if(!/^[A-Z]{2}$/.test(region)) return [];
  const terms=[titles[0]+' '+artists[0],(titles.find(t=>/^[\x20-\x7e]+$/.test(t))||titles[1]||titles[0])+' '+(artists.find(a=>/^[\x20-\x7e]+$/.test(a))||artists[0])];
  const exclusions=list(url,'exclude').filter(x=>idPattern.test(x));
  const trustedChannels=new Set(Object.values(recordingIndex)
    .filter(record=>record.channelId&&record.artists?.some(artist=>has(artists,artist)))
    .map(record=>record.channelId));
  const allowedChannels=trustedChannels;
  const searches=[...new Set(terms)].map(async search_query=>{
    const html=await get(youtube+'/results?'+new URLSearchParams({search_query,gl:region,hl:'zh-TW'}));
    const json=html.match(/var ytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s)?.[1];
    return [...results(JSON.parse(json||'null'))].slice(0,25);
  });
  const [pages,audio]=await Promise.all([
    Promise.allSettled(searches),
    Promise.any(terms.map((_,i)=>findRecording(i?[titles[1]||titles[0],...titles]:titles,i?[artists.find(a=>/^[\x20-\x7e]+$/.test(a))||artists[0],...artists]:artists,region).then(v=>{if(!v)throw Error();return v}))).catch(()=>null)
  ]);
  const candidates=new Set();
  for(const page of pages) if(page.status==='fulfilled') for(const row of page.value){
    const title=runs(row.title),byline=row.ownerText?.runs?.[0],owner=byline?.text||'';
    const channel=byline?.navigationEndpoint?.browseEndpoint?.browseId;
    const badge=row.ownerBadges?.some(b=>b.metadataBadgeRenderer?.style==='BADGE_STYLE_TYPE_VERIFIED_ARTIST');
    const credit=owner.replace(/\s*-\s*Topic$/i,'').split(/\s*[/／]\s*/);
    if(idPattern.test(row.videoId)&&!exclusions.includes(row.videoId)&&!versions.test(title)&&titleMatches(titles,title)&&
       (allowedChannels.has(channel)||badge&&credit.some(a=>has(artists,a)))) candidates.add(row.videoId);
  }
  const checked=await Promise.allSettled([...candidates].slice(0,4).map(async id=>{
    try {const info=await inspectVideo(id,region);return info.embed?{id,audio:info.studio}:null;}
    catch(e){return e.message==='Video unavailable'?null:{id,audio:false};}
  }));
  const videos=checked.flatMap(r=>r.status==='fulfilled'&&r.value?[r.value]:[]);
  if(audio?.id&&!exclusions.includes(audio.id)&&!videos.some(v=>v.id===audio.id))videos.push({id:audio.id,audio:true});
  if(!videos.length&&pages.every(p=>p.status==='rejected'))throw Error('Video sources unavailable');
  return videos.sort((a,b)=>Number(a.audio)-Number(b.audio));
}
const decode = value => value.replace(/<[^>]*>/g,'').replace(/&(?:amp|quot|apos|lt|gt|#39|#x27|nbsp);/g,m=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&#39;':"'",'&#x27;':"'",'&nbsp;':' '})[m]).trim();
function lyricLinks(html,titles,artists) {
  const hits=[];
  for(const [,row] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const song=row.match(/href="(\/song\/\d+\/)"[^>]*>[\s\S]*?<span[^>]*class="[^"]*\bsonglist-title\b[^"]*"[^>]*>([\s\S]*?)<\/span>/i);
    const artist=row.match(/href="\/artist\/\d+\/"[^>]*>([\s\S]*?)<\/a>/i);
    if(song&&artist&&has(titles,decode(song[2]))&&has(artists,decode(artist[1])))hits.push(japan+song[1]);
  }
  return [...new Set(hits)];
}
async function lyricSearch(url,titles,artists) {
  const pinned=url.searchParams.get('uta');
  const [libraries,links]=await Promise.all([
    lyricCandidates(titles,artists).catch(()=>[]),
    /^\d{1,8}$/.test(pinned||'')?Promise.resolve([japan+'/song/'+pinned+'/']):Promise.allSettled(titles.slice(0,2).map(Keyword=>get(japan+'/search/?'+new URLSearchParams({Aselect:'2',Keyword})).then(html=>lyricLinks(html,titles,artists)))).then(r=>r.flatMap(x=>x.status==='fulfilled'?x.value:[]))
  ]);
  const rows=libraries;
  const records=[...new Map(rows.filter(r=>!r.instrumental&&has(titles,r.trackName)&&has(artists,r.artistName)&&/[ぁ-ヿ]/.test(r.plainLyrics||r.syncedLyrics)).map(r=>[r.id,r])).values()];
  return {records,urls:[...new Set(links)].slice(0,3)};
}
export async function musicSources(request) {
  const url=new URL(request.url), titles=list(url,'title'), artists=list(url,'artist'), mode=url.searchParams.get('mode');
  if(request.method!=='GET'||!titles.length||!artists.length||!['video','lyrics'].includes(mode))return Response.json({error:'invalid request'},{status:400});
  const headers={'Cache-Control':'private, no-store'};
  try {
    const value=mode==='video'?{videos:await videoSearch(url,titles,artists)}:await lyricSearch(url,titles,artists);
    return Response.json(value,{headers});
  } catch {
    return Response.json({error:'source unavailable'},{status:503,headers});
  }
}
