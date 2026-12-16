#!/usr/bin/env node
// Offline index pipeline (prototype).
//
// Goal: move song<->audio<->lyrics matching out of the playback path.
// For every song already in the site catalog this script records what is
// known today (curated pairs, cue profiles, reading lyrics) and, for songs
// without a verified timed version, batch-runs the same discovery the site
// currently does live (official studio audio via YouTube Music + LRCLIB
// validation, reusing worker/song.mjs), plus a scored near-miss analysis so
// we can see *why* the strict matcher rejects candidates.
//
// Outputs (data/):
//   index.json          one row per catalog song, with status + discoveries
//   coverage-report.md  per-artist coverage table + failure taxonomy
//   .cache/<id>.json    per-song upstream results, so reruns are resumable
//
// Usage:
//   node scripts/build-index.mjs [--limit N] [--concurrency N]
//                                [--refresh] [--report-only]
//
// This is a prototype: catalog construction is borrowed from
// public/services.js by evaluating its head, so the count matches the site
// exactly. The follow-up is extracting that into a shared module.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { findRecording, recordingRecord, inspectVideo } from '../worker/song.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const LIMIT = Number(opt('limit', '0')) || Infinity;
const CONCURRENCY = Math.max(1, Number(opt('concurrency', '3')) || 3);
const REFRESH = args.includes('--refresh');
const REPORT_ONLY = args.includes('--report-only');
const CACHE_VERSION = 4; // bump when probe logic changes
const UA = 'otoha-index-prototype/0.1 (offline catalog indexing; contact: repo owner)';

