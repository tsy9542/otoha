import { safeUpstream } from './upstream.mjs';

const bad = () => Response.json({error:'invalid request'},{status:400});
export async function appleCatalog(request,env) {
  const args=new URL(request.url).searchParams;
  const operation=args.get('operation');
  const term=args.get('term')||'', id=args.get('id')||'';
  const entity=args.get('entity')||'';
  const media=args.get('media')||'';
  const language=args.get('lang')||'ja_jp';
  const limit=args.get('limit')||'50';
  if(!['search','lookup'].includes(operation)||!['','song','album','musicArtist','musicVideo'].includes(entity)||
    !['','music','musicVideo'].includes(media)||!['ja_jp','en_us'].includes(language)||
    !/^\d{1,3}$/.test(limit)||Number(limit)<1||Number(limit)>200||
    (operation==='search'? !term.trim()||term.length>180: !/^\d{1,15}$/.test(id)))return bad();
  const query=new URLSearchParams({country:'jp',lang:language,limit});
  query.set(operation==='search'?'term':'id',operation==='search'?term:id);
  if(entity)query.set('entity',entity);
  if(media)query.set('media',media);
  try{
    const response=await safeUpstream('https://itunes.apple.com/'+operation+'?'+query,{signal:AbortSignal.timeout(4600)});
    const data=await response.json();
    return Response.json({results:Array.isArray(data.results)?data.results.slice(0,200):[]});
  }catch{
    // Only fall back for track requests. Never return a song as an album or artist.
    if(env?.ASSETS&&((operation==='search'&&entity==='song')||
        (operation==='lookup'&&!entity&&language==='ja_jp'))){
      try{
        const url=new URL('/search-backup.json',request.url);
        const file=await env.ASSETS.fetch(new Request(url));
        if(!file.ok)throw Error('Missing local catalog');
        const clean=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\s・._-]/g,'');
        const words=term.split(/\s+/).map(clean).filter(Boolean);
        const rows=await file.json();
        const results=[];
        for(const s of rows){
          if(operation==='lookup'?s.id!=='apple-'+id:!words.length||
              !words.every(w=>[s.artist,s.title,s.album,...(s.titleAliases||[])].some(t=>clean(t).includes(w))))continue;
          results.push({kind:'song',trackId:Number(s.id.slice(6)),artistName:s.artist,
            artistId:s.artistId,trackName:s.title,collectionName:s.album,trackTimeMillis:s.duration*1000||undefined});
          if(results.length>=Number(limit))break;
        }
        if(results.length)return Response.json({results,source:'catalog'});
      }catch{ /* Preserve a retryable upstream error for unknown tracks. */ }
    }
    return Response.json({error:'catalog unavailable'},{status:503});
  }
}
