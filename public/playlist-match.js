'use strict';

// The upload, the composition and a timed recording are three different keys.
// A text match can link to a catalogue song. It never assigns cues to a video.
const playlistKey = value => String(value||'').normalize('NFKC').toLowerCase()
  .replace(/[\s\p{P}\p{S}]/gu,'');
const playlistVersion = /\b(?:cover(?:ed)?|live|remix|acoustic|instrumental|karaoke|sped up|slowed|nightcore|mashup|alternate version|re-recording|tour|concert|tv size|short ver|ballad ver|demo|piano version|medley|shorts?|arrange(?:ment)?|piano ver|dance practice|opening movie|first take)\b|歌ってみた|弾き語り|ライブ|カバー|翻唱|現場版|演奏してみた|振付|踊ってみた|歌ってみました|オフボーカル|カラオケ|メドレー|弾いてみた|合唱|伴奏/i;
const playlistLabel = /^(?:(?:official|original|full|hd|4k|not a)\s*)*(?:(?:music|lyric[s]?|audio)\s*video|video|m\.?v\.?|audio|lyrics?|visuali[zs]er|official|公式|歌詞(?:付き)?|ミュージックビデオ)(?:\s*(?:hd|4k|full|ver\.?))?$/i;

function playlistIndex(){
  const videos=new Map(), titles=new Map(), artists=new Map();
  function add(map,name,entry){
    const key=playlistKey(name);
    if(!key)return;
    if(!map.has(key))map.set(key,new Set());
    map.get(key).add(entry);
  }
  for(const song of [...catalog,...videoTracks,...indexedTracks]){
    const profile=artistOf(song.artist), artist=profile?.id||playlistKey(song.artist);
    const audio=verifiedAudio(song);
    for(const id of [song.video,audio])if(id&&!videos.has(id))videos.set(id,song);
    for(const label of [song.artist,profile?.name,profile?.latin,...(profile?.aliases||[]),...(song.artistAliases||[])])
      add(artists,label,artist);
    if(profile?.latin){
      add(artists,profile.name+profile.latin,artist);
      add(artists,profile.latin+profile.name,artist);
    }
    const entry={song,artist};
    const names=[song.title,song.kana,...(song.titleAliases||[]),song.readingRecord?.trackName];
    // Only editorial tracks use 'aliases' for translations. Store rows use it for albums.
    if(song.vocab)names.push(...(song.aliases||[]).filter(a=>!artistOf(a)));
    for(const id of [song.video,audio])names.push(window.MV_LYRIC_PAIRS?.[id]?.title);
    for(const name of names){
      if(!name||playlistKey(name)===playlistKey(song.artist))continue;
      add(titles,name,entry);
      // Strip only a common suffix present on BOTH localized storefront titles.
      const suffix=name.match(/\s*[-–—]\s+([A-Za-z ]+)$/)?.[1];
      if(suffix&&names.some(n=>n&&n!==name&&n.endsWith('- '+suffix)))
        add(titles,name.slice(0,-suffix.length-1).trim(),entry);
    }
  }
  for(const [id,key] of [['8nT2FEUnx3Y','work-387282'],['5A3C-2dwgVQ','work-347809']]){
    const song=getSong(key);
    if(song)videos.set(id,song);
  }
  return {videos,titles,artists};
}

