#!/usr/bin/env node
// Diagnose why strict-pass-unpaired songs (see data/coverage-report.md)
// fail to pair: replay findRecording's YouTube Music search with per-item
// rejection reasons, and recordingRecord's LRCLIB validation step by step.
// Read-only; prints a markdown summary to stdout.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { lyricCandidates } from '../worker/song.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const index = JSON.parse(readFileSync(join(root, 'data', 'index.json'), 'utf8'));
const targets = index.songs.filter(s => s.verdict === 'strict-pass-unpaired');

const normalize = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const knownVersion = /(?:\blive\b|\bremix\b|\bcover(?:ed)?\b|\bacoustic\b|\binstrumental\b|short ver|弾き語り|歌ってみた|カバー|ライブ版|現場版)/i;
const releaseName = album => normalize(String(album || '').replace(/\s+[-–—]\s+(?:Single|EP)$/i, ''));

// Titles/artists as the pipeline passed them. The index does not store
// aliases, so reconstruct the common ones from the catalog files is overkill
// for diagnosis: title + artist + the LRCLIB best row's names cover the
// paths that matter, and any alias-only match would show up as a near miss.
// Rebuild the catalog exactly like scripts/build-index.mjs so titles/artists
// include the same aliases the pipeline passed to findRecording.
function loadCatalogSongs() {
  globalThis.window = globalThis;
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  for (const name of ['tracks','mv-catalog','artists-data','more-artists','discovery-songs',
    'natori-works','channel-index','reading-index','version-pairs','media-catalog',
    'cue-profiles','recording-pairs']) {
    vm.runInThisContext(readFileSync(join(root, 'public', name + '.js'), 'utf8'), { filename: name + '.js' });
  }
  const services = readFileSync(join(root, 'public', 'services.js'), 'utf8');
  vm.runInThisContext(services.slice(0, services.indexOf('const read=')) +
    '\n;globalThis.__otoha = { catalog, videoTracks, artistOf };', { filename: 'services-head.js' });
  const { catalog, videoTracks, artistOf } = globalThis.__otoha;
  const seen = new Set();
  const songs = [...catalog, ...videoTracks].filter(s => {
    const key = s.video || s.artist + '|' + s.title;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { byId: new Map(songs.map(s => [s.id, s])), artistOf };
}
const { byId, artistOf } = loadCatalogSongs();

function namesFor(song) {
  const raw = byId.get(song.id) || song;
  const profile = artistOf(raw.artist);
  const titles = [...new Set([raw.title, ...(raw.titleAliases || []), ...(raw.aliases || [])].filter(Boolean))];
  const artists = [...new Set([raw.artist, profile?.name, profile?.latin,
    ...(raw.artistAliases || []), ...(profile?.aliases || [])].filter(Boolean))];
  return { titles, artists };
}

async function ytmSearch(query) {
  const res = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20241120.01.00', hl: 'en', gl: 'TW' } },
      query, params: 'EgWKAQIIAWoKEAkQChADEAQQBQ%3D%3D',
    }), signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error('YTM HTTP ' + res.status);
  return res.json();
}

// Mirror of worker/song.mjs findRecording's item loop, with reasons.
function inspectItems(data, titles, artists) {
  const titlesSet = new Set(titles.map(normalize));
  const artistsSet = new Set(artists.map(normalize));
  const items = [];
  const tabs = data.contents?.tabbedSearchResultsRenderer?.tabs || [];
  for (const tab of tabs) for (const section of tab.tabRenderer?.content?.sectionListRenderer?.contents || []) {
    for (const item of section.musicShelfRenderer?.contents || []) {
      const row = item.musicResponsiveListItemRenderer, id = row?.playlistItemData?.videoId;
      const cols = row?.flexColumns?.map(c => c.musicResponsiveListItemFlexColumnRenderer.text.runs) || [];
      const title = cols[0]?.[0]?.text, artist = cols[1]?.[0]?.text;
      if (!title) continue;
      const endpoint = row.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint;
      const type = endpoint?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType ||
        endpoint?.watchEndpoint?.watchEndpointMusicSupportedConfigs?.watchEndpointMusicConfig?.musicVideoType;
      const channelId = cols[1]?.[0]?.navigationEndpoint?.browseEndpoint?.browseId;
      const album = cols[1]?.find(r => r.navigationEndpoint?.browseEndpoint?.browseId?.startsWith('MPRE'))?.text;
      const clock = cols[1]?.at(-1)?.text || '';
      const reasons = [];
      if (!/^[\w-]{11}$/.test(id || '')) reasons.push('no-video-id');
      if (!artistsSet.has(normalize(artist))) reasons.push(`artist-mismatch(${artist})`);
      if (knownVersion.test(title)) reasons.push('version-tag');
      if (![title, ...title.split(/\s+[-–]\s+/)].some(t => titlesSet.has(normalize(t))))
        reasons.push(`title-mismatch(${title})`);
      if (type !== 'MUSIC_VIDEO_TYPE_ATV') reasons.push(`not-atv(${type || 'none'})`);
      if (endpoint?.watchEndpoint?.videoId !== id) reasons.push('endpoint-id-mismatch');
      if (!/^UC[\w-]{22}$/.test(channelId || '')) reasons.push(`bad-channel(${channelId || 'none'})`);
      if (!album) reasons.push('no-album');
      if (!/^\d+:[0-5]\d$/.test(clock)) reasons.push(`bad-clock(${clock})`);
      items.push({ id, title, artist, type, album: album || '', clock, reasons });
    }
  }
  return items;
}

