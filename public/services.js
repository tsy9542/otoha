'use strict';
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s・･._,'’()（）【】\-]/g,'');
const artistData=[...(window.ARTISTS_DATA||[]),...(window.MORE_ARTISTS||[])];
const byArtistName=new Map();
for(const a of artistData)for(const n of [a.name,a.latin,...a.aliases]){
  const k=norm(n);
  if(k&&!byArtistName.has(k))byArtistName.set(k,a);
}
function artistOf(name){return byArtistName.get(norm(name))}
const catalog=(()=>{const songs=[...(window.TRACKS||[]),...(window.DISCOVERY_TRACKS||[])];
  for(const a of artistData){if(!songs.some(s=>s.video===a.song.video)&&!(window.MV_CATALOG||[]).some(s=>s.video===a.song.video))songs.push({...a.song,artist:a.name,id:'featured-'+a.id,official:'https://www.youtube.com/watch?v='+a.song.video})}
  for(const item of window.NATORI_WORKS||[]){
    const entry=songs.find(s=>s.artist==='なとり'&&s.title===item.title);
    if(entry)Object.assign(entry,item);
    else songs.push({...item,id:item.id||(item.video?'mv-'+item.video:'work-'+item.lyricUrl.split('/').filter(Boolean).pop()),artist:'なとり',artistAliases:['natori'],official:item.video?'https://www.youtube.com/watch?v='+item.video:'',type:'track'});
  }
  for(const row of window.OTOHA_CHANNEL_INDEX||[]){
    const profile=artistOf(row.artist);
    const names=[row.title,...row.aliases].map(norm);
    const same=songs.find(s=>s.video===row.video||((profile?artistOf(s.artist)===profile:norm(s.artist)===norm(row.artist))&&names.includes(norm(s.title))));
    if(same){
      if(!same.video)same.video=row.video;
      same.titleAliases=[...new Set([...(same.titleAliases||[]),row.title,...row.aliases])].filter(t=>t!==same.title);
    }else{
      const archived=(window.MV_CATALOG||[]).find(t=>t.video===row.video);
      if(archived){archived.titles=[...new Set([...(archived.titles||[]),row.title,...row.aliases])];continue}
      songs.push({id:'mv-'+row.video,title:row.title,artist:row.artist,titleAliases:row.aliases,video:row.video,artistAliases:profile?[profile.name,profile.latin,...profile.aliases]:[],official:'https://www.youtube.com/watch?v='+row.video});
    }
  }
  return songs.map(s=>({...s,type:'track'}));})();
const videoTracks=(window.MV_CATALOG||[]).map(m=>({id:'mv-'+m.video,type:'track',title:m.title,artist:m.artist,album:'',video:m.video,official:m.source,aliases:[...m.artists,...m.titles],artistAliases:m.artists,titleAliases:m.titles}));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('otoha.1.'+key))??fallback}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem('otoha.1.'+key,JSON.stringify(value));return true}catch{return false}};
let custom=read('custom',{}), savedSongs=read('songs',[]), savedWords=read('words',[]), historyIds=read('history',[]), imported=read('imports',{}), options=read('options',{meaning:true,examples:true,levels:['N5','N4','N3','N2','N1']});
let onlineSongs={}, onlineLines={}, sourceMessages={}, translations={};
const levels=['N5','N4','N3','N2','N1'];

