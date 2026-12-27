'use strict';

// Wikidata P175 identifies the performer; P1651 identifies a YouTube video.
const resolvedVideos=new Map();
function channelPath(url){
  try{
    const u=new URL(url);
    if(!['youtube.com','www.youtube.com','m.youtube.com'].includes(u.hostname))return '';
    const path=u.pathname.replace(/\/$/,'');
    if(/^\/channel\/UC[\w-]{22}$/.test(path))return path;
    if(/^\/@[^/]+$/.test(path))return decodeURIComponent(path).toLowerCase();
  }catch{}
  return '';
}
async function artistChannelMatch(song,data,reference,additional=[]){
  const channel=channelPath(data?.author_url);if(!channel)return false;
  const profile=artistOf(song.artist);
  const official=(profile?.links||[]).filter(([name])=>/^YouTube/i.test(name)).map(([,url])=>channelPath(url));
  if(profile?.id==='kaze')official.push('/channel/UCxjfYUXFwmjUCGHMeBri5_w');
  if(profile?.id==='kitani')official.push('/channel/UChMOQ1DOaMPHX_KtFhRQszw');
  if(profile?.id==='natori')official.push('/channel/UC5hhaaGgz7LKt_abggs0qWQ','/@siritoriyowai_2');
  if([...official,...additional].includes(channel))return true;
  const anchor=reference||profile?.song?.video;
  if(!anchor)return false;
  const trusted=await metadata(anchor);
  return channel===channelPath(trusted?.author_url);
}
async function addStorefrontAlias(song){
  const id=/^apple-(\d+)$/.exec(song.id)?.[1];
  if(!id)return;
  const rows=await apple('lookup',{id,lang:'en_us'});
  const row=rows.find(r=>String(r.trackId)===id&&(!song.artistId||r.artistId===song.artistId));
  if(row?.trackName&&row.trackName!==song.title&&!song.titleAliases?.includes(row.trackName)){
    song.titleAliases=[...(song.titleAliases||[]),row.trackName];
    catalogChanged();
  }
}
async function lookupOfficialVideo(song){
  if(song.video)return song.video;
  await addStorefrontAlias(song).catch(()=>{});
  const indexed=matchingVideo(song);
  if(indexed&&indexed!==song.audioVideo)return indexed;
  const profile=artistOf(song.artist);
  const performers=new Set([song.artist,profile?.name,profile?.latin,...(profile?.aliases||[])].filter(Boolean).map(norm));
  const titles=new Set([song.title,...(song.titleAliases||[])].map(norm));
  const api=params=>syncJSON('https://www.wikidata.org/w/api.php?'+new URLSearchParams({format:'json',origin:'*',...params}),3500);
  const entities=async(ids,props)=>{
    if(!ids.length)return [];
    const data=await api({action:'wbgetentities',ids:ids.join('|'),props,languages:'ja|en'});
    return Object.values(data.entities||{});
  };
  const names=e=>[...Object.values(e.labels||{}),...Object.values(e.aliases||{}).flat()].map(x=>norm(x.value));
  const values=(e,p)=>(e.claims?.[p]||[]).filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak?.datavalue?.value).filter(Boolean);
  const terms=[...new Set([song.title,...(song.titleAliases||[])].filter(Boolean))].slice(0,4);
  const wikiSearch=Promise.allSettled(terms.slice(0,2).map(async term=>{
    const lang=/[ぁ-ヿ一-龯]/.test(term)?'ja':'en';
    const params=new URLSearchParams({action:'query',list:'search',srnamespace:'0',srlimit:'4',srsearch:term+' '+(lang==='en'?profile?.latin||song.artist:song.artist),format:'json',origin:'*'});
    const result=await syncJSON('https://'+lang+'.wikipedia.org/w/api.php?'+params,3000);
    return (result.query?.search||[]).filter(r=>titles.has(norm(r.title.replace(/\s*[（(].*?[)）]$/,'')))).map(r=>({wiki:lang+'wiki',title:r.title}));
  }));
  const queries=await Promise.allSettled(terms.map(search=>api({action:'wbsearchentities',search,
    language:/[ぁ-ヿ一-龯]/.test(search)?'ja':'en',type:'item',limit:12})));
  const hitIds=[...new Set(queries.flatMap(r=>r.status==='fulfilled'?(r.value.search||[]).map(h=>h.id):[]))];
  const candidates=(await entities(hitIds,'labels|aliases|claims|sitelinks').catch(()=>[]))
    .filter(e=>names(e).some(n=>titles.has(n))&&values(e,'P175').length);
  const artists=await entities([...new Set(candidates.flatMap(e=>values(e,'P175').map(v=>v.id)))],'labels|aliases|claims').catch(()=>[]);
  const ids=new Set(artists.filter(e=>names(e).some(n=>performers.has(n))).map(e=>e.id));
  const matches=candidates.filter(e=>values(e,'P175').some(v=>ids.has(v.id)));
  const lyrics=[...new Set(matches.flatMap(e=>values(e,'P9182')))].filter(v=>/^\d+$/.test(v));
  if(lyrics.length===1)song.lyricUrl='https://www.uta-net.com/song/'+lyrics[0]+'/';
  const japanese=matches.flatMap(e=>(e.claims?.P1651||[]).filter(c=>c.rank!=='deprecated'&&
    (!c.qualifiers?.P407||c.qualifiers.P407.some(q=>q.datavalue?.value?.id==='Q5287'))).map(c=>c.mainsnak?.datavalue?.value));
  // Music articles often link a video even when the Wikidata item lacks P1651.
  const foundPages=(await wikiSearch).flatMap(r=>r.status==='fulfilled'?r.value:[]);
  const pages=matches.flatMap(e=>['jawiki','enwiki'].map(wiki=>({wiki,title:e.sitelinks?.[wiki]?.title}))).filter(p=>p.title).concat(foundPages).slice(0,6);
  const linked=await Promise.allSettled(pages.map(async p=>{
    const url='https://'+(p.wiki==='jawiki'?'ja':'en')+'.wikipedia.org/w/api.php?'+
      new URLSearchParams({action:'query',format:'json',origin:'*',prop:'extlinks',titles:p.title,ellimit:'100'});
    const result=await syncJSON(url,3000);
    return Object.values(result.query?.pages||{}).flatMap(page=>(page.extlinks||[]).map(l=>vidOf(l['*']||l.url||''))).filter(Boolean);
  }));
  const videos=[...new Set([...japanese,...linked.flatMap(x=>x.status==='fulfilled'?x.value:[])])].filter(v=>/^[\w-]{11}$/.test(v));
  const artistChannels=artists.filter(a=>ids.has(a.id)).flatMap(a=>values(a,'P2397').map(v=>'/channel/'+v));
  const candidatesMedia=await Promise.all(videos.slice(0,6).map(async id=>{
    const data=await metadata(id);
    if(!data?.title||!Array.from(titles).some(t=>norm(data.title).includes(t))||/cover by|歌ってみた|弾いてみた|踊ってみた|live version|live at|remix|karaoke|instrumental/i.test(data.title))return null;
    if(!await artistChannelMatch(song,data,null,artistChannels))return null;
    const mv=!/ - Topic$/i.test(data.author_name||'')&&!/official audio|provided to youtube|audio only/i.test(data.title);
    return {id,mv};
  }));
  const candidatesFound=candidatesMedia.filter(Boolean).sort((a,b)=>Number(b.mv)-Number(a.mv));
  if(!candidatesFound.length)return '';
  const chosen=candidatesFound[0];
  if(!chosen.mv&&song.audioVideo!==chosen.id){song.audioVideo=chosen.id;catalogChanged()}
  return chosen.id;
}
function resolveVideo(song){
  if(song.video)return Promise.resolve(song.video);
  const known=matchingVideo(song);
  if(known&&known!==song.audioVideo)return Promise.resolve(known);
  if(!song.title||!song.artist)return Promise.resolve(known||'');
  let entry=resolvedVideos.get(song.id);
  if(!entry||entry.expires<Date.now()){
    entry={expires:Date.now()+90000};
    entry.task=lookupOfficialVideo(song).catch(()=>'').then(id=>{
      if(id&&id!==song.audioVideo&&id!==song.video){song.video=id;catalogChanged()}
      return song.video||song.audioVideo||known||'';
    });
    resolvedVideos.set(song.id,entry);
  }
  return entry.task;
}


async function findPlayableVersions(song,excluded){
  if(!song.artist||!song.title||versionSensitive(song))return [];
  const query=musicSourceURL(song,'video',{region:'TW'});
  for(const id of excluded)query.append('exclude',id);
  const channel=window.MV_LYRIC_PAIRS?.[song.video]?.channelId;
  if(channel)query.append('channel',channel);
  const result=await requestSyncJSON('/api/music-sources?'+query,12000).catch(()=>null);
  return Array.isArray(result?.videos)?result.videos.filter(v=>/^[\w-]{11}$/.test(v.id)&&!excluded.has(v.id)):[];
}
