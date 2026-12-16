#!/usr/bin/env node
// Merge data/discovered-pairs.json (from scripts/build-index.mjs) into the
// site's pair tables:
//   public/recording-pairs.js   OTOHA_AUDIO_BY_SONG + MV_LYRIC_PAIRS
//   worker/recording-index.json server-side index for /api/song
//
// Pair title/artist must be the LRCLIB record's exact trackName/artistName:
// both auto-sync.js and worker/song.mjs indexed() verify them against the
// fetched record. Idempotent: pairs already present are skipped.

import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pairsFile = process.argv[2] || 'data/discovered-pairs.json';
const discovered = JSON.parse(readFileSync(join(root, pairsFile), 'utf8')).pairs;

globalThis.window = globalThis;
for (const name of ['version-pairs', 'recording-pairs']) {
  vm.runInThisContext(readFileSync(join(root, 'public', name + '.js'), 'utf8'), { filename: name + '.js' });
}
const existingPairs = globalThis.MV_LYRIC_PAIRS || {};
const existingAudio = globalThis.OTOHA_AUDIO_BY_SONG || {};
const workerIndex = JSON.parse(readFileSync(join(root, 'worker', 'recording-index.json'), 'utf8'));

const fresh = discovered.filter(p => !existingPairs[p.audio] && !workerIndex[p.audio]);
console.log(`discovered ${discovered.length}, already merged ${discovered.length - fresh.length}, merging ${fresh.length}`);
if (!fresh.length) process.exit(0);

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchRecord(id) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch('https://lrclib.net/api/get/' + id, {
      headers: { 'User-Agent': 'otoha-index-prototype/0.1 (offline catalog indexing)' },
      signal: AbortSignal.timeout(8000),
    }).catch(() => null);
    if (res?.ok) return res.json();
    if (attempt >= 5) throw new Error(`LRCLIB ${id} HTTP ${res?.status || 'network'}`);
    await sleep(2000 * (attempt + 1)); // LRCLIB rate limit (429) backoff
  }
}
const rows = [];
for (const pair of fresh) {
  const record = await fetchRecord(pair.record);
  if (record.id !== pair.record || !record.syncedLyrics) {
    throw new Error(`LRCLIB ${pair.record} changed since discovery; rerun build-index`);
  }
  rows.push({ ...pair, recordTitle: record.trackName, recordArtist: record.artistName });
  await sleep(100);
}

const audioBySong = Object.fromEntries(rows.map(p => [p.songId, p.audio]));
const lyricPairs = Object.fromEntries(rows.map(p => [p.audio, {
  record: p.record, title: p.recordTitle, artist: p.recordArtist,
  seconds: p.seconds, channelId: p.channelId,
}]));
const stamp = new Date().toISOString().slice(0, 10);
appendFileSync(join(root, 'public', 'recording-pairs.js'),
  `\n// ${stamp}: ${rows.length} pairs from the offline index pipeline\n` +
  `// (scripts/build-index.mjs), each passed recordingRecord strict validation.\n` +
  `Object.assign(window.OTOHA_AUDIO_BY_SONG, ${JSON.stringify(audioBySong, null, 2)});\n` +
  `Object.assign(window.MV_LYRIC_PAIRS, ${JSON.stringify(lyricPairs, null, 2)});\n`);

for (const p of rows) {
  workerIndex[p.audio] = {
    record: p.record, title: p.recordTitle, artist: p.recordArtist,
    seconds: p.seconds, studio: true,
    names: [...new Set([p.title, p.recordTitle])],
    artists: [...new Set([p.artist, p.recordArtist])],
    channelId: p.channelId,
  };
}
writeFileSync(join(root, 'worker', 'recording-index.json'),
  JSON.stringify(workerIndex, null, 1) + '\n');
console.log(`merged ${rows.length} pairs; worker index now ${Object.keys(workerIndex).length} entries`);
