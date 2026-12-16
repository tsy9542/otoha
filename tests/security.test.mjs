import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAPI } from '../worker/api.mjs';
import { readBounded, safeUpstream } from '../worker/upstream.mjs';
import { secureResponse } from '../worker/security.mjs';
import worker from '../worker/index.mjs';
const origin='https://otoha.example';
const request=(path,init)=>new Request(origin+path,init);
const allow={limit:async()=>({success:true})};
const environment={CLIENT_LIMIT:allow,PLAYLIST_LIMIT:allow,UPSTREAM_LIMIT:allow};
const jsonPost=value=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});

test('API methods, origin, request size and query bounds',async()=>{
  assert.equal((await handleAPI(request('/api/unknown'),environment)).status,404);
  assert.equal((await handleAPI(request('/api/playlist'),environment)).status,405);
  assert.equal((await handleAPI(request('/api/song',{headers:{origin:'https://other.example'}}),environment)).status,403);
  assert.equal((await handleAPI(request('/api/song?title='+ 'a'.repeat(6100)),environment)).status,414);
  assert.equal((await handleAPI(request('/api/playlist',{method:'POST',body:'not json'}),environment)).status,415);
  assert.equal((await handleAPI(request('/api/playlist',jsonPost({id:'a'.repeat(17000)})),environment)).status,413);
  assert.equal((await handleAPI(request('/api/playlist',jsonPost({id:12})),environment)).status,400);
});

test('rate limiter rejects before calling upstream and provides retry hint',async()=>{
  const blocked={...environment,CLIENT_LIMIT:{limit:async()=>({success:false})}};
  const response=await handleAPI(request('/api/song'),blocked);
  assert.equal(response.status,429);
  assert.equal(response.headers.get('Retry-After'),'60');
  assert.equal(response.headers.get('Cache-Control'),'private, no-store');
});
test('upstream responses and request bodies are size-bounded',async()=>{
  assert.deepEqual(await readBounded(new Response('abc').body,3),new Uint8Array([97,98,99]));
  await assert.rejects(readBounded(new Response('abcd').body,3),/Body too large/);
  await assert.rejects(safeUpstream('https://example.org/'),/Upstream not allowed/);
});
test('upstream redirects are rejected without redirect:error',async()=>{
  const original=globalThis.fetch;
  let seen;
  globalThis.fetch=async(url,init)=>{seen=init;return new Response(null,{status:302,headers:{location:'https://example.org/'}})};
  try{
    await assert.rejects(safeUpstream('https://lrclib.net/api/get/1'),/Upstream redirect rejected/);
    assert.equal(seen.redirect,'manual');
  }finally{globalThis.fetch=original}
});
test('metadata caches do not include lyric or playlist payloads',async()=>{
  const original=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{calls++;return Response.json({results:[{trackId:1,trackName:'Test'}]})};
  try{
    const first=await handleAPI(request('/api/apple?operation=search&term=test'),environment);
    assert.equal(first.status,200);
    assert.equal((await first.json()).results[0].trackName,'Test');
    const next=await handleAPI(request('/api/apple?term=test&operation=search'),environment);
    assert.equal(next.status,200);
    assert.equal(calls,1);
    assert.equal((await handleAPI(request('/api/apple?operation=search&term=test&limit=1000'),environment)).status,400);
  }finally{globalThis.fetch=original}
});
test('headers isolate embeds and API from the main document',async()=>{
  const page=secureResponse(new Response('page'),'/');
  assert.match(page.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
  assert.doesNotMatch(page.headers.get('Content-Security-Policy').split(';')[1],/unsafe-inline|unsafe-eval|itunes\.apple/);
  const frame=secureResponse(new Response('frame'),'/live-widget-frame.html');
  assert.equal(frame.headers.get('X-Frame-Options'),'SAMEORIGIN');
  assert.match(frame.headers.get('Content-Security-Policy'),/widgetv3\.bandsintown\.com/);
  const response=await worker.fetch(request('/api/unknown'),{...environment,ASSETS:{fetch:()=>new Response('asset')}});
  assert.equal(response.status,404);
  assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');
});