// Ignore retired song IDs in persisted browser data.
const retiredIds=new Set(['haru','kissaten','kaigan','radio','ame','tegami']);
const getSong=id=>retiredIds.has(id)?undefined:catalog.find(t=>t.id===id)||videoTracks.find(t=>t.id===id)||indexedIds.get(id)||onlineSongs[id]||custom[id];
// Artist aliases don't change during a query. Normalize each profile once.
function artistKeys(artist){
  const profile=artistOf(artist);
  const extra=artist==='藤井 風'||artist==='藤井風'?['藤井風','藤井风','fujii kaze','kazefujii']:
    artist==='米津玄師'?['米津玄师','kenshi yonezu','yonezu kenshi']:[];
  return [artist,profile?.latin,...(profile?.aliases||[]),...extra].map(norm);
}
let catalogRevision=0;
function catalogChanged(){catalogRevision++}
// A track can have several store IDs. Preserve the best playback source when
// adding album metadata, and resolve older bookmarks to the same song.
const indexedIds=new Map(), byTitle=new Map(), indexedTracks=[];
const songKey=(artist,title)=>(artistOf(artist)?.id||norm(artist))+'|'+norm(title);
function registerTitles(song){
  for(const t of [song.title,...(song.titleAliases||[])]){
    if(!norm(t))continue;
    const key=songKey(song.artist,t);
    if(!byTitle.has(key))byTitle.set(key,song);
  }
}
for(const song of [...catalog,...videoTracks])registerTitles(song);
function hasTiming(song){
  const audio=verifiedAudio(song);
  return !![song.video,audio].some(id=>id&&(window.MV_LYRIC_PAIRS?.[id]||
    window.OTOHA_CUE_PROFILES?.[id]||typeof nanProfiles!=='undefined'&&nanProfiles[id]));
}
function indexTracks(rows){
  // Prefer rows with a vetted recording over other releases of the same song.
  const audioMap=window.OTOHA_AUDIO_BY_SONG||{};
  const score=r=>audioMap[r.id]?2:r.audioVideo?1:0;
  for(const row of [...rows].sort((a,b)=>score(b)-score(a))){
    if(!/^apple-\d+$/.test(row.id)||!row.title||!row.artist||indexedIds.has(row.id))continue;
    const key=songKey(row.artist,row.title);
    const known=byTitle.get(key);
    const song=known||{...row,type:'track'};
    const audio=audioMap[row.id]||row.audioVideo;
    if(audio&&!song.audioVideo&&!audioMap[song.id]&&/^[\w-]{11}$/.test(audio))song.audioVideo=audio;
    if(!song.video&&row.video)song.video=row.video;
    if(!song.album&&row.album)song.album=row.album;
    if(!song.duration&&row.duration)song.duration=row.duration;
    if(row.album&&song.album!==row.album)song.aliases=[...new Set([...(song.aliases||[]),row.album])];
    if(row.titleAliases)song.titleAliases=[...new Set([...(song.titleAliases||[]),...row.titleAliases])];
    if(!known)indexedTracks.push(song);
    indexedIds.set(row.id,song);
    registerTitles(song);
  }
  // Attach extra names only after canonical bookmark IDs have been resolved.
  applyCatalogUpdates(window.OTOHA_SUPPLEMENTS||[],true);
  catalogChanged();
}
function applyCatalogUpdates(updates,bundled=false){
  if(!Array.isArray(updates)||!updates.length)return;
  const changed=new Set(), media=new Set();
  const songs=new Map(allJPTracks().map(t=>[t.id,t]));
  for(const entry of updates.slice(0,songs.size)){
    if(!entry||!songs.has(entry.id))continue;
    const s=songs.get(entry.id),{video,pair}=entry;
    if(bundled){
      if(entry.aliases?.length){
        s.titleAliases=[...new Set([...(s.titleAliases||[]),...entry.aliases])];
        registerTitles(s);
      }
      if(entry.reading?.record&&!s.readingRecord)s.readingRecord=entry.reading;
    }
    if(typeof video!=='string'||!/^[\w-]{11}$/.test(video))continue;
    if(pair){
      if(!Number.isSafeInteger(pair.record)||pair.record<1||
        ![pair.title,pair.artist].every(x=>typeof x==='string'&&x.trim()&&x.length<=180)||
        !Number.isFinite(pair.seconds)||pair.seconds<1||pair.seconds>7200||
        (s.duration&&Math.abs(s.duration-pair.seconds)>3)||
        !/^UC[\w-]{22}$/.test(pair.channelId))continue;
      const {title,artist,record,seconds,channelId}=pair;
      const old=window.MV_LYRIC_PAIRS[video];
      if(!bundled&&verifiedAudio(s)===video&&old?.record===record&&old.seconds===seconds&&
         old.title===title&&old.artist===artist&&old.channelId===channelId)continue;
      window.MV_LYRIC_PAIRS[video]={title,artist,record,seconds,channelId};
      if(!bundled)media.add(video);
    }else if(!bundled||verifiedAudio(s))continue;
    s.audioVideo=video;
    window.OTOHA_AUDIO_BY_SONG[s.id]=video;
    if(!bundled)changed.add(s.id);
  }
  if(changed.size){
    // Multiple catalogue entries may refer to the same verified recording.
    for(const track of songs.values()){
      if(media.has(track.video)||media.has(verifiedAudio(track)))changed.add(track.id);
    }
    catalogChanged();
    window.onCatalogUpdate?.(changed);
  }
}
let catalogLoad, catalogUpdates;
function loadCatalog(){
  if(!catalogLoad){
    // Keep the single update request off the navigation path. Even if the
    // static asset needs a retry we never poll or restart the same request.
    const updates=catalogUpdates??=fetchJSON('/api/repairs',4500).catch(()=>null);
    catalogLoad=fetchJSON('/search-backup.json',4000)
      .catch(()=>fetchJSON('/search-backup.json',3500,{cache:'reload'}))
      .then(rows=>{
        indexTracks(rows);
        updates.then(snapshot=>{
          if(snapshot?.version===1&&snapshot.revision&&snapshot.revision===window.OTOHA_CATALOG_REVISION){
            applyCatalogUpdates(snapshot.updates);
          }
        }).catch(()=>{/* Optional public metadata must not interrupt navigation. */});
        catalogUpdates=null;
      }).catch(()=>{catalogLoad=null});
  }
  return catalogLoad;
}

