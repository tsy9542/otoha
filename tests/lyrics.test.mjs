import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

function client(files) {
  const c = vm.createContext({Intl, URL, URLSearchParams, TextEncoder, AbortController, setTimeout, clearTimeout, setInterval, clearInterval});
  vm.runInContext('globalThis.window = globalThis', c);
  for (const file of files) vm.runInContext(readFileSync(new URL('../public/' + file, import.meta.url), 'utf8'), c);
  return c;
}
test('reading lookup retains aligned timestamps, rejects inconsistent text, expands repeated timestamps', () => {
  const c = client(['services.js', 'timing.js', 'alignment.js']);
  c.analyze = jp => ({jp});
  const record = {plainLyrics:'はる\nなつ\nはる', syncedLyrics:'[00:01][00:08]はる\n[00:04]なつ'};
  assert.deepEqual(Array.from(c.readingSheet(record).lines, l => l.t), [1,4,8]);
  assert.ok(c.readingSheet({...record, plainLyrics:'違う言葉'}).lines.every(l => l.t === null));
});
test('caption-only fallback binds Japanese cues to observed video duration', () => {
  const c = client(['timing.js','alignment.js','auto-sync.js']);
  c.analyze = jp => ({jp});
  const data = {video:{id:'aaaaaaaaaaa',embed:true,seconds:12},
    cues:['はる','なつ','あき'].map((text,i)=>({text,start:i*3,end:i*3+2}))};
  assert.equal(c.lookupSheet(data,null).captionsOnly,true);
  assert.equal(c.lookupSheet({...data,video:{...data.video,seconds:4}},null),null);
  assert.equal(c.lookupSheet(data,{lines:[{jp:'ふゆ'}]}),null);
});
test('local-only translation makes no remote translation request', async () => {
  const c = client(['auto-translation.js']);
  let requests = 0;
  c.fetch = () => {requests++; throw Error('unexpected request')};
  const result = await c.otohaTranslateRows([{jp:'ことば'}],{localOnly:true});
  assert.equal(result.rows[0].kind,'device');
  assert.equal(requests,0);
});

test('wrong-language timed hits and pinned plain text allow the alternate Japanese title lookup', async () => {
  const c = client(['services.js', 'timing.js', 'alignment.js']);
  c.analyze = jp => ({jp});
  c.musicSourceURL = () => '';
  const record = {id:1, artistName:'Tester', trackName:'夜', plainLyrics:'よる\nあさ'};
  const hits = [];
  c.fetchJSON = async () => ({records:[{...record, id:2, plainLyrics:'yoru', syncedLyrics:'[00:01]yoru'}]});
  c.syncJSON = async url => {
    hits.push(url);
    if (url.endsWith('/get/1')) return record;
    if (new URL(url).searchParams.get('track_name') === 'Night') {
      return [{...record, id:3, trackName:'Night', syncedLyrics:'[00:01]よる\n[00:04]あさ'}];
    }
    return [];
  };
  const sheet = await c.findLyrics({artist:'Tester',title:'夜',titleAliases:['Night'],readingRecord:{record:1}});
  assert.equal(hits.length,3);
  assert.equal(sheet.lines[1].t,4);
});

import { chooseRecord } from '../worker/song.mjs';
test('recording consensus: localized album name and conflicting transcriptions', () => {
  const info = {album:'Theater', seconds:185};
  const cand = (id, albumName, duration, offset) => ({
    r:{id, albumName, duration},
    cues:[10+offset, 20+offset, 30+offset],
    text:['a','b','c'],
  });
  // Single candidate whose album name is the Japanese original: accepted.
  assert.equal(chooseRecord([cand(1,'劇場',184,0)], info).id, 1);
  // Majority cluster wins over a conflicting transcription.
  assert.equal(chooseRecord([
    cand(2,'劇場',184,1), cand(3,'エウレカ',184,0), cand(4,'劇場',185,0.1),
  ], info).id, 4);
  // Equal clusters: the one containing an album-name match wins.
  assert.equal(chooseRecord([
    cand(5,'Other',184,0), cand(6,'Other',184,0.1),
    cand(7,'Theater',184,1), cand(8,'Other',184,1.1),
  ], info).id, 7);
  // Equal clusters with no album evidence either way: still rejected.
  assert.equal(chooseRecord([
    cand(9,'Other',184,0), cand(10,'Other',184,0.1),
    cand(11,'Other',184,1), cand(12,'Other',184,1.1),
  ], info), null);
});

import { recordingRecord, clockEvidence } from '../worker/song.mjs';
import { validRecord } from '../worker/repair.mjs';
test('browser, recording discovery and scheduled checks expand repeated tags and offsets identically',async()=>{
  const c=client(['timing.js','alignment.js','auto-sync.js']);
  c.analyze=jp=>({jp});
  const info={title:'練習',artist:'歌手',album:'練習帳',seconds:34,studio:true,embed:true};
  const pair={...info,record:17};
  const r={id:17,duration:34,artistName:info.artist,trackName:info.title,
    plainLyrics:'いち\nに\nいち',syncedLyrics:'[00:02][00:12]いち\n[00:07]に\n[00:09]\n[00:20]'};
  const discover=record=>recordingRecord(info,[info.title],[info.artist],[record]);
  for(const offset of [120,-250,0]){
    const record={...r,syncedLyrics:'[offset:'+offset+']\n'+r.syncedLyrics};
    const expected=[2,7,12].map(t=>t-offset/1000);
    const sheet=c.lookupSheet({record,video:info},null);
    assert.deepEqual(Array.from(sheet.lines,l=>l.t),expected);
    assert.deepEqual(Array.from(sheet.gaps),[9-offset/1000]);
    assert.equal(sheet.end,20-offset/1000);
    assert.deepEqual(clockEvidence(record,info.seconds,true).cues,expected);
    assert.equal((await discover(record)).id,17);
    assert.ok(validRecord(record,pair));
  }
  for(const change of [
    {syncedLyrics:'[offset:2500]\n'+r.syncedLyrics},
    {syncedLyrics:'[offset:10]\n[offset:20]\n'+r.syncedLyrics},
    {syncedLyrics:r.syncedLyrics.replace('[00:20]','[00:36]')},
    {syncedLyrics:r.syncedLyrics.replace('[00:12]','[00:07]')},
    {syncedLyrics:r.syncedLyrics.replace('[00:07]','[00:01]')},
    {plainLyrics:'いち\nに'}
  ]){
    const record={...r,...change};
    assert.equal(c.lookupSheet({record,video:info},null),null);
    assert.equal(await discover(record),null);
    assert.equal(validRecord(record,pair),false);
  }
  const drift={...r,duration:36};
  assert.ok(c.lookupSheet({record:drift,video:info},null));
  assert.ok(validRecord(drift,pair));
  assert.equal(await discover(drift),null);
});
