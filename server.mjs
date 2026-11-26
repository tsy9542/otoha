import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, extname, sep } from 'node:path';
import { Readable } from 'node:stream';
import { readPlaylistPage } from './worker/playlist.mjs';
import { songLookup, lyricRecord } from './worker/song.mjs';
import { musicSources } from './worker/music-sources.mjs';

const root = fileURLToPath(new URL('./public/', import.meta.url));
const handlers = new Map([
  ['/api/playlist', readPlaylistPage],
  ['/api/song', songLookup],
  ['/api/lyric-record', lyricRecord],
  ['/api/music-sources', musicSources]
]);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.gz': 'application/gzip',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

async function handle(request) {
  const url = new URL(request.url);
  const handler = handlers.get(url.pathname);
  if (handler) return handler(request);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null,{status:405});
  const path = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!path.startsWith(root.endsWith(sep) ? root : root + sep)) return new Response('Not found',{status:404});
  try {
    const info = await stat(path);
    if (!info.isFile()) return new Response('Not found',{status:404});
    return new Response(request.method === 'HEAD' ? null : await readFile(path), {
      headers: {'Content-Type':contentTypes[extname(path)] || 'application/octet-stream','Content-Length':String(info.size)}
    });
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return new Response('Not found',{status:404});
    throw error;
  }
}

const port = Number(process.env.PORT || 5173);
const host = process.env.HOST || '127.0.0.1';
createServer(async (incoming, outgoing) => {
  try {
    const init = { method:incoming.method, headers:incoming.headers };
    if (incoming.method !== 'GET' && incoming.method !== 'HEAD') {
      init.body = Readable.toWeb(incoming);
      init.duplex = 'half';
    }
    const response = await handle(new Request(new URL(incoming.url, 'http://localhost'), init));
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500, {'Content-Type':'text/plain'});
    outgoing.end('Internal server error');
  }
}).listen(port, host, () => console.log('OTOHA listening on http://' + host + ':' + port));