function playlistMetadata(data,index){
  const raw=String(data.title||'').slice(0,500).normalize('NFKC').trim();
  const channel=String(data.author_name||'').slice(0,180).normalize('NFKC').trim()
    .replace(/\s*(?:(?:[-–—]\s*)?Topic|[-–—]?\s*Official(?: YouTube)?(?: Channel)?|公式チャンネル)$/i,'').trim();
  const sensitive=playlistVersion.test(raw+' '+channel);
  const clean=raw.replace(/(?:【([^】]*)】|\[([^\]]*)\]|\(([^)]*)\))/g,(whole,...a)=>
    playlistLabel.test((a[0]||a[1]||a[2]||'').trim())?' ':whole)
    .replace(/\s*[:|]?\s*(?:(?:official|original)\s+)?(?:(?:music|lyrics?)\s*video|\bMV\b|official\s+(?:audio|video)|visualizer)\s*[-–—]?\s*$/i,'').trim();
  const credits=new Set(), candidates=new Map();
  const artistKeys=value=>index.artists.get(playlistKey(value));
  function credit(value){
    const ids=artistKeys(value);
    if(ids?.size===1){credits.add([...ids][0]);return true}
    return false;
  }
  function title(value){
    value=value?.trim();
    if(!value||playlistLabel.test(value))return;
    const key=playlistKey(value);
    if(!key||index.artists.has(key))return;
    const found=index.titles.get(key);
    if(found)for(const entry of found)candidates.set(entry.song.id,entry);
  }
  function parts(value){
    return value.split(/\s*[\/／|｜]\s*|\s+[-–—]\s+/i).map(v=>v.trim()).filter(Boolean);
  }
  const channelParts=parts(channel.replace(/\s*[:：]?\s*(?:music video|official (?:audio|video))$/i,'')).flatMap(part=>part.split(/\s*[×&]\s*/));
  credit(channel);
  channelParts.forEach(credit);
  // Match the whole title before splitting bilingual credits. Separators can
  // also be part of a title (e.g. 逆光 - replica -), or name another track.
  const whole=[clean];
  for(const m of clean.matchAll(/\s*[\/／|｜]\s*|\s+[-–—]\s+/g)){
    const left=clean.slice(0,m.index),right=clean.slice(m.index+m[0].length);
    if(credit(left))whole.push(right);
    if(credit(right))whole.push(left);
  }
  const bits=parts(clean);
  const explicit=bits.map(credit);
  for(const bit of bits)bit.split(/\s*[×&]\s*/).forEach(credit);
  const quote=clean.match(/^(.*?)[「『“"]([^」』”"]+)[」』”"]/);
  const label=clean.match(/^【([^】]+)】\s*(.+)$/);
  if(quote){credit(quote[1].replace(/[-–—/\s]+$/,''));title(quote[2])}
  if(label){credit(label[1]);title(label[2])}
  title(clean);
  for(const bit of bits){
    title(bit);
    const bilingual=bit.match(/^(.+?)\s*\(([^()]+)\)$/);
    if(bilingual){title(bilingual[1]);title(bilingual[2]);credit(bilingual[1]);credit(bilingual[2])}
    // e.g. 米津玄師 - 死神 Kenshi Yonezu - Shinigami
    for(const m of bit.matchAll(/\s+/g)){
      const left=bit.slice(0,m.index),right=bit.slice(m.index+m[0].length);
      if(artistKeys(left)){credit(left);title(right)}
      if(artistKeys(right)){credit(right);title(left)}
    }
    if(sensitive)title(bit.replace(/【.*?】/g,'').replace(/[-–—\s(@]*(?:\bcover(?:ed)?\b|歌ってみた|\bacoustic\b|\blive\b|\bremix\b).*$/i,''));
  }
  const compatible=[...candidates.values()].filter(e=>credits.has(e.artist));
  function unique(entries){
    if(!entries.length||new Set(entries.map(e=>e.artist+'|'+playlistKey(e.song.title))).size!==1)return;
    return entries.find(e=>hasTiming(e.song))?.song||entries[0].song;
  }
  const fullKeys=new Set(whole.map(playlistKey));
  const intact=whole.flatMap(t=>[...(index.titles.get(playlistKey(t))||[])])
    .filter(e=>credits.has(e.artist));
  const exact=intact.filter(e=>fullKeys.has(playlistKey(e.song.title)));
  const match=unique(exact.length?exact:intact.length?intact:compatible);
  const alternate=sensitive?match||unique([...candidates.values()]):null;
  // Keep useful search terms even when the artist is outside the bundled index.
  const secondIsArtist=explicit[1]||bits.length>=4&&playlistKey(bits[1])===playlistKey(bits[3])||channelParts.some(p=>playlistKey(p)===playlistKey(bits[1]));
  let name=quote?.[2]||label?.[2]||(bits.length>1?(secondIsArtist?bits[0]:bits[1]):clean);
  let artist=quote?.[1]?.replace(/[-–—/\s]+$/,'')||label?.[1]||
    (bits.length>1?(secondIsArtist?bits[1]:bits[0]):channelParts[0]);
  if(bits.length>1&&!quote&&!label&&!secondIsArtist&&channelParts.some(p=>playlistKey(bits[1]).startsWith(playlistKey(p))&&playlistKey(p).length>=2)){
    name=bits[0];artist=bits[1];
  }
  if(sensitive){
    artist=channelParts[0]||artist;
    name=quote?.[2]||label?.[2]||(explicit[0]?bits[1]:bits[0])||clean;
    name=name.replace(/【.*?】/g,'').replace(/[-–—\s@]*\bcover(?:ed)?\b.*$/i,'').replace(/歌ってみた.*$/,'');
  }
  return {match:sensitive?null:match,alternate,sensitive,
    title:name?.trim()||raw||'YouTube 影片',artist:artist?.trim()||channel};
}

// Preserve the uploaded video independently from the learning route. Never
// write a playlist upload into catalog, indexedIds, or the recording map.
function resolvePlaylistItem(index,data,prior){
  const video=data.video, originalId='yt-'+video;
  const title=data.title||prior?.uploadTitle||prior?.song?.title||'';
  const channel=data.author_name||prior?.channel||prior?.song?.artist||'';
  const direct=index.videos.get(video);
  // The previous parser sometimes reversed title / performer for bilingual uploads.
  let parsed=playlistMetadata({title,author_name:channel},index);
  if(!direct&&!parsed.match&&!parsed.sensitive&&channel&&(prior&&!prior.uploadTitle||index.artists.has(playlistKey(title)))){
    const reversed=playlistMetadata({title:channel,author_name:title},index);
    if(reversed.match)parsed=reversed;
  }
  const local=direct||parsed.match;
  const corrected=local&&!direct&&!data.title&&prior&&!prior.uploadTitle;
  const original={id:originalId,title:parsed.title,artist:parsed.artist,video,type:'track',
    official:'https://www.youtube.com/watch?v='+video,uploadTitle:title,playlistVariant:parsed.sensitive};
  if(direct)Object.assign(original,{title:direct.title,artist:direct.artist});
  if(local&&!direct){
    original.title=local.title;
    original.artist=local.artist;
    original.titleAliases=local.titleAliases;
    original.artistAliases=local.artistAliases;
    original.readingRecord=local.readingRecord;
    original.album=local.album;
    if(!hasTiming(local))original.audioVideo=verifiedAudio(local);
    if(!hasTiming(local))original.audioVideo=verifiedAudio(local);
    original.lyricUrl=local.lyricUrl;
  }
  const personal=imported[originalId]?.text||Object.keys(imported[originalId]?.notes||{}).length;
  const useCatalog=local&&!personal&&(direct||hasTiming(local));
  const kind=prior?.kind==='music'?'music':playlistItemKind(original,{title,author_name:channel},local||parsed.alternate);
  if(!personal||!custom[originalId])onlineSongs[originalId]=original;
  else onlineSongs[originalId]=custom[originalId];
  return {video,songId:useCatalog?local.id:originalId,song:original,kind,
    uploadTitle:corrected?local.title:title,channel:corrected?local.artist:channel,matchId:local?.id,alternateId:!local?parsed.alternate?.id:undefined};
}

// Older imports stored only a parsed title and artist. Re-evaluate those rows
// locally on open. A refresh failure must never erase previously usable data.
function resolveStoredPlaylist(p,index=playlistIndex()){
  let changed=false;
  p.items=(p.items||[]).map(item=>{
    try{
      if(!indexedTracks.length&&item.songId?.startsWith('apple-')&&!getSong(item.songId))return item;
      const current=resolvePlaylistItem(index,{video:item.video},item);
      if(JSON.stringify(current)!==JSON.stringify(item))changed=true;
      return current;
    }catch{return item}
  });
  return changed;
}
