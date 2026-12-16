// Server-side requests are restricted to the public services the app uses.
const allowedHosts = new Set(['www.youtube.com','youtube.com','music.youtube.com','lrclib.net','noembed.com','www.uta-net.com','itunes.apple.com']);
const maxResponse = 6 * 1024 * 1024;

export async function readBounded(stream, maxBytes) {
  if (!stream) return new Uint8Array();
  const reader=stream.getReader(), chunks=[];
  let total=0;
  try {
    while (true) {
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>maxBytes){await reader.cancel();throw Error('Body too large')}
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes=new Uint8Array(total);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
  return bytes;
}

export async function safeUpstream(input, init={}) {
  const url=new URL(input);
  if(url.protocol!=='https:'||url.username||url.password||url.port||!allowedHosts.has(url.hostname))throw Error('Upstream not allowed');
  // Never follow a redirect to a different host, including private networks.
  // redirect:'error' needs the fetch_redirect_error compatibility flag on
  // compatibility dates before 2026-12-22 and throws without it, so use
  // 'manual' and reject redirect statuses ourselves.
  const result=await fetch(url,{...init,redirect:'manual',signal:init.signal||AbortSignal.timeout(6500)});
  if([301,302,303,307,308].includes(result.status)){await result.body?.cancel();throw Error('Upstream redirect rejected')}
  if(!result.ok)throw Error('Source HTTP '+result.status);
  if(Number(result.headers.get('content-length'))>maxResponse){await result.body?.cancel();throw Error('Source response too large')}
  // Bound actual decoded bytes as well, since Content-Length may be absent or compressed.
  const bytes=await readBounded(result.body,maxResponse);
  const headers=new Headers(result.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  return new Response(bytes,{status:result.status,headers});
}