// Mirror of worker/song.mjs recordingRecord, step by step.
async function diagnoseRecord(song, titles, artists) {
  const info = song.probe.audio;
  const allowedTitles = new Set([info.title, ...titles].map(normalize));
  const allowedArtists = new Set([info.artist, ...artists].map(normalize));
  const rows = await lyricCandidates([info.title, ...titles], [info.artist, ...artists]);
  const steps = { candidates: rows.length };
  const filtered = rows.filter(r => {
    const fail = [];
    if (!r.syncedLyrics || !r.plainLyrics) fail.push('no-synced-or-plain');
    if (r.instrumental) fail.push('instrumental');
    if (!allowedTitles.has(normalize(r.trackName))) fail.push('title');
    if (!allowedArtists.has(normalize(r.artistName))) fail.push('artist');
    if (releaseName(r.albumName) !== releaseName(info.album)) fail.push(`album(${r.albumName} vs ${info.album})`);
    if (Math.abs(r.duration - info.seconds) > 1.5) fail.push(`duration(${r.duration} vs ${info.seconds})`);
    if (!/[ぁ-ヿ]/.test(r.plainLyrics || '')) fail.push('no-japanese');
    r.__fail = fail;
    return !fail.length;
  });
  steps.afterFilter = filtered.length;
  const near = rows.filter(r => r.__fail.length === 1 && r.syncedLyrics)
    .map(r => `#${r.id} ${r.trackName}/${r.artistName} album=${r.albumName} dur=${r.duration} fail=${r.__fail[0]}`);
  const valid = [];
  for (const r of filtered) {
    let prior = -1; const cues = [], text = [];
    for (const row of r.syncedLyrics.trim().split(/\r?\n/)) {
      if (!row.trim() || /^\[(?:ar|ti|al|by):/i.test(row)) continue;
      const m = row.trim().match(/^\[(\d+):([0-5]\d)(?:[.:](\d{1,3}))?\]\s*(.*)$/);
      if (!m) { prior = Infinity; break; }
      if (!m[4]) continue;
      const t = Number(m[1]) * 60 + Number(m[2]) + Number('0.' + (m[3] || '0'));
      if (t <= prior || t >= info.seconds) { prior = Infinity; break; }
      prior = t; cues.push(t); text.push(m[4]);
    }
    const ok = Number.isFinite(prior) && cues.length >= 3 &&
      normalize(text.join('')) === normalize(r.plainLyrics);
    if (ok) valid.push({ r, cues, text: text.map(normalize) });
    else steps['invalid-' + r.id] = !Number.isFinite(prior) ? 'cue-order-or-bounds'
      : cues.length < 3 ? 'too-few-cues' : 'plain-vs-synced-text';
  }
  steps.valid = valid.length;
  if (valid.length > 1) {
    valid.sort((a, b) => Math.abs(a.r.duration - info.seconds) - Math.abs(b.r.duration - info.seconds));
    const first = valid[0];
    const conflicts = valid.filter(v => v.cues.length !== first.cues.length ||
      v.cues.some((t, i) => v.text[i] !== first.text[i] || Math.abs(t - first.cues[i]) > 0.35));
    steps.conflicting = conflicts.map(v => v.r.id);
  }
  return { steps, near: near.slice(0, 4) };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
for (const song of targets) {
  const { titles, artists } = namesFor(song);
  console.log(`\n## ${song.artist}〈${song.title}〉audio=${song.probe.audio ? song.probe.audio.id : 'none'}`);
  if (song.probe.audio) {
    try {
      const { steps, near } = await diagnoseRecord(song, titles, artists);
      console.log('record steps:', JSON.stringify(steps));
      for (const n of near) console.log('  near-miss:', n);
    } catch (e) { console.log('record diagnose error:', e.message); }
  } else {
    for (const query of [titles[0] + ' ' + artists[0]]) {
      try {
        const items = inspectItems(await ytmSearch(query), titles, artists);
        console.log(`ytm "${query}": ${items.length} items`);
        for (const it of items) {
          console.log(`  ${it.id} [${it.type || '?'}] ${it.title} / ${it.artist} / album=${it.album} ${it.clock}` +
            (it.reasons.length ? ' -> ' + it.reasons.join(', ') : ' -> ACCEPTED?'));
        }
      } catch (e) { console.log('ytm error:', e.message); }
    }
  }
  await sleep(250);
}