function localSearch(q){
  const parts=q.trim().split(/\s+/).map(norm).filter(Boolean),joined=norm(q);
  if(!parts.length)return [];
  const exact=artistOf(q),seen=new Set(),names=new Map();
  // Stable tiers avoid repeatedly normalizing each title in a comparator.
  const tiers=Array.from({length:6},()=>[]);
  for(const entries of [catalog,videoTracks,indexedTracks])for(const s of entries){
    if(seen.has(s.id))continue;
    seen.add(s.id);
    let tier=0;
    if(exact){
      if(artistOf(s.artist)!==exact)continue;
    }else{
      const title=norm(s.title);
      if(title!==joined){
        const aliases=s.titleAliases?.map(norm);
        tier=2;
        if(!aliases?.includes(joined)){
          tier=4;
          if(!title.includes(joined)&&!aliases?.some(a=>a.includes(joined))){
            if(!names.has(s.artist))names.set(s.artist,artistKeys(s.artist));
            const fields=[title,...(aliases||[]),...names.get(s.artist)];
            if(s.album)fields.push(norm(s.album));
            if(s.kana)fields.push(norm(s.kana));
            for(const a of s.artistAliases||[])fields.push(norm(a));
            for(const a of s.aliases||[])fields.push(norm(a));
            if(!fields.some(f=>f.includes(joined))&&
               (parts.length<2||!parts.every(part=>fields.some(f=>f.includes(part)))))continue;
          }
        }
      }
    }
    tiers[tier+Number(!hasTiming(s))].push(s);
  }
  return tiers.flat();
}
function vidOf(raw){try{const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw),h=u.hostname.toLowerCase().replace(/^www\./,'');if(!['youtube.com','m.youtube.com','music.youtube.com','youtu.be','youtube-nocookie.com'].includes(h))return null;let id=h==='youtu.be'?u.pathname.split('/')[1]:u.searchParams.get('v')||(/^\/(?:embed|shorts|live)\/([^/]+)/.exec(u.pathname)||[])[1];return /^[a-zA-Z0-9_-]{11}$/.test(id||'')?id:''}catch{return null}}
async function fetchJSON(url,timeout=6500,init={}){const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),timeout);try{const r=await fetch(url,{...init,signal:ctrl.signal});if(!r.ok){
  const error=Error('HTTP '+r.status);
  if(r.status===429){
    const retry=r.headers.get('Retry-After');
    const ms=retry&&/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now();
    error.retryAfter=Number.isFinite(ms)?Math.max(1000,ms):30000;
    if(new URL(url,location.href).hostname==='lrclib.net')lyricRetryAt=Math.max(lyricRetryAt,Date.now()+error.retryAfter);
  }
  throw error;
}return await r.json()}finally{clearTimeout(t)}}
let lyricRetryAt=0;
const syncRequests=new Map();
function syncJSON(url,timeout){
  const entry=syncRequests.get(url);
  if(entry&&entry.expires>Date.now())return entry.task;
  if(syncRequests.size>=96)syncRequests.delete(syncRequests.keys().next().value);
  const item={expires:Date.now()+120000};
  item.task=requestSyncJSON(url,timeout).catch(e=>{
    if(/HTTP 429/.test(e.message))item.expires=Date.now()+(e.retryAfter||30000);
    else syncRequests.delete(url);
    throw e;
  });
  syncRequests.set(url,item);return item.task;
}
async function requestSyncJSON(url,timeout){
  const record=/^https:\/\/lrclib\.net\/api\/get\/(\d+)$/.exec(url);
  for(let attempt=0;attempt<2;attempt++){
    try{return await fetchJSON(attempt&&record?'/api/lyric-record?id='+record[1]:url,timeout)}
    catch(error){
      if(attempt||/HTTP (?:400|401|403|404|429)/.test(error.message)||error instanceof SyntaxError)throw error;
      await new Promise(resolve=>setTimeout(resolve,450));
    }
  }
}
let appleInFlight=new Map();
function apple(path,params){
  const query=new URLSearchParams({operation:path,...params});
  const key=query.toString();
  if(appleInFlight.has(key))return appleInFlight.get(key);
  const req=fetchJSON('/api/apple?'+key,8500).then(data=>data.results||[]);
  appleInFlight.set(key,req);
  req.finally(()=>appleInFlight.delete(key)).catch(()=>{});
  return req;
}
function mapApple(t,changes){const equal=indexedIds.get('apple-'+t.trackId)||byTitle.get(songKey(t.artistName,t.trackName));if(equal){
  if((!equal.album&&t.collectionName)||(!equal.artwork&&t.artworkUrl100&&!equal.video))changes?.add?.(equal.id);
  if(!equal.album)equal.album=t.collectionName||'';if(!equal.artwork)equal.artwork=t.artworkUrl100||'';return equal;}const id='apple-'+t.trackId;return onlineSongs[id]={id,title:t.trackName,artwork:t.artworkUrl100||'',artist:t.artistName,artistId:t.artistId,album:t.collectionName||'',duration:Math.round((t.trackTimeMillis||0)/1000),official:t.trackViewUrl,type:'track'}}