// ---------------------------------------------------------------- catalog --
function loadCatalog() {
  globalThis.window = globalThis;
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  const dataFiles = ['tracks', 'mv-catalog', 'artists-data', 'more-artists',
    'discovery-songs', 'natori-works', 'channel-index', 'reading-index',
    'version-pairs', 'media-catalog', 'cue-profiles', 'recording-pairs'];
  for (const name of dataFiles) {
    vm.runInThisContext(readFileSync(join(root, 'public', name + '.js'), 'utf8'), { filename: name + '.js' });
  }
  // Catalog construction lives at the top of services.js, before the
  // localStorage-backed state. Evaluate just that head so the song list is
  // identical to what the site builds (237 songs at time of writing).
  const services = readFileSync(join(root, 'public', 'services.js'), 'utf8');
  const head = services.slice(0, services.indexOf('const read='));
  if (!head.includes('const catalog=')) throw new Error('services.js catalog head not found; extraction needs updating');
  vm.runInThisContext(head +
    '\n;globalThis.__otoha = { catalog, videoTracks, artistData, artistOf, norm };',
    { filename: 'services-head.js' });

  const { catalog, videoTracks, artistData, artistOf, norm } = globalThis.__otoha;
  const seen = new Set();
  const songs = [...catalog, ...videoTracks].filter(s => {
    const key = s.video || s.artist + '|' + s.title;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { songs, artistData, artistOf, norm };
}

const normalize = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const versionSensitive = s => /(?:\blive\b|\bremix\b|\bcover(?:ed)?\b|\bacoustic\b|歌ってみた|弾き語り|カバー|ライブ版)/i
  .test([s.title, s.artist].filter(Boolean).join(' '));

function titlesOf(song) {
  return [...new Set([song.title, ...(song.titleAliases || []), ...(song.aliases || [])].filter(Boolean))];
}
function artistsOf(song, artistOf) {
  const profile = artistOf(song.artist);
  return [...new Set([song.artist, profile?.name, profile?.latin,
    ...(song.artistAliases || []), ...(profile?.aliases || [])].filter(Boolean))];
}

// ------------------------------------------------------------- LRCLIB -----
async function lrclibSearch(params) {
  const url = 'https://lrclib.net/api/search?' + new URLSearchParams(params);
  const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('LRCLIB HTTP ' + res.status);
  const rows = await res.json();
  return Array.isArray(rows) ? rows : [];
}

// Two queries are enough for classification; the live path tries up to six.
async function lyricCandidatesLite(titles, artists) {
  const englishTitle = titles.find(t => /^[\x20-\x7e]+$/.test(t) && normalize(t) !== normalize(titles[0]));
  const queries = [{ track_name: titles[0], artist_name: artists[0] }];
  if (englishTitle) queries.push({ track_name: englishTitle });
  else queries.push({ track_name: titles[0] });
  const rows = [];
  for (const q of queries) {
    try { rows.push(...await lrclibSearch(q)); } catch { /* counted below */ }
    await sleep(120);
  }
  return [...new Map(rows.filter(r => Number.isInteger(r?.id)).map(r => [r.id, r])).values()];
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Apple (iTunes Search, JP storefront) is the reliable reference clock:
// it returns recording duration + album without a key, unlike YouTube watch
// pages which answer LOGIN_REQUIRED from datacenter IPs.
async function appleReference(titles, artists) {
  const q = new URLSearchParams({ term: artists[0] + ' ' + titles[0], country: 'jp',
    media: 'music', entity: 'song', limit: '25', lang: 'ja_jp' });
  const res = await fetch('https://itunes.apple.com/search?' + q,
    { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('Apple HTTP ' + res.status);
  const data = await res.json();
  const titleSet = new Set(titles.map(normalize));
  const artistSet = new Set(artists.map(normalize));
  const exact = (data.results || []).filter(r =>
    titleSet.has(normalize(r.trackName)) && artistSet.has(normalize(r.artistName)) && r.trackTimeMillis);
  if (!exact.length) return null;
  return {
    trackId: exact[0].trackId, artistId: exact[0].artistId,
    variants: exact.map(r => ({ album: r.collectionName || '', seconds: Math.round(r.trackTimeMillis / 1000) })),
  };
}

// Score LRCLIB rows against reference clocks (studio audio, Apple recording
// variants, MV). Mirrors worker/song.mjs strictness, but reports near
// misses instead of discarding them.
function classifyLyrics(rows, titles, artists, references) {
  const titleSet = new Set(titles.map(normalize));
  const artistSet = new Set(artists.map(normalize));
  const exact = rows.filter(r => titleSet.has(normalize(r.trackName)) && artistSet.has(normalize(r.artistName)));
  const usable = exact.filter(r => !r.instrumental && /[ぁ-ヿ]/.test(r.plainLyrics || r.syncedLyrics || ''));
  const synced = usable.filter(r => r.syncedLyrics && r.plainLyrics);
  const stripRelease = s => normalize(String(s || '').replace(/\s+[-–—]\s+(?:Single|EP)$/i, ''));
  const scored = synced.map(r => {
    const diffs = references.filter(x => x.seconds).map(x => Math.abs(r.duration - x.seconds));
    const durationDiff = diffs.length ? Math.min(...diffs) : null;
    const albums = references.map(x => x.album).filter(Boolean);
    const albumMatch = albums.length
      ? albums.some(a => stripRelease(a) === stripRelease(r.albumName))
      : null;
    // plain vs synced text consistency (strict matcher requires equality)
    const syncedText = r.syncedLyrics.split(/\r?\n/)
      .map(line => line.replace(/^\[[^\]]*\]\s*/, '')).join('');
    const textConsistent = normalize(syncedText) === normalize(r.plainLyrics);
    let tier = 'synced-far';
    if (durationDiff !== null && durationDiff <= 1.5 && albumMatch && textConsistent) tier = 'strict-pass';
    else if (durationDiff !== null && durationDiff <= 3 && textConsistent) tier = 'probable';
    else if (durationDiff !== null && durationDiff <= 8) tier = 'probable-offset';
    else if (durationDiff === null) tier = 'synced-no-reference';
    return { id: r.id, trackName: r.trackName, artistName: r.artistName, albumName: r.albumName || '',
      duration: r.duration, durationDiff: durationDiff === null ? null : +durationDiff.toFixed(2),
      albumMatch, textConsistent, tier };
  }).sort((a, b) => (a.durationDiff ?? 999) - (b.durationDiff ?? 999));
  return {
    candidates: rows.length, exact: exact.length, usable: usable.length,
    synced: synced.length, readingOnly: usable.length - synced.length,
    best: scored[0] || null, top: scored.slice(0, 3),
  };
}

// ------------------------------------------------------------ per song ----
async function probeSong(song, artistOf) {
  const titles = titlesOf(song);
  const artists = artistsOf(song, artistOf);
  const probe = { mv: null, audio: null, apple: null, strictRecord: null, lyrics: null, errors: [] };

  try { probe.apple = await appleReference(titles, artists); }
  catch (e) { probe.errors.push('apple: ' + e.message); }

  if (song.video) {
    try {
      const info = await inspectVideo(song.video, 'TW');
      probe.mv = { seconds: info.seconds, studio: info.studio, embed: info.embed,
        hasJaCaptions: Boolean(info.caption), channelId: info.channelId, uploadTitle: info.title };
    } catch (e) { probe.errors.push('mv: ' + e.message); }
  }

  if (!versionSensitive(song)) {
    try {
      // Mirror worker/song.mjs songLookup: Japanese query first, then the
      // English-title query (YouTube Music search often only surfaces the
      // studio audio under its English title), plus a Latin-artist query
      // for ASCII titles, which songLookup does not try today.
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
      if (audio) {
        probe.audio = { id: audio.id, title: audio.title, artist: audio.artist,
          album: audio.album || '', seconds: audio.seconds, channelId: audio.channelId };
        try {
          // LRCLIB rate-limits under concurrency; one retry after a pause
          // separates transient failures from genuine no-matches.
          const record = await recordingRecord(audio, titles, artists).catch(async e => {
            await new Promise(r => setTimeout(r, 3000));
            return recordingRecord(audio, titles, artists);
          });
          if (record) probe.strictRecord = { id: record.id, duration: record.duration, albumName: record.albumName || '' };
        } catch (e) { probe.errors.push('record: ' + e.message); }
      }
    } catch (e) { probe.errors.push('audio: ' + e.message); }
  }

  try {
    const rows = await lyricCandidatesLite(titles, artists);
    const references = [
      ...(probe.audio ? [{ seconds: probe.audio.seconds, album: probe.audio.album, kind: 'studio-audio' }] : []),
      ...(probe.apple?.variants || []).map(v => ({ ...v, kind: 'apple' })),
      ...(song.album ? [{ seconds: null, album: song.album, kind: 'catalog' }] : []),
      ...(probe.mv ? [{ seconds: probe.mv.seconds, album: '', kind: 'mv' }] : []),
    ];
    probe.lyrics = classifyLyrics(rows, titles, artists, references);
    probe.lyrics.referenceKinds = [...new Set(references.map(r => r.kind))];
  } catch (e) { probe.errors.push('lyrics: ' + e.message); }

  return probe;
}

function verdict(row) {
  if (row.status.timed) return 'already-timed';
  const p = row.probe;
  if (!p) return 'not-probed';
  if (p.strictRecord && p.audio) return 'new-verified-pair';
  const tier = p.lyrics?.best?.tier;
  if (tier === 'strict-pass') return 'strict-pass-unpaired'; // lyrics fit, audio pairing failed upstream
  if (tier === 'probable') return p.audio ? 'probable-sync-audio' : 'probable-sync-no-audio';
  if (tier === 'probable-offset') return 'probable-sync-offset';
  if (p.mv?.hasJaCaptions) return 'caption-sync-possible';
  if (tier === 'synced-no-reference' || tier === 'synced-far') return 'synced-lyrics-only';
  if (p.lyrics?.readingOnly > 0 || p.lyrics?.usable > 0) return 'reading-lyrics-only';
  if (p.audio) return 'audio-no-lyrics';
  if (p.mv) return 'mv-only';
  return 'nothing-found';
}

// ----------------------------------------------------------------- main ---
async function main() {
  const { songs, artistData, artistOf } = loadCatalog();
  const pairs = globalThis.MV_LYRIC_PAIRS || {};
  const cueProfiles = globalThis.OTOHA_CUE_PROFILES || {};
  const audioBySong = globalThis.OTOHA_AUDIO_BY_SONG || {};
  const mediaCatalog = globalThis.OTOHA_MEDIA_CATALOG || {};
  const readingIds = globalThis.OTOHA_READING_IDS || {};
  const verifiedAudio = s => s.audioVideo || audioBySong[s.id] || mediaCatalog[s.video]?.audioVideo;

  const rows = songs.map(song => {
    const profile = artistOf(song.artist);
    const backup = verifiedAudio(song);
    const timedKind = pairs[song.video] ? 'mv' : pairs[backup] ? 'audio' : cueProfiles[song.video] ? 'cue-profile' : null;
    return {
      id: song.id, title: song.title, artist: profile?.name || song.artist,
      album: song.album || '', video: song.video || null, audioVideo: backup || null,
      status: {
        timed: Boolean(timedKind), timedKind,
        readingLyricId: readingIds[profile?.name || song.artist]?.[song.title] || null,
      },
      probe: null, verdict: null,
    };
  });

  const untimed = rows.filter(r => !r.status.timed);
  console.log(`catalog ${rows.length} songs · timed ${rows.length - untimed.length} · untimed ${untimed.length}`);

  if (REPORT_ONLY) {
    for (const row of untimed) {
      const cacheFile = join(root, 'data', '.cache', row.id.replace(/[^\w-]/g, '_') + '.v' + CACHE_VERSION + '.json');
      if (existsSync(cacheFile)) row.probe = JSON.parse(readFileSync(cacheFile, 'utf8'));
    }
  } else {
    mkdirSync(join(root, 'data', '.cache'), { recursive: true });
    const queue = untimed.slice(0, LIMIT);
    let done = 0;
    const workers = Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const row = queue.shift();
        const cacheFile = join(root, 'data', '.cache', row.id.replace(/[^\w-]/g, '_') + '.v' + CACHE_VERSION + '.json');
        if (!REFRESH && existsSync(cacheFile)) {
          row.probe = JSON.parse(readFileSync(cacheFile, 'utf8'));
        } else {
          const song = songs.find(s => s.id === row.id);
          row.probe = await probeSong(song, artistOf);
          writeFileSync(cacheFile, JSON.stringify(row.probe, null, 1));
          await sleep(200); // stay polite to YouTube / LRCLIB
        }
        row.verdict = verdict(row);
        console.log(`[${++done}/${untimed.slice(0, LIMIT).length}] ${row.artist} - ${row.title} -> ${row.verdict}`);
      }
    });
    await Promise.all(workers);
  }
  for (const row of rows) row.verdict ??= verdict(row);

  mkdirSync(join(root, 'data'), { recursive: true });
  const index = {
    generatedAt: new Date().toISOString(),
    catalogSize: rows.length,
    timedBefore: rows.filter(r => r.status.timed).length,
    songs: rows,
  };
  writeFileSync(join(root, 'data', 'index.json'), JSON.stringify(index, null, 1));
  // Machine-readable merge candidates for public/recording-pairs.js and
  // worker/recording-index.json: only pairs that passed the site's existing
  // strict validation, so merging them changes coverage, not standards.
  const discovered = rows.filter(r => r.verdict === 'new-verified-pair').map(r => ({
    songId: r.id, title: r.title, artist: r.artist, mv: r.video,
    audio: r.probe.audio.id, record: r.probe.strictRecord.id,
    seconds: r.probe.audio.seconds, channelId: r.probe.audio.channelId,
    album: r.probe.audio.album,
  }));
  writeFileSync(join(root, 'data', 'discovered-pairs.json'),
    JSON.stringify({ generatedAt: index.generatedAt, pairs: discovered }, null, 1));
  writeFileSync(join(root, 'data', 'coverage-report.md'), report(index, artistData));
  console.log('wrote data/index.json and data/coverage-report.md');
}

function report(index, artistData) {
  const rows = index.songs;
  const count = fn => rows.filter(fn).length;
  const byVerdict = {};
  for (const r of rows) byVerdict[r.verdict] = (byVerdict[r.verdict] || 0) + 1;

  const lines = [];
  lines.push('# OTOHA 離線索引覆蓋率報告（原型）', '');
  lines.push(`產生時間：${index.generatedAt}`, '');
  lines.push(`- 目錄歌曲：${rows.length} 首`);
  lines.push(`- 已有逐句配對：${index.timedBefore} 首（${Math.round(index.timedBefore / rows.length * 100)}%）`);
  lines.push(`- 本次批次探測未配對歌曲：${count(r => r.probe)} 首`, '');
  lines.push('## 探測結果分類', '');
  lines.push('| 分類 | 首數 | 意義 |', '| --- | ---: | --- |');
  const meaning = {
    'already-timed': '原本就有逐句配對',
    'new-verified-pair': '離線找到官方音源＋通過現行嚴格驗證的歌詞，可直接寫入配對表',
    'strict-pass-unpaired': '歌詞本身符合嚴格條件，但音源配對在上游失敗，值得人工看',
    'probable-sync-audio': '已找到官方音源，且同步歌詞長度差 ≤3 秒，評分制下可標「推定同步」',
    'probable-sync-no-audio': '同步歌詞長度與 Apple 錄音相符（≤3 秒），但還沒找到官方音源影片',
    'probable-sync-offset': '有同步歌詞、長度差 3–8 秒，可能需 offset 微調',
    'caption-sync-possible': 'MV 有日文字幕軌，可走字幕對齊',
    'synced-lyrics-only': '有同步歌詞但與影片長度對不上或無參考長度',
    'reading-lyrics-only': '只有閱讀歌詞（無時間軸）',
    'audio-no-lyrics': '找到官方音源但 LRCLIB 無可用歌詞',
    'mv-only': '只有 MV，音源與歌詞都沒找到',
    'nothing-found': '音源、歌詞、字幕都沒找到',
    'not-probed': '本次未探測（--limit）',
  };
  for (const [k, v] of Object.entries(byVerdict).sort((a, b) => b[1] - a[1])) {
    lines.push(`| ${k} | ${v} | ${meaning[k] || ''} |`);
  }
  const reachable = index.timedBefore + (byVerdict['new-verified-pair'] || 0) +
    (byVerdict['probable-sync-audio'] || 0) + (byVerdict['probable-sync-no-audio'] || 0) + (byVerdict['caption-sync-possible'] || 0);
  lines.push('', `若把 new-verified-pair、probable-sync（含 no-audio 需再補音源或 MV offset 檢查）、caption-sync-possible 都上線，逐句可用率約 ${reachable}/${rows.length}（${Math.round(reachable / rows.length * 100)}%）。`, '');

  lines.push('## 各歌手覆蓋', '');
  lines.push('| 歌手 | 目錄歌曲 | 已配對 | 新驗證 | 推定同步 | 字幕可對齊 | 僅閱讀 | 找不到 |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  const artists = [...new Set(rows.map(r => r.artist))];
  for (const artist of artists) {
    const mine = rows.filter(r => r.artist === artist);
    const n = v => mine.filter(r => r.verdict === v).length;
    lines.push(`| ${artist} | ${mine.length} | ${n('already-timed')} | ${n('new-verified-pair')} | ` +
      `${n('probable-sync-audio') + n('probable-sync-no-audio') + n('probable-sync-offset')} | ${n('caption-sync-possible')} | ` +
      `${n('reading-lyrics-only') + n('synced-lyrics-only')} | ` +
      `${n('mv-only') + n('nothing-found') + n('audio-no-lyrics')} |`);
  }

  const fresh = rows.filter(r => r.verdict === 'new-verified-pair');
  if (fresh.length) {
    lines.push('', '## 新找到的已驗證配對（可寫入配對表）', '');
    for (const r of fresh) {
      lines.push(`- ${r.artist}〈${r.title}〉MV \`${r.video}\` → 音源 \`${r.probe.audio.id}\`，LRCLIB record ${r.probe.strictRecord.id}`);
    }
  }
  const probable = rows.filter(r => ['probable-sync-audio', 'probable-sync-no-audio', 'probable-sync-offset', 'strict-pass-unpaired'].includes(r.verdict));
  if (probable.length) {
    lines.push('', '## 推定同步候選（評分制下可上線，附 offset）', '');
    for (const r of probable) {
      const b = r.probe.lyrics.best;
      lines.push(`- ${r.artist}〈${r.title}〉LRCLIB ${b.id}，長度差 ${b.durationDiff}s，專輯${b.albumMatch ? '相符' : '不符'}，文字${b.textConsistent ? '一致' : '不一致'}`);
    }
  }
  lines.push('', '## 備註', '',
    '- 探測重用 worker/song.mjs 的 findRecording / recordingRecord / inspectVideo，與網站即時路徑同一套嚴格標準。',
    '- LRCLIB 分類只查 2 種查詢（歌名＋歌手、英文歌名），即時路徑最多查 6 種，數字是下限。',
    '- 結果快取在 data/.cache/，重跑只補未完成的；--refresh 強制重查。');
  return lines.join('\n') + '\n';
}

main().catch(e => { console.error(e); process.exit(1); });
