'use strict';

(() => {
  const normalize=text=>String(text||'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
  const fullText=lines=>normalize(lines.map(l=>l.jp).join(''));
  const within=(a,b,tolerance)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance;
  const explicitVideo=/(?:official\s*(?:music\s*)?video|music\s*video|(?:^|[^a-z])mv(?:[^a-z]|$)|ミュージックビデオ)/i;

  function acceptable(sheet,reference,seconds){
    if(!sheet||!validTimeline(sheet.lines,sheet.end)||!sheet.lines.some(l=>/[ぁ-ヿ]/u.test(l.jp)))return false;
    if(reference?.lines?.length&&fullText(sheet.lines)!==fullText(reference.lines))return false;
    return sheet.lines.at(-1).t<seconds&&(!sheet.end||sheet.end<=seconds);
  }
  function verifiedRecord(record,reference,seconds){
    if(record?.instrumental||!record?.syncedLyrics||!within(record.duration,seconds,2.5))return null;
    const sheet=parseLyricSheet(record.syncedLyrics);
    if(sheet.lines.length<3||!acceptable(sheet,reference,seconds))return null;
    if(record.plainLyrics&&normalize(record.plainLyrics)!==fullText(sheet.lines))return null;
    return {...sheet,verified:true,url:'https://lrclib.net/api/get/'+record.id};
  }
  window.lookupSheet=function lookupSheet(result,reference){
    if(!result?.video?.embed)return null;
    const {video,record,cues}=result;
    if((video.studio||video.uploadRecord)&&record){
      const sheet=verifiedRecord(record,reference?.own?reference:null,video.seconds);
      if(sheet)return sheet;
    }
    if (!cues?.length) return null;
    if (!reference?.lines?.length) {
      // These cues are the upload's human-authored Japanese caption track.
      // They can be studied on their own, but may also include spoken dialogue.
      try {
        const rows = cues.filter(cue => normalize(cue.text));
        if (rows.length < 3) return null;
        const sheet = alignCaptions(rows.map(cue => analyze(cue.text)), rows);
        if (acceptable(sheet, null, video.seconds)) {
          return {...sheet, verified: true, captionsOnly: true, url: 'https://www.youtube.com/watch?v=' + video.id};
        }
      } catch { /* Incomplete or overlapping cues cannot drive the player. */ }
      return null;
    }
    try{
      let sheet;
      try{sheet=alignCaptions(reference.lines,cues)}
      catch{
        if(normalize(cues.map(c=>c.text).join(''))!==fullText(reference.lines))return null;
        sheet=alignCaptions(cues.filter(c=>normalize(c.text)).map(c=>analyze(c.text)),cues);
      }
      if(acceptable(sheet,reference,video.seconds))return {...sheet,verified:true,url:'https://www.youtube.com/watch?v='+video.id};
    }catch{}
    return null;
  };
  async function byCaption(id,reference,seconds){
    if(!reference?.lines?.length)return null;
    // Ask for the video's original Japanese human-caption track. Do not use
    // auto-translation or song-title search to borrow another video's captions.
    const url=new URL('https://www.youtube.com/api/timedtext');
    url.search=new URLSearchParams({v:id,lang:'ja',fmt:'json3'});
    let data;
    try{data=await syncJSON(url.href,3000)}catch{}
    let cues;
    if(Array.isArray(data?.events)&&data.events.some(e=>e.segs?.length)){
      cues=data.events.filter(e=>e.segs?.length).map(e=>({
        text:e.segs.map(s=>s.utf8||'').join(''),
        start:e.tStartMs/1000,end:(e.tStartMs+e.dDurationMs)/1000
      }));
    }else{
      const readText=async(params)=>{
        const endpoint=new URL(url);endpoint.search=new URLSearchParams({v:id,...params});
        const resp=await fetch(endpoint,{signal:AbortSignal.timeout(3500)});
        return resp.ok?resp.text():'';
      };
      const tracks=new DOMParser().parseFromString(await readText({type:'list'}),'application/xml');
      const track=[...tracks.querySelectorAll('track')].find(n=>/^ja(?:-|$)/i.test(n.getAttribute('lang_code')||'')&&n.getAttribute('kind')!=='asr');
      if(!track)return null;
      const text=await readText({lang:track.getAttribute('lang_code'),name:track.getAttribute('name')||'',fmt:'vtt'});
      cues=parseCaptionFile(text);
    }
    let sheet;
    try{sheet=alignCaptions(reference.lines,cues)}
    catch{
      if(normalize(cues.map(c=>c.text).join(''))!==fullText(reference.lines))return null;
      const rows=cues.filter(c=>normalize(c.text)).map(c=>analyze(c.text.trim()));
      sheet=alignCaptions(rows,cues);
    }
    return acceptable(sheet,reference,seconds)?{...sheet,verified:true,url:'https://www.youtube.com/watch?v='+id}:null;
  }
  async function byOfficialTitle(song,id,reference,seconds){
    if(!reference?.lines?.length||!song?.artist||!song?.title)return null;
    const watch='https://www.youtube.com/watch?v='+id;
    const info=await syncJSON('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(watch),2500);
    if(!info?.author_name)return null;
    const trusted=await artistChannelMatch(song,info,null);
    if(!trusted&&!explicitVideo.test(info.title))return null;
    const title=normalize(info.title),artist=typeof artistOf==='function'?artistOf(song.artist):null;
    const aliases=[song.artist,...(song.artistAliases||[]),artist?.name,artist?.latin,...(artist?.aliases||[])].map(normalize).filter(Boolean);
    const channel=normalize(info.author_name.replace(/\s*[-–]?\s*(?:official(?:\s+youtube)?(?:\s+channel)?|公式チャンネル)$/i,''));
    if((!trusted&&!aliases.includes(channel))||![song.title,...(song.titleAliases||[])].some(t=>normalize(t)&&title.includes(normalize(t))))return null;
    if(!explicitVideo.test(info.title)&&!/[／/「」]| - | – /.test(info.title))return null;
    const url='https://lrclib.net/api/search?'+new URLSearchParams({track_name:info.title});
    const hits=await syncJSON(url,3600);
    if(!Array.isArray(hits))return null;
    const exact=hits.filter(row=>normalize(row.trackName)===title&&(aliases.includes(normalize(row.artistName))||normalize(row.artistName)===channel))
      .map(row=>verifiedRecord(row,reference,seconds)).filter(Boolean);
    // Multiple conflicting timestamps under the same title remain reading-only.
    if(!exact.length||exact.some(s=>sheetIdentity(s)!==sheetIdentity(exact[0])))return null;
    return exact[0];
  }

  async function studioRecord(song,reference,seconds){
    if(!reference?.lines?.length||!song.album)return null;
    const profile=artistOf(song.artist);
    const artists=[...new Set([song.artist,profile?.latin,...(song.artistAliases||[])].filter(Boolean))];
    const names=[...new Set([song.title,...(song.titleAliases||[])])].slice(0,4);
    const queries=names.map(track_name=>syncJSON('https://lrclib.net/api/search?'+new URLSearchParams({track_name}),4500));
    const results=(await Promise.allSettled(queries)).flatMap(r=>r.status==='fulfilled'&&Array.isArray(r.value)?r.value:[]);
    const matches=results.filter(r=>artists.some(a=>normalize(a)===normalize(r.artistName))&&
      names.some(t=>normalize(t)===normalize(r.trackName))&&normalize(r.albumName)===normalize(song.album)&&
      within(r.duration,seconds,1)&&r.plainLyrics).map(r=>verifiedRecord(r,reference,seconds)).filter(Boolean);
    return matches.length&&matches.every(x=>sheetIdentity(x)===sheetIdentity(matches[0]))?matches[0]:null;
  }
  window.autoVersionSheet=async function autoVersionSheet(song,id,reference,seconds){
    if(!/^[\w-]{11}$/.test(id)||!Number.isFinite(seconds)||seconds<=0)return null;
    const profile=window.OTOHA_CUE_PROFILES?.[id];
    if(profile&&within(profile.seconds,seconds,2)&&reference?.lines?.length===profile.times.length&&
       reference.lines.every((l,i)=>lyricFingerprint(l.jp)===profile.fingerprints[i])){
      const sheet={...reference,lines:reference.lines.map((l,i)=>({...l,t:profile.times[i]})),end:profile.end??null,gaps:profile.gaps||[],verified:true};
      if(acceptable(sheet,reference,seconds))return sheet;
    }
    const pinned=window.MV_LYRIC_PAIRS?.[id],nan=typeof nanProfiles!=='undefined'&&nanProfiles[id];
    if(nan&&within(nan.seconds,seconds,3)){
      try{
        // This specific set also checks all 48 official lyric lines.
        const sheet=await getVersionSheet(id);
        if(acceptable(sheet,null,seconds))return {...sheet,verified:true};
      }catch{}
    }
    if(pinned&&within(pinned.seconds,seconds,2.5)){
      try{
        const record=await syncJSON('https://lrclib.net/api/get/'+pinned.record,3600);
        if(Number(record.id)===Number(pinned.record)&&normalize(record.trackName)===normalize(pinned.title)&&normalize(record.artistName)===normalize(pinned.artist)){
          const sheet=verifiedRecord(record,reference?.own?reference:null,seconds);if(sheet)return sheet;
        }
      }catch{}
    }
    // Studio recording times apply only to an identified audio upload.
    const audio=song?.audioVideo===id||window.OTOHA_AUDIO_BY_SONG?.[song?.id]===id||window.OTOHA_MEDIA_CATALOG?.[song?.video]?.audioVideo===id;
    if(audio&&!reference?.own&&reference?.url?.startsWith('https://lrclib.net/api/get/')){
      try{
        const record=await syncJSON(reference.url,4000);
        const names=[song.title,...(song.titleAliases||[])].map(normalize);
        const artist=artistOf(song.artist);
        const artists=[song.artist,artist?.name,artist?.latin,...(artist?.aliases||[])].map(normalize);
        if(names.includes(normalize(record.trackName))&&artists.includes(normalize(record.artistName))&&within(seconds,record.duration,1)&&record.plainLyrics){
          const sheet=verifiedRecord(record,reference,seconds);if(sheet)return sheet;
        }
      }catch{}
    }
    const paths=[byCaption(id,reference,seconds),byOfficialTitle(song,id,reference,seconds)];
    if(audio&&!reference?.own)paths.push(studioRecord(song,reference,seconds));
    try{return await Promise.any(paths.map(p=>p.then(value=>{if(value)return value;throw Error('No confirmed version')})))}catch{return null}
  };
})();