async function searchAppleOnline(q,changes){const profile=artistOf(q);q=profile?.name||q;
const artistTracks=profile?findAppleArtists(q).then(async rows=>{
  const exact=rows.filter(r=>artistOf(r.artistName)?.id===profile.id);
  if(exact.length!==1)return [];
  const id=exact[0].artistId;
  return (await apple('lookup',{id,entity:'song',limit:200})).filter(r=>r.kind==='song'&&r.artistId===id);
}).catch(()=>[]):Promise.resolve([]);
const results=await Promise.allSettled([apple('search',{term:q,media:'music',entity:'song',limit:100}),apple('search',{term:q,media:'music',entity:'album',limit:5})]);const ok=results.filter(r=>r.status==='fulfilled');const artistRows=await artistTracks;if(!ok.length&&!artistRows.length)throw Error('暫時無法連上日本區曲庫');let songs=[...artistRows,...(results[0].value||[])].filter(t=>!profile||artistOf(t.artistName)?.id===profile.id),albums=results[1].value||[];const exact=albums.filter(a=>norm(a.collectionName)===norm(q)||norm(a.collectionName?.replace(/\s[-–]\s(?:EP|Single)$/i,''))===norm(q)).slice(0,2);if(exact.length){const ids=await Promise.allSettled(exact.map(a=>apple('lookup',{id:a.collectionId,entity:'song',limit:200})));const albumTracks=ids.flatMap(v=>v.status==='fulfilled'?v.value.filter(s=>s.trackId):[]);songs=[...albumTracks,...songs]}const seen=new Set();return songs.filter(t=>t.trackId&&t.trackName&&t.artistName).map(t=>mapApple(t,changes)).filter(s=>{const key=norm(s.title)+'|'+norm(s.artist);if(seen.has(key))return false;seen.add(key);return true})}
async function metadata(id){const watch='https://www.youtube.com/watch?v='+id;for(const origin of ['https://www.youtube.com/oembed?format=json&url=','https://noembed.com/embed?url=']){try{const d=await fetchJSON(origin+encodeURIComponent(watch),4300);if(d.title)return d}catch{}}return null}
function videoSong(id,d={}){const raw=d.title||'',clean=raw.replace(/【[^】]*(?:MV|Video|Music|公式)[^】]*】|[（(\[][^(\[）)]*(?:MV|video|official|歌詞|lyrics)[^）)\]]*[）)\]]/ig,'').trim();let artist=(d.author_name||'').replace(/\s*[-–]\s*Topic$|\s*(Official( YouTube)?( Channel)?|公式チャンネル)$/ig,'').trim();let title=clean;const bracket=clean.match(/^(.+?)[「『](.+?)[」』]/);const parts=clean.split(/\s+[–—-]\s+|\s*\/\s*/);if(bracket){artist=bracket[1].trim();title=bracket[2].trim()}else if(parts.length>1){if(artist&&norm(parts[1]).includes(norm(artist))){title=parts[0];artist=parts[1]}else{artist=parts[0];title=parts.slice(1).join(' - ')}}const entry={id:'yt-'+id,title:title||'YouTube 影片',artist:artist||'',album:'',video:id,official:'https://www.youtube.com/watch?v='+id,type:'track'};onlineSongs[entry.id]=entry;return entry}
function remember(s){if(!catalog.some(t=>t.id===s.id)){custom[s.id]=s;write('custom',custom)}historyIds=[s.id,...historyIds.filter(x=>x!==s.id)].slice(0,25);write('history',historyIds)}
const baseLex=[...(window.LEXICON||[]),...[...(window.STUDY_WORDS||[]),...catalog.flatMap(s=>s.vocab||[])].map(w=>({...w,forms:[w.surface,w.base]}))];
const byFirst=new Map();const knownForms=new Set();for(const w of baseLex){for(const form of new Set([w.base,...w.forms||[]])){if(!form||knownForms.has(form))continue;knownForms.add(form);if(!byFirst.has(form[0]))byFirst.set(form[0],[]);byFirst.get(form[0]).push({form,w})}}
for(const group of byFirst.values())group.sort((a,b)=>b.form.length-a.form.length);
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'word'}):null;
function analyze(jp){const seg=segmenter?new Set([...segmenter.segment(jp)].flatMap(s=>[s.index,s.index+s.segment.length])):null,words=[];for(let i=0;i<jp.length;){const hit=(byFirst.get(jp[i])||[]).find(({form})=>jp.startsWith(form,i)&&(!seg||form.length>1&&/[一-龯々]/.test(form)&&seg.has(i)||seg.has(i)&&seg.has(i+form.length)));if(!hit){i++;continue}words.push({...hit.w,surface:hit.form,at:i});i+=hit.form.length}const g=(window.GRAMMAR||[]).find(x=>x.pattern.test(jp));return {jp,words,grammar:g?g.name+'｜'+g.grammar:'',ex:g?.ex||'',exZh:g?.exZh||'',zh:''}}
function parseLines(text){return parseLyricSheet(text).lines}
function shortVersions(arr){return arr.map(s=>norm(s)).filter(Boolean)}
const lyricsInFlight=new Map();
function musicSourceURL(song,mode,params={}){
  const query=new URLSearchParams({mode,...params});
  const a=artistOf(song.artist);
  for(const title of new Set([song.title,...(song.titleAliases||[])].filter(Boolean)))query.append('title',title);
  for(const artist of new Set([song.artist,a?.latin,...(song.artistAliases||[]),...(a?.aliases||[])].filter(Boolean)))query.append('artist',artist);
  return query;
}
// Share successful and in-flight lookups with playlist previews. Empty and
// rejected lookups are never kept as answers, so the next attempt can recover.
const warmLyrics=new Map();
function lyricSourceRecords(song,uta=''){
  const url='/api/music-sources?'+musicSourceURL(song,'lyrics',{uta});
  const hit=warmLyrics.get(url);
  if(hit&&hit.until>Date.now())return hit.request;
  const entry={until:Date.now()+120000};
  if(warmLyrics.size>=32)warmLyrics.delete(warmLyrics.keys().next().value);
  warmLyrics.set(url,entry);
  entry.request=fetchJSON(url,9000).then(result=>{
    if(!result?.records?.length&&warmLyrics.get(url)===entry)warmLyrics.delete(url);
    return result;
  }).catch(error=>{if(warmLyrics.get(url)===entry)warmLyrics.delete(url);throw error});
  return entry.request;
}
function getLyrics(song){
  if(lyricsInFlight.has(song.id))return lyricsInFlight.get(song.id);
  const initialAliases=(song.titleAliases||[]).length;
  const enrich=addStorefrontAlias(song).catch(()=>{});
  const task=findLyrics(song).catch(async error=>{
    await enrich;
    if((song.titleAliases||[]).length>initialAliases)return findLyrics(song);
    throw error;
  }).finally(()=>lyricsInFlight.delete(song.id));
  lyricsInFlight.set(song.id,task);
  return task;
}
function lyricSearchLink(song){
  return 'https://www.uta-net.com/search/?'+new URLSearchParams({Aselect:'2',Keyword:song.title});
}
// A recording clock is only a candidate until the player's version is verified.
function readingSheet(record) {
  const plain = String(record.plainLyrics || '').trim();
  const sheet = parseLyricSheet(record.syncedLyrics || plain);
  if (plain && (!validTimeline(sheet.lines, sheet.end) ||
      lyricFingerprint(plain) !== lyricFingerprint(sheet.lines.map(line => line.jp).join('')))) {
    return parseLyricSheet(plain);
  }
  return sheet;
}
async function findLyrics(s){const name=s.title,artist=s.artist;if(!artist||!name||name==='YouTube 影片')throw Error('請先填寫歌名與歌手，或直接貼上歌詞。');const base='https://lrclib.net/api/';const matches=d=>d&&!d.instrumental&&(d.plainLyrics||d.syncedLyrics)&&/[ぁ-ヾ]/.test(d.plainLyrics||d.syncedLyrics);
const profile = artistOf(artist);
let readingFallback = null;
const readingId = s.readingRecord?.record || window.OTOHA_READING_IDS?.[profile?.name || artist]?.[name];
if (readingId) {
  try {
    const url = base + 'get/' + readingId;
    const record = await syncJSON(url, 6500);
    const titles = [name, s.readingRecord?.trackName, ...(s.titleAliases || [])];
    const artists = [artist, profile?.latin, s.readingRecord?.artistName, ...(profile?.aliases || []), ...(s.artistAliases || [])];
    if (record.id === readingId && titles.some(t => norm(t) === norm(record.trackName)) &&
        artists.some(a => norm(a) === norm(record.artistName)) && matches(record)) {
      const sheet = readingSheet(record);
      if (validTimeline(sheet.lines, sheet.end)) return {...sheet, url};
      if (sheet.lines.length) readingFallback = {...sheet, url};
    }
  } catch { /* A stale index entry falls through to the live catalog. */ }
}
const path=(p,v)=>base+p+'?'+new URLSearchParams(v);
const lookupNames=[...new Set([name,...(s.titleAliases||[])].filter(Boolean))].slice(0,4);
const lookupArtists=[...new Set([artist,profile?.latin,...(s.artistAliases||[])].filter(Boolean))].slice(0,3);
const uta=/^https:\/\/www\.uta-net\.com\/song\/(\d+)\/$/.exec(s.lyricUrl||'')?.[1]||'';
const server = await lyricSourceRecords(s,uta).catch(()=>null);
const names = shortVersions(lookupNames);
const artists = shortVersions([...lookupArtists, profile?.name, ...(profile?.aliases || [])]);
const album = norm(s.album), duration = Number(s.duration) || 0;
const score = d => (album && norm(d.albumName) === album ? 16 : 0) +
  (duration && Math.abs(d.duration - duration) < 3 ? 10 : 0) + (d.plainLyrics ? 8 : 0);
const seenRecords = new Set();
function bestTimed(records) {
  const candidates = (Array.isArray(records) ? records : []).filter(d =>
    matches(d) && names.includes(norm(d.trackName)) && artists.includes(norm(d.artistName)));
  for (const d of candidates.sort((a, b) => score(b) - score(a))) {
    if (seenRecords.has(d.id)) continue;
    seenRecords.add(d.id);
    const sheet = readingSheet(d);
    if (!sheet.lines.length) continue;
    const result = {...sheet, url: base + 'get/' + d.id};
    if (validTimeline(sheet.lines, sheet.end)) return result;
    readingFallback ??= result;
  }
  return null;
}
const serverSheet = bestTimed(server?.records);
if (!s.lyricUrl && server?.urls?.length === 1) s.lyricUrl = server.urls[0];
if (serverSheet) return serverSheet;
for (const title of lookupNames) {
  if (Date.now() < lyricRetryAt) break;
  try {
    const sheet = bestTimed(await syncJSON(path('search', {track_name: title}), 6500));
    if (sheet) return sheet;
  } catch { /* Try the next known title after a transient source failure. */ }
}
if (readingFallback) return readingFallback;
throw Error('未找到相符日文歌詞。可貼上歌詞或帶有時間標記的 LRC。');
}
async function translateLine(sentence){
  const result=await window.otohaTranslateRows([sentence]);
  const row=result.rows[0];
  if(!row?.text)throw Error(row?.kind==='quota'?'線上翻譯額度已用完。若瀏覽器支援，可啟用裝置翻譯。':'翻譯暫時無法取得，可重試或填入自己的譯文。');
  return row.text;
}

async function searchApple(q,local,changes) {
  if(!local){
    await loadCatalog();
    local=localSearch(q);
  }
  try {
    const merged=new Map();
    for(const s of [...local,...await searchAppleOnline(q,changes)]){
      const key=songKey(s.artist,s.title);
      if(!merged.has(key))merged.set(key,s);
    }
    return [...merged.values()];
  } catch (error) {
    if(!local.length)throw error;
    return local;
  }
}
