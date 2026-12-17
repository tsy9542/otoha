import {gameAPI} from './game.mjs';
import { readRepairs } from './repair.mjs';
import { readPlaylistPage } from './playlist.mjs';
import { songLookup, lyricRecord } from './song.mjs';
import { musicSources } from './music-sources.mjs';
import { appleCatalog } from './apple.mjs';
import { readBounded } from './upstream.mjs';
import { secureResponse } from './security.mjs';

const routes=new Map([
  ['/api/games/board',{method:'GET',handler:gameAPI}],
  ['/api/games/play',{method:'POST',handler:gameAPI}],
  ['/api/repairs',{method:'GET',handler:readRepairs}],
  ['/api/playlist',{method:'POST',handler:readPlaylistPage}],
  ['/api/song',{method:'GET',handler:songLookup}],
  ['/api/lyric-record',{method:'GET',handler:lyricRecord}],
  ['/api/music-sources',{method:'GET',handler:musicSources}],
  ['/api/apple',{method:'GET',handler:appleCatalog}]
]);
const reply=(status,error,headers={})=>Response.json({error},{status,headers});
const rateError=()=>reply(429,'Too many requests',{'Retry-After':'60'});
const MAX_BODY=16*1024;
const MAX_QUERY=6000;
const localBuckets=new Map();
const cache=new Map();
const CACHE_BYTES=2*1024*1024;
let cachedBytes=0;

function localLimit(key,limit) {
  const now=Date.now(),bucket=localBuckets.get(key);
  if(bucket&&bucket.until>now){bucket.count++;return bucket.count<=limit}
  for(const [id,value] of localBuckets)if(value.until<=now)localBuckets.delete(id);
  if(localBuckets.size>=4096)return false;
  localBuckets.set(key,{count:1,until:now+60000});
  return true;
}
async function limit(env,key,global=false,playlist=false) {
  const binding=global?env?.UPSTREAM_LIMIT:playlist?env?.PLAYLIST_LIMIT:env?.CLIENT_LIMIT;
  if(binding){try{return Boolean((await binding.limit({key})).success)}catch{return false}}
  return localLimit((global?'global:':playlist?'playlist:':'client:')+key,global?180:playlist?15:60);
}

function cacheable(url) {
  return url.pathname==='/api/apple'||
    url.pathname==='/api/music-sources'&&url.searchParams.get('mode')==='video';
}
async function cacheKey(url) {
  const sorted=new URLSearchParams(url.searchParams);
  sorted.sort();
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url.pathname+'?'+sorted));
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
}
function removeCache(key) {
  const item=cache.get(key);
  if(item)cachedBytes-=item.bytes.byteLength;
  cache.delete(key);
}
function saveCache(key,item) {
  if(item.bytes.byteLength>128*1024)return;
  removeCache(key);
  while(cache.size>=100||cachedBytes+item.bytes.byteLength>CACHE_BYTES)removeCache(cache.keys().next().value);
  cache.set(key,item);
  cachedBytes+=item.bytes.byteLength;
}
function responseFrom(item) {
  return new Response(item.bytes,{status:item.status,headers:item.headers});
}
async function boundedPlaylistRequest(request) {
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw reply(415,'Expected JSON');
  if(Number(request.headers.get('content-length'))>MAX_BODY)throw reply(413,'Request too large');
  let bytes;
  try{bytes=await readBounded(request.body,MAX_BODY)}catch{throw reply(413,'Request too large')}
  const body=new TextDecoder().decode(bytes);
  let value;
  try{value=JSON.parse(body)}catch{throw reply(400,'Invalid JSON')}
  if(!value||Array.isArray(value)||typeof value!=='object'||typeof value.id!=='string'||!/^[\w-]{10,100}$/.test(value.id))throw reply(400,'Invalid playlist');
  if(Object.keys(value).some(key=>!['id','cursor','version','visitor'].includes(key)))throw reply(400,'Unknown field');
  return new Request(request.url,{method:'POST',headers:{'Content-Type':'application/json'},body});
}

export async function handleAPI(request,env={},client='local',context) {
  const url=new URL(request.url);
  const route=routes.get(url.pathname);
  const respond=response=>secureResponse(response,url.pathname);
  try{
    if(!route)return respond(reply(404,'Not found'));
    if(request.method!==route.method)return respond(reply(405,'Method not allowed',{'Allow':route.method}));
    if(url.search.length>MAX_QUERY)return respond(reply(414,'Query too long'));
    if([...url.searchParams].length>30)return respond(reply(400,'Too many query parameters'));
    // Browser cross-site requests cannot use this API with ambient credentials.
    const origin=request.headers.get('origin');
    if(origin&&origin!==url.origin)return respond(reply(403,'Cross-origin request rejected'));
    if(!await limit(env,client))return respond(rateError());
    if(route.handler===gameAPI){
      if(url.search.length>90)return respond(reply(400,'Invalid board'));
      if(!await limit(env,'games',true))return respond(rateError());
      return respond(await gameAPI(request,env));
    }
    if(url.pathname==='/api/repairs')return respond(url.search?reply(400,'Invalid query'):await readRepairs(env));
    if(url.pathname==='/api/playlist'){
      if(!await limit(env,client,false,true))return respond(rateError());
      request=await boundedPlaylistRequest(request);
    }
    const key=cacheable(url)?await cacheKey(url):null;
    if(key){
      const item=cache.get(key);
      if(item&&item.until>Date.now())return respond(responseFrom(item));
      if(item)removeCache(key);
      if(context&&globalThis.caches?.default){
        try{
          const response=await caches.default.match(new Request(url.origin+'/_otoha-cache/'+key));
          if(response)return respond(response);
        }catch{}
      }
    }
    if(!await limit(env,'upstream',true))return respond(rateError());
    if(!key)return respond(await route.handler(request));
    // Only cache public catalogue / video metadata, never playlist or lyric payloads.
    const response=await (url.pathname==='/api/apple'?appleCatalog(request,env):route.handler(request));
    const bytes=await readBounded(response.body,2*1024*1024);
    const item={bytes,status:response.status,headers:response.headers,until:Date.now()+120000};
    if(response.ok){
      saveCache(key,item);
      if(context&&globalThis.caches?.default&&bytes.byteLength<=128*1024){
        const cached=responseFrom(item);
        cached.headers.set('Cache-Control','public, max-age=120');
        context.waitUntil(caches.default.put(new Request(url.origin+'/_otoha-cache/'+key),cached).catch(()=>{}));
      }
    }
    return respond(responseFrom(item));
  }catch(error){
    return respond(error instanceof Response?error:reply(503,'Service temporarily unavailable'));
  }
}
