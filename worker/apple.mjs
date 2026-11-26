import { safeUpstream } from './upstream.mjs';

const bad = () => Response.json({error:'invalid request'},{status:400});
export async function appleCatalog(request) {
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
    const response=await safeUpstream('https://itunes.apple.com/'+operation+'?'+query);
    const data=await response.json();
    return Response.json({results:Array.isArray(data.results)?data.results.slice(0,200):[]});
  }catch{return Response.json({error:'catalog unavailable'},{status:503})}
}
