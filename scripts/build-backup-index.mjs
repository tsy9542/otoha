#!/usr/bin/env node
// Offline index pipeline for public/search-backup.json (the Apple track
// pool behind search fallback). Same idea as build-index.mjs, scaled:
//   1. Apple lookup (batched by trackId) gives duration/album reference.
//   2. LRCLIB candidates are pre-filtered against that duration, so the
//      YouTube Music audio search only runs for songs with a plausible
//      synced-lyrics record.
//   3. Survivors go through findRecording + recordingRecord strict
//      validation exactly as the live site does.
// Results cache per song in data/.cache-backup/ (resumable), verified
// pairs land in data/discovered-backup-pairs.json for merge-pairs.mjs.
//
// Usage: node scripts/build-backup-index.mjs [--limit N] [--concurrency N]
//        [--artist NAME] [--refresh] [--report-only]

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { findRecording, recordingRecord, lyricCandidates } from '../worker/song.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 ? args[i + 1] : fallback;
};
const LIMIT = Number(opt('limit', 0)) || Infinity;
const CONCURRENCY = Number(opt('concurrency', 3));
const ONLY_ARTIST = opt('artist', '');
const REFRESH = args.includes('--refresh');
const REPORT_ONLY = args.includes('--report-only');
const UA = 'otoha-index-prototype/0.1 (offline catalog indexing)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const normalize = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const knownVersion = /(?:\blive\b|\bremix\b|\bcover(?:ed)?\b|\bacoustic\b|\binstrumental\b|short ver|弾き語り|歌ってみた|カバー|ライブ版|現場版)/i;

// Artist profiles (latin names / aliases) from the site data.
globalThis.window = globalThis;
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
for (const name of ['artists-data', 'more-artists']) {
  vm.runInThisContext(readFileSync(join(root, 'public', name + '.js'), 'utf8'), { filename: name + '.js' });
}
const profiles = [...(globalThis.ARTISTS_DATA || []), ...(globalThis.MORE_ARTISTS || [])];
const profileOf = artist => profiles.find(p => p.name === artist || (p.aliases || []).includes(artist));
const EXTRA_LATIN = { '星野源': 'Gen Hoshino' };

function titleVariants(title) {
  const variants = [title];
  const stripped = title
    .replace(/\s*[\[(](?:feat\.|featuring|OP Theme|ED Theme|TV Size|from\s)[^\])]*[\])]\s*$/i, '')
    .replace(/\s+-\s+.*(?:Theme|Version|Ver\.)\s*$/i, '')
    .trim();
  if (stripped && stripped !== title) variants.push(stripped);
  return variants;
}

const backup = JSON.parse(readFileSync(join(root, 'public', 'search-backup.json'), 'utf8'));
const unique = new Map();
for (const row of backup) {
  const key = normalize(row.artist) + '|' + normalize(row.title);
  if (!unique.has(key)) unique.set(key, row);
}
let songs = [...unique.values()].filter(r => !knownVersion.test(r.title));
if (ONLY_ARTIST) songs = songs.filter(r => r.artist === ONLY_ARTIST);
songs = songs.slice(0, LIMIT);
console.log(`backup ${backup.length} rows, ${unique.size} unique, probing ${songs.length}`);

// Batched Apple lookup for duration/album reference clocks.
async function appleLookup(rows) {
  const byId = new Map();
  for (let i = 0; i < rows.length; i += 100) {
    const ids = rows.slice(i, i + 100).map(r => r.id.replace('apple-', ''));
    try {
      const res = await fetch('https://itunes.apple.com/lookup?' +
        new URLSearchParams({ id: ids.join(','), country: 'JP', entity: 'song' }),
        { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
      if (res.ok) {
        for (const t of (await res.json()).results || []) {
          if (t.trackId && t.trackTimeMillis) {
            byId.set('apple-' + t.trackId, {
              seconds: t.trackTimeMillis / 1000, album: t.collectionName || '',
              trackName: t.trackName, artistName: t.artistName,
            });
          }
        }
      } else console.error('apple lookup HTTP', res.status);
    } catch (e) { console.error('apple lookup', e.message); }
    await sleep(300);
  }
  return byId;
}

function textConsistent(record) {
  let prior = -1; const text = [];
  for (const row of record.syncedLyrics.trim().split(/\r?\n/)) {
    if (!row.trim() || /^\[(?:ar|ti|al|by):/i.test(row)) continue;
    const m = row.trim().match(/^\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]\s*(.*)$/);
    if (!m) return false;
    if (!m[4]) continue;
    const t = Number(m[1]) * 60 + Number(m[2]) + Number('0.' + (m[3] || '0'));
    if (t <= prior) return false;
    prior = t; text.push(m[4]);
  }
  return text.length >= 3 && normalize(text.join('')) === normalize(record.plainLyrics);
}

async function probe(song, apple) {
  const profile = profileOf(song.artist);
  const titles = titleVariants(song.title);
  const artists = [...new Set([song.artist, profile?.name, profile?.latin,
    EXTRA_LATIN[song.artist], ...(profile?.aliases || [])].filter(Boolean))];
  const result = { id: song.id, artist: song.artist, title: song.title, apple: apple || null };
  if (!apple) { result.verdict = 'no-apple-reference'; return result; }

  // LRCLIB prefilter against the Apple duration.
  let rows;
  try {
    rows = await lyricCandidates(titles, artists);
  } catch (e) {
    await sleep(3000);
    rows = await lyricCandidates(titles, artists).catch(() => null);
    if (!rows) { result.verdict = 'lyrics-service-error'; return result; }
  }
  const allowedT = new Set(titles.map(normalize));
  const allowedA = new Set(artists.map(normalize));
  const plausible = rows.filter(r => r.syncedLyrics && r.plainLyrics && !r.instrumental &&
    allowedT.has(normalize(r.trackName)) && allowedA.has(normalize(r.artistName)) &&
    !knownVersion.test(r.albumName || '') &&
    Math.abs(r.duration - apple.seconds) <= 2.5 && /[ぁ-ヿ]/.test(r.plainLyrics) &&
    textConsistent(r));
  result.lyricCandidates = rows.length;
  result.plausible = plausible.map(r => ({ id: r.id, albumName: r.albumName, duration: r.duration }));
  if (!plausible.length) {
    result.verdict = rows.some(r => r.syncedLyrics) ? 'no-plausible-lyrics' : 'no-lyrics';
    return result;
  }

  // Official studio audio, same attempts as build-index / songLookup.
  const englishTitle = titles.find(t => /^[\x20-\x7e]+$/.test(t) && normalize(t) !== normalize(titles[0]));
  const latinArtist = artists.find(a => /^[\x20-\x7e]+$/.test(a));
  const attempts = [[titles, artists]];
  if (englishTitle) attempts.push([[englishTitle, ...titles], [latinArtist || artists[0], ...artists]]);
  if (latinArtist && latinArtist !== artists[0]) attempts.push([titles, [latinArtist, ...artists]]);
  let audio = null;
  for (const [t, a] of attempts) {
    audio = await findRecording(t, a, 'TW').catch(() => null);
    if (audio) break;
  }
  if (!audio) { result.verdict = 'lyrics-no-audio'; return result; }
  result.audio = { id: audio.id, title: audio.title, artist: audio.artist,
    album: audio.album || '', seconds: audio.seconds, channelId: audio.channelId };

  const record = await recordingRecord(audio, titles, artists).catch(async () => {
    await sleep(3000);
    return recordingRecord(audio, titles, artists).catch(() => null);
  });
  if (!record) { result.verdict = 'audio-record-rejected'; return result; }
  result.record = { id: record.id, duration: record.duration, albumName: record.albumName || '' };
  result.verdict = 'new-verified-pair';
  return result;
}

const cacheDir = join(root, 'data', '.cache-backup');
mkdirSync(cacheDir, { recursive: true });
const appleById = REPORT_ONLY ? new Map() : await appleLookup(songs);
console.log(`apple references: ${appleById.size}/${songs.length}`);

const results = new Array(songs.length);
let done = 0, cursor = 0;
async function worker() {
  while (cursor < songs.length) {
    const i = cursor++;
    const song = songs[i];
    const cacheFile = join(cacheDir, song.id + '.json');
    if (!REFRESH && existsSync(cacheFile)) {
      results[i] = JSON.parse(readFileSync(cacheFile, 'utf8'));
    } else if (REPORT_ONLY) {
      results[i] = { id: song.id, artist: song.artist, title: song.title, verdict: 'not-probed' };
    } else {
      try {
        results[i] = await probe(song, appleById.get(song.id));
      } catch (e) {
        results[i] = { id: song.id, artist: song.artist, title: song.title,
          verdict: 'probe-error', error: e.message };
      }
      writeFileSync(cacheFile, JSON.stringify(results[i]));
      await sleep(150);
    }
    done++;
    if (done % 50 === 0 || done === songs.length) {
      const counts = {};
      for (const r of results) if (r) counts[r.verdict] = (counts[r.verdict] || 0) + 1;
      console.log(`[${done}/${songs.length}]`, JSON.stringify(counts));
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const counts = {};
for (const r of results) counts[r.verdict] = (counts[r.verdict] || 0) + 1;
const pairs = results.filter(r => r.verdict === 'new-verified-pair').map(r => ({
  songId: r.id, title: r.title, artist: r.artist, mv: null,
  audio: r.audio.id, record: r.record.id, seconds: r.audio.seconds,
  channelId: r.audio.channelId, album: r.audio.album,
}));
mkdirSync(join(root, 'data'), { recursive: true });
writeFileSync(join(root, 'data', 'backup-index.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), counts, songs: results }, null, 1));
writeFileSync(join(root, 'data', 'discovered-backup-pairs.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), pairs }, null, 1));

const byArtist = {};
for (const r of results) {
  byArtist[r.artist] ??= { total: 0, verified: 0 };
  byArtist[r.artist].total++;
  if (r.verdict === 'new-verified-pair') byArtist[r.artist].verified++;
}
const report = [
  '# search-backup 離線索引報告', '',
  `產生時間：${new Date().toISOString()}`, '',
  `- 探測歌曲：${songs.length} 首（search-backup 去重、排除 live/remix 等版本後）`,
  `- 新驗證配對：${pairs.length} 首`, '',
  '## 分類', '',
  ...Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v}`),
  '', '## 各歌手', '',
  '| 歌手 | 探測 | 新驗證 |', '| --- | ---: | ---: |',
  ...Object.entries(byArtist).sort((a, b) => b[1].verified - a[1].verified)
    .map(([a, s]) => `| ${a} | ${s.total} | ${s.verified} |`),
  '',
].join('\n');
writeFileSync(join(root, 'data', 'backup-coverage-report.md'), report);
console.log(report);
