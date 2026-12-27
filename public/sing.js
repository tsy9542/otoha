'use strict';

let singSession=null, ytLoading;
const localSessions=new Map(), overrides=new Map();
function loadYT(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(ytLoading)return ytLoading;
  ytLoading=new Promise((ok,bad)=>{
    const s=document.createElement('script');
    const timer=setTimeout(fail,6500);
    function fail(){clearTimeout(timer);s.remove();ytLoading=null;bad(Error('播放器連線失敗'))}
    window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);ok(window.YT)};
    s.onerror=fail;s.src='https://www.youtube.com/iframe_api';document.head.append(s);
  });return ytLoading;
}
function matchingVideo(s){
  return s.video||[...catalog,...videoTracks].find(x=>x.video&&
      (norm(x.artist)===norm(s.artist)||(artistOf(x.artist)&&artistOf(x.artist)===artistOf(s.artist)))&&
      [x.title,...(x.titleAliases||[])].some(t=>[s.title,...(s.titleAliases||[])].some(name=>norm(t)===norm(name))))?.video||verifiedAudio(s)||'';
}
const warmSongs=new Map();
const learnedRecordings=Object.fromEntries(Object.entries(read('recording-sources',{})).filter(([,x])=>x?.expires>Date.now()&&/^[\w-]{11}$/.test(x.video)&&Number.isInteger(x.pair?.record)));
for(const x of Object.values(learnedRecordings))window.MV_LYRIC_PAIRS[x.video]??=x.pair;
function rememberRecording(song,recording){
  const {video,record}=recording;
  const pair={record:record.id,title:record.trackName,artist:record.artistName,seconds:video.seconds,channelId:video.channelId};
  learnedRecordings[song.id]={video:video.id,pair,expires:Date.now()+7*86400000};
  window.MV_LYRIC_PAIRS[video.id]??=pair;
  if(typeof catalogChanged==='function')catalogChanged();
  write('recording-sources',Object.fromEntries(Object.entries(learnedRecordings).slice(-100)));
}
function songSourceQuery(song,id,mode){
  const query=new URLSearchParams({mode,id:id||''});
  const artist=artistOf(song.artist);
  for(const name of new Set([song.title,...(song.titleAliases||[])]))if(name)query.append('title',name);
  for(const name of new Set([song.artist,artist?.name,artist?.latin,...(song.artistAliases||[]),...(artist?.aliases||[])]))if(name)query.append('artist',name);
  return '/api/song?'+query;
}
function fetchVideoSources(song,id,refresh=false){
  const url=songSourceQuery(song,id,'video');
  let cached=warmSongs.get(url);
  if(refresh||!cached||cached.expires<Date.now()){
    cached={expires:Date.now()+120000};
    cached.task=fetchJSON(url,10500).catch(()=>null).then(data=>{
      if((data?.video?.id!==id||(!data.record&&!data.cues?.length))&&warmSongs.get(url)===cached)warmSongs.delete(url);
      return data;
    });
    if(warmSongs.size>=50)warmSongs.delete(warmSongs.keys().next().value);
    warmSongs.set(url,cached);
  }
  return cached.task;
}
function prepareSources(song,id,reference=Promise.resolve(null),refresh=false){
  if(!id)return null;
  const inspection=fetchVideoSources(song,id,refresh);
  const profile=window.MV_LYRIC_PAIRS?.[id]||nanProfiles[id]||window.OTOHA_CUE_PROFILES?.[id];
  const load=async()=>{
    const ref=await reference;
    if(profile){
      const sheet=await autoVersionSheet(song,id,ref,profile.seconds);
      if(sheet)return {sheet,seconds:profile.seconds,metadata:{title:song.title},inspected:inspection};
    }
    const data=await inspection;
    if(data?.video?.id!==id)return null;
    const sheet=lookupSheet(data,ref?.captionsOnly?null:ref);
    return {sheet,seconds:data.video.seconds,metadata:{title:data.video.title},video:data.video};
  };
  return {task:load().catch(()=>null)};
}
function verifiedAudio(song){
  return song.audioVideo||window.OTOHA_AUDIO_BY_SONG?.[song.id]||learnedRecordings[song.id]?.video||window.OTOHA_MEDIA_CATALOG?.[song.video]?.audioVideo;
}
function versionSensitive(song){
  if(song.playlistVariant)return true;
  return /(?:\blive\b|\bremix\b|\bcover(?:ed)?\b|\bacoustic\b|\bkaraoke\b|\binstrumental\b|\bmashup\b|\bmedley\b|\bslowed\b|\bsped up\b|翻唱|歌ってみた|弾き語り|カバー|ライブ版)/i.test([song.title,song.artist,song.uploadTitle].filter(Boolean).join(' '));
}
// Only a catalogued second upload with its own timing qualifies as an audio shortcut.
function singChoices(s){
  if(!s.video||!s.id||s.id.startsWith('yt-')||localSessions.has(s.id)||overrides.has(s.id))return false;
  const audio=verifiedAudio(s);
  return !!(audio&&audio!==s.video&&window.MV_LYRIC_PAIRS?.[audio]&&!versionSensitive(s));
}
function stopSing(){if(singSession)singSession.destroy();singSession=null;}
function startSing(id,intent=''){
  const s=getSong(id);
  if(!s){
    if(/^yt-[\w-]{11}$/.test(id)){const generic=videoSong(id.slice(3));startSing(generic.id);const session=singSession;metadata(generic.video).then(d=>{if(d&&session===singSession){videoSong(generic.video,d);startSing(id)}});return;}
    if(/^apple-\d+$/.test(id)){main.innerHTML='<div class="wrap page"><p class="loading">正在查詢歌曲…</p></div>';apple('lookup',{id:id.slice(6)}).then(list=>{
      if(route!=='sing'||routeArg!==id)return;
      const t=list.find(x=>String(x.trackId)===id.slice(6));if(!t)throw Error('missing');const found=mapApple(t);if(found.id===id)startSing(id,intent);else nextHash(songHref(found.id));
    }).catch(()=>{if(route==='sing'&&routeArg===id)singMissing()});return;}
    singMissing();return;
  }
  stopSing();activeSong=s;remember(s);singSession=new SingPage(s,intent);singSession.mount();
}
function singMissing(){main.innerHTML=`<div class="wrap page">${crumb()}${empty('disc','目前找不到這首歌','可從曲庫重新選歌。','#library','學習曲庫')}</div>`;}
class SingPage{
  constructor(s,intent=''){
    this.s=s.video==='8nT2FEUnx3Y'?{...s,...getSong('work-387282'),id:s.id}:s;s=this.s;this.file=localSessions.get(s.id);
    this.base=matchingVideo(s);this.id=overrides.get(s.id)||this.base;this.offset=0;
    this.intent=intent==='audio'||intent==='mv'?intent:'';
    this.triedVideos=new Set();this.unavailableVideos=new Set();this.lines=[];this.current=-1;this.loop=-1;this.lock=0;this.closed=false;this.ready=false;
  }
  el(sel){return this.root.querySelector(sel);}
  mount(){
    const s=this.s;
    main.innerHTML=`<div class="wrap page sing-page is-opening">${crumb('#library','學習曲庫')}
    <div class="sing-heading"><div><div class="eyebrow">${ic('cassette',16)} ${'J-POP'}</div><h1 class="page-title" lang="ja">${esc(s.title)}</h1><p class="desc">${artistByline(s)}</p></div>${saveButton(s)}</div>
    ${modeNav(s,'sing')}<div class="sing-layout"><section class="sing-player-card" aria-label="歌曲播放器"><div id="singMedia"></div><div class="sing-player-body">
    <div class="sing-now"><span class="sing-now-label">${ic('headphones',16)} <span id="nowLabel">準備跟唱</span></span><p id="singNow" lang="ja"></p><p class="romaji" id="nowRoma" lang="ja-Latn"></p><p id="nowZh"></p></div>
    <div class="actions sing-controls"><button class="outline" id="repeat" aria-pressed="false" disabled>${ic('history',16)}單句循環</button><button class="outline" id="prev">上一句</button><button class="outline" id="next">下一句</button></div>
    <div id="mediaMsg" role="status" class="small"></div><div class="sing-sources" id="mediaLinks"></div><input id="mediaFile" type="file" accept="audio/*,video/*" hidden></div> </section>
    <section class="sing-lyrics-card" aria-label="跟唱歌詞"><div class="sing-rail-head"><h2>跟唱歌詞</h2><span id="syncBadge" class="sing-mode"></span></div><div class="sing-tools">${companionOptions()}<label class="ctrl-label"><input type="checkbox" id="follow" checked><span>自動捲動</span></label></div>
    <div id="singHint" class="sing-hint" role="status">正在準備歌詞…</div><div class="sing-list" id="singList" tabindex="0" aria-label="歌詞清單"></div>
    <div class="sing-sources sing-bottom"><button class="text-btn" id="paste" ${s.lines?'hidden':''}>加入歌詞</button><span id="lyricFrom"></span><span id="originalLyrics"></span></div></section></div>
    </div>`;
    this.root=main.querySelector('.sing-page');this.list=this.el('#singList');
    this.root.addEventListener('click',e=>this.click(e));
    this.bindFollow();
    this.el('#mediaFile').onchange=e=>{const f=e.target.files?.[0];if(!f)return;if(f.type&&!/^(audio|video)\//.test(f.type)){this.msg('請選擇音訊或影片檔。');return;}localSessions.set(s.id,f);startSing(s.id);};
    this.onReconnect=()=>{if(!this.closed&&!this.timed){if(this.ready)this.retrySheet();else if(!this.root.classList.contains('is-opening'))startSing(this.s.id,this.intent)}};
    window.addEventListener('online',this.onReconnect);
    this.open();
  }
  msg(t){if(!this.closed)this.el('#mediaMsg').textContent=t;}
  async open(){
    this.audioBackup=verifiedAudio(this.s);
    this.primary=this.id;
    const cached=read('verified-cues',{}),mv=cached[this.primary];
    const savedMV=mv?.expires>Date.now()&&mv.rows?.length&&validTimeline(mv.rows,mv.end);
    const audioFirst=singChoices(this.s)&&(this.intent==='audio'||
      (!this.intent&&!savedMV&&!this.s.preferMV&&!window.MV_LYRIC_PAIRS?.[this.primary]&&
       !window.OTOHA_CUE_PROFILES?.[this.primary]&&!nanProfiles[this.primary]));
    if(audioFirst){
      this.id=this.audioBackup;
      this.autoAudioTried=true;
      this.restoreMVIfUntimed=!this.intent;
    }
    this.refTask=this.reference(cached);
    if(!this.file&&!overrides.has(this.s.id)){
      const excluded=new Set([this.primary,this.audioBackup].filter(Boolean));
      this.alternatives=()=> (!this.id?addStorefrontAlias(this.s).catch(()=>{}):Promise.resolve()).then(()=>findPlayableVersions(this.s,excluded));
    }
    if(!window.MV_LYRIC_PAIRS?.[this.audioBackup]&&!this.file&&!overrides.has(this.s.id)&&!versionSensitive(this.s)&&this.s.artist&&this.s.title){
      const checkId=this.s.id.startsWith('yt-')?this.id:'';
      const alias=addStorefrontAlias(this.s).catch(()=>{});
      this.recordingTask=Promise.race([alias,new Promise(resolve=>setTimeout(resolve,1100))])
        .then(()=>this.closed?null:requestSyncJSON(songSourceQuery(this.s,checkId,'recording'),14000)).catch(()=>null);
    }
    if(!this.id){
      const discovery=resolveVideo(this.s);
      const video=await Promise.race([discovery,new Promise(resolve=>setTimeout(()=>resolve(this.id||''),this.id?1500:6500))]);
      if(this.closed)return;
      this.primary=this.base=this.id=video;
    }
    if(!this.s.video&&(!this.primary||this.primary===this.s.audioVideo)&&!this.file&&!overrides.has(this.s.id)){
      const primary=this.primary;
      resolveVideo(this.s).then(video=>{
        if(this.closed||!video||video===primary||this.s.video!==video)return;
        this.discoveredMV=video;
        if(!this.root.classList.contains('is-opening'))this.offerDiscoveredMV();
      });
    }
    // Probe just the selected upload. Its alternate stays available on demand or on failure.
    this.videos=[...new Set([this.id,this.primary,this.audioBackup])].filter(id=>/^[\w-]{11}$/.test(id||''));
    this.attempt=0;this.timer=setInterval(()=>this.tick(),180);this.advance();
  }
  async advance(){
    const attempt=++this.attempt;
    this.sheetTurn=(this.sheetTurn||0)+1;
    clearTimeout(this.sheetRetry);this.sheetRetryCount=0;this.loadedSeconds=0;this.ready=false;this.timed=false;this.pendingSeek=null;this.lines=[];currentLines=[];this.current=-1;this.list.replaceChildren();this.loop=-1;this.playing=false;this.root.classList.remove('is-loading-sheet');this.root.classList.add('is-opening');
    this.el('#mediaLinks').innerHTML='';this.msg('');
    this.cancelProbe?.();this.yt?.destroy?.();this.yt=null;
    if(this.file&&!this.fileTried){
      this.fileTried=true;
      if(await this.nativeFile()){if(this.closed||attempt!==this.attempt)return;this.ready=true;this.el('#mediaLinks').innerHTML='<button class="text-btn" data-media="original">回到官方版本</button>';await this.finishOpening(attempt);return}
      if(this.closed||attempt!==this.attempt)return;
    }
    if(!this.videos.length)await this.queueAlternatives(attempt);
    if(this.closed||attempt!==this.attempt)return;
    while(this.videos.length){
      this.id=this.videos.shift();
      this.triedVideos.add(this.id);
      if(this.id===this.audioBackup&&this.id!==this.primary&&this.id!==this.s.audioVideo&&this.id!==window.OTOHA_AUDIO_BY_SONG?.[this.s.id]&&this.id!==learnedRecordings[this.s.id]?.video&&this.id!==this.resolvedRecording?.video.id){
        const info=await metadata(this.id);
        if(this.closed||attempt!==this.attempt)return;
        const channel=window.MV_LYRIC_PAIRS?.[this.id]?.channelId;
        if(!await artistChannelMatch(this.s,info,this.primary,channel?['/channel/'+channel]:[]))continue;
        this.confirmedBackup=this.id;
        if(this.closed||attempt!==this.attempt)return;
      }
      this.preflight=this.id===this.primary
        ? (this.primaryCheck??=prepareSources(this.s,this.primary,this.refTask))
        : prepareSources(this.s,this.id,this.refTask);
      this.probeError=0;
      let yes=await this.probeVideo(this.id,attempt);
      if(!yes&&!this.closed&&attempt===this.attempt&&[0,5].includes(this.probeError)&&navigator.onLine!==false){
        this.yt?.destroy?.();this.yt=null;
        await new Promise(resolve=>setTimeout(resolve,450));
        if(this.closed||attempt!==this.attempt)return;
        yes=await this.probeVideo(this.id,attempt);
      }
      if(this.closed||attempt!==this.attempt)return;
      if(yes){
        this.ready=true;
        this.root.classList.add('is-loading-sheet');
        this.el('#singHint').textContent='正在準備這個版本的逐句歌詞…';
        this.el('#mediaLinks').innerHTML=external('https://www.youtube.com/watch?v='+this.id,this.isAudio(this.id)?'在 YouTube 聆聽官方音源':'在 YouTube 觀看 MV');
        await this.finishOpening(attempt);return;
      }
      this.unavailableVideos.add(this.id);
      this.yt?.destroy?.();this.yt=null;
      if(!this.videos.length)await this.queueAlternatives(attempt);
      if(this.closed||attempt!==this.attempt)return;
    }
    this.id=this.primary;this.msg('');
    this.preflight=this.primaryCheck||prepareSources(this.s,this.id,this.refTask);
    const alternate=this.audioBackup||this.confirmedBackup;
    const extra=alternate&&alternate!==this.id&&!this.restrictedVideos?.has(alternate)?external('https://www.youtube.com/watch?v='+alternate,'在 YouTube 聆聽官方音源'):'';
    const audio=this.isAudio(this.id);
    const watch=this.id&&!this.restrictedVideos?.has(this.id)?external('https://www.youtube.com/watch?v='+this.id,audio?'前往 YouTube 聆聽官方音源':'前往 YouTube 觀看 MV'):'';
    this.el('#singMedia').innerHTML=`<div class="sing-audio">${ic('headphones',42)}<h3>${this.id?'這個版本目前無法在站內播放':'暫未找到官方 MV 或音源'}</h3>${watch}</div>`;
    this.el('#mediaLinks').innerHTML=extra+external('https://www.youtube.com/results?'+new URLSearchParams({search_query:[this.s.titleAliases?.find(t=>/^[\x20-\x7e]+$/.test(t))||this.s.title,artistOf(this.s.artist)?.latin||this.s.artist,'official'].join(' ')}),'在 YouTube 尋找 MV 或音源')+'<button class="text-btn" data-media="retry">重新載入</button>';
    await this.finishOpening(attempt);
  }
  async queueAlternatives(attempt){
    if(!this.alternatives)return;
    const lookup=this.alternatives;this.alternatives=null;
    let candidates=await lookup();
    if(this.closed||attempt!==this.attempt)return;
    if(!candidates.length&&this.s.id.startsWith('apple-')&&this.triedVideos.size){
      await addStorefrontAlias(this.s).catch(()=>{});
      if(this.closed||attempt!==this.attempt)return;
      candidates=await findPlayableVersions(this.s,this.triedVideos);
      if(this.closed||attempt!==this.attempt)return;
    }
    this.foundAudio=new Set(candidates.filter(v=>v.audio).map(v=>v.id));
    this.videos=candidates.map(v=>v.id).filter(id=>!this.triedVideos.has(id)).slice(0,3);
  }
  isAudio(id){return id===this.audioBackup||this.foundAudio?.has(id);}
  offerDiscoveredMV(){
    if(!this.discoveredMV||this.id===this.discoveredMV||this.el('[data-media="discovered"]'))return;
    this.el('#mediaLinks').insertAdjacentHTML('beforeend',' <button class="text-btn" data-media="discovered">觀看官方 MV</button>');
  }
  async finishOpening(attempt){
    await this.applySheet();
    if(this.closed||attempt!==this.attempt)return;
    if(!this.file&&!this.timed&&!this.autoAudioTried&&this.recordingTask){
      const recording=await this.recordingTask;
      if(this.closed||attempt!==this.attempt)return;
      if(recording?.record&&lookupSheet(recording,null)){
        rememberRecording(this.s,recording);this.resolvedRecording=recording;this.audioBackup=recording.video.id;
        if(this.audioBackup===this.id){
          this.loadedSeconds=this.duration()||recording.video.seconds;
          const sheet=lookupSheet(recording,await this.refTask);
          if(this.closed||attempt!==this.attempt)return;
          this.preflight={task:Promise.resolve({sheet,metadata:{title:recording.video.title},seconds:recording.video.seconds})};
          await this.applySheet();
          if(this.closed||attempt!==this.attempt)return;
        }else{
        if(!this.primary){this.primary=this.audioBackup;this.s.audioVideo=this.audioBackup}
        if(this.ready&&!this.el('[data-media="audio"]'))this.el('#singHint').insertAdjacentHTML('beforeend',' <button class="text-btn" data-media="audio">切換官方音源跟唱</button>');
        if(!this.videos.includes(this.audioBackup))this.videos.push(this.audioBackup);
        if(!this.ready){this.autoAudioTried=true;await this.advance();return}
        }
      }
    }
    const backup=this.audioBackup;
    const exactRecording=window.MV_LYRIC_PAIRS?.[backup];
    const hasTimedRecording=this.sheet?.url?.startsWith('https://lrclib.net/api/get/')&&validTimeline(this.sheet.lines,this.sheet.end);
    if(this.ready&&!this.timed&&!this.playing&&this.clock()<1.5&&!this.autoAudioTried&&this.intent!=='mv'&&!overrides.has(this.s.id)&&!this.s.preferMV&&this.id===this.primary&&backup&&this.videos.includes(backup)&&(exactRecording||hasTimedRecording||this.resolvedRecording)){
      this.autoAudioTried=true;this.restoreMVIfUntimed=true;
      this.videos=[backup,this.primary];
      await this.advance();return;
    }
    if(this.discoveredMV)this.offerDiscoveredMV();
    if(this.restoreMVIfUntimed&&this.ready&&this.id===this.audioBackup&&!this.timed&&!this.playing&&this.clock()<1.5&&this.videos.includes(this.primary)){
      this.restoreMVIfUntimed=false;await this.advance();return;
    }
    if(this.ready&&this.timed&&this.id===this.primary&&singChoices(this.s)&&this.videos.includes(backup)){
      this.el('#mediaLinks').insertAdjacentHTML('beforeend',' <button class="text-btn" data-media="audio">音源跟唱</button>');
    }
    if(this.ready&&this.id!==this.primary&&this.primary&&!this.unavailableVideos.has(this.primary)&&!this.isAudio(this.primary)){
      this.el('#mediaLinks').insertAdjacentHTML('beforeend',' <button class="text-btn" data-media="mv">觀看官方 MV</button>');
    }
    if(!this.closed&&attempt===this.attempt&&!this.ready){
      await this.showExternalLines(attempt);
    }
    if(!this.closed&&attempt===this.attempt){
      this.root.classList.remove('is-opening','is-loading-sheet');
      if(this.ready&&!this.timed)this.scheduleSheetRetry();
    }
  }
  async showExternalLines(attempt){
    let target=this.id,result=await this.preflight?.task;
    if(this.closed||this.attempt!==attempt)return;
    const profile=window.OTOHA_CUE_PROFILES?.[target];
    if(profile&&result?.metadata?.title&&!result.sheet&&this.lines.length){
      const sheet=await autoVersionSheet(this.s,target,{lines:this.lines},profile.seconds);
      if(this.closed||this.attempt!==attempt)return;
      if(sheet)result={...result,sheet};
    }
    const backup=this.confirmedBackup||verifiedAudio(this.s);
    if(!result?.sheet?.verified&&backup&&backup!==target&&window.MV_LYRIC_PAIRS?.[backup]){
      const other=await prepareSources(this.s,backup,this.refTask)?.task;
      if(other?.sheet?.verified&&other.metadata?.title){result=other;target=backup}
    }
    if(this.closed||this.attempt!==attempt||!result?.sheet?.verified||!result.metadata?.title)return;
    if(result.inspected){
      const inspected=await result.inspected;
      if(this.closed||this.attempt!==attempt)return;
      if(inspected?.video&&Math.abs(inspected.video.seconds-result.seconds)>2.5)return;
      if((!inspected?.video||inspected.video.indexed)&&!await metadata(target))return;
      if(this.closed||this.attempt!==attempt)return;
    }
    const sheet=result.sheet;
    if(!validTimeline(sheet.lines,sheet.end))return;
    this.lines=sheet.lines;currentLines=this.lines;this.el('.sing-tools').hidden=false;
    this.el('#syncBadge').textContent=target===this.audioBackup?'官方音源 · YouTube':'YouTube 外部播放';
    this.el('#singHint').textContent='點選歌詞可在 YouTube 開啟，從該句前的整秒開始聽。';
    this.list.hidden=false;
    this.list.innerHTML=sheet.lines.map((line,i)=>{
      const watch=new URL('https://www.youtube.com/watch');
      watch.search=new URLSearchParams({v:target,t:String(Math.floor(line.t))+'s'});
      return `<div class="external-verse"><a href="${esc(watch.href)}" target="_blank" rel="noopener noreferrer"><time>${cueClock(line.t)}</time> <span lang="ja">${esc(line.jp)}</span></a>${lineExtras(this.s,line,i)}</div>`;
    }).join('');
    resumeAnnotations(this.s,this.lines);
  }
  async nativeFile(){
    const media=document.createElement(this.file.type.startsWith('audio/')?'audio':'video');
    media.controls=true;media.playsInline=true;media.preload='auto';media.className='sing-native';
    this.media=media;this.el('#singMedia').replaceChildren(media);
    media.addEventListener('timeupdate',()=>this.tick());
    const loaded=await new Promise(resolve=>{
      const done=ok=>{clearTimeout(timer);this.cancelProbe=null;resolve(ok)};
      const timer=setTimeout(()=>done(false),7000);this.cancelProbe=()=>done(false);
      media.oncanplay=()=>done(true);media.onerror=()=>done(false);
      this.url=URL.createObjectURL(this.file);media.src=this.url;
    });
    media.oncanplay=null;media.onerror=null;
    if(!loaded){media.pause();media.remove();this.media=null}
    return loaded;
  }
  async probeVideo(id,attempt){
    let YT;try{YT=await loadYT()}catch{return false}
    if(this.closed||attempt!==this.attempt)return false;
    const host=this.el('#singMedia');
    const url=new URL('https://www.youtube.com/embed/'+id);
    url.search=new URLSearchParams({enablejsapi:'1',origin:location.origin,playsinline:'1',hl:'zh-TW',rel:'0',cc_lang_pref:'ja',cc_load_policy:'1'});
    host.innerHTML=`<iframe class="sing-frame" src="${esc(url.href)}" title="${esc(this.s.title)} YouTube" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    const frame=host.querySelector('iframe');
    return new Promise(resolve=>{
      let settled=false,passed=false,timeout,checkedClock=false;
      const current=()=>!this.closed&&this.attempt===attempt&&this.id===id;
      const done=ok=>{if(settled)return;settled=true;passed=ok;clearTimeout(timeout);this.cancelProbe=null;resolve(ok)};
      this.cancelProbe=()=>done(false);timeout=setTimeout(()=>done(false),8500);
      try{
        this.yt=new YT.Player(frame,{events:{
          onReady:e=>{
            if(!current()||settled)return;
            const player=e.target,actual=player.getVideoData?.()?.video_id;
            if(actual&&actual!==id){done(false);return}
            this.yt=player;
            // YouTube can defer duration until a user presses play. Keep the
            // ready iframe and validate its live clock on the first play.
            done(true);this.msg('');
          },
          onAutoplayBlocked:()=>{
            if(!current())return;
            this.pendingSeek=null;
            this.msg('請在 YouTube 播放器按下播放，再選擇歌詞。');
          },
          onStateChange:async e=>{
            if(!current()||(settled&&!passed))return;
            this.playing=e.data===1;
            if(e.data===2&&this.pendingSeek&&performance.now()-this.pendingSeek.at>600){
              // An explicit pause takes priority over an outstanding seek.
              this.pendingSeek=null;this.msg('');
            }
            // An embed can advance to another upload after its original clock was checked.
            if(this.playing&&checkedClock){
              const liveId=e.target.getVideoData?.()?.video_id;
              if(liveId&&liveId!==id){this.timed=false;this.advance();return}
            }
            if(this.playing&&!checkedClock){
              const player=e.target;
              for(let i=0;i<6&&(!player.getVideoData?.()?.video_id||!(player.getDuration?.()>0));i++){
                await new Promise(resolve=>setTimeout(resolve,180));
                if(!current())return;
              }
              const actual=player.getVideoData?.()?.video_id,seconds=player.getDuration?.();
              if(actual&&actual!==id){this.timed=false;if(!settled)done(false);else this.advance();return}
              if(actual===id&&seconds>0){
                checkedClock=true;
                if(!settled)done(true);
                const previous=this.loadedSeconds;this.loadedSeconds=seconds;
                if(this.ready&&(!this.timed||previous&&Math.abs(previous-seconds)>1)){
                  if(previous&&Math.abs(previous-seconds)>1){this.timed=false;this.controls();this.renderRows()}
                  await this.applySheet();
                  if(!current())return;
                }
              }
            }
            if(passed){this.tick();if(e.data===0&&this.loop>=0)this.seek(this.loop)}
          },
          onError:e=>{
            if(!current())return;this.probeError=e.data;
            if([100,101,150].includes(e.data)){this.restrictedVideos??=new Set();this.restrictedVideos.add(id);}
            if(!settled)done(false);
            else if(passed){passed=false;this.unavailableVideos.add(id);this.advance()}
          }
        }});
      }catch{done(false)}
    });
  }


  setVideo(id){if(!/^[\w-]{11}$/.test(id))return;overrides.set(this.s.id,id);localSessions.delete(this.s.id);startSing(this.s.id);}
  attach(){
    dialog('連結這首歌的 MV',`<form id="mvForm"><label for="mv" class="input-label">YouTube 影片網址</label><input class="field" id="mv" required maxlength="350" placeholder="https://youtu.be/…"><p class="hint" id="mvError"></p><button class="primary space">使用這支 MV</button></form>`);
    $('#mvForm').onsubmit=e=>{e.preventDefault();const id=vidOf($('#mv').value.trim());if(!id){$('#mvError').textContent='請貼上單支 YouTube 影片網址。';return;}dlg.close();this.setVideo(id)};
  }
  async reference(cached){
    const s=this.s,own=imported[s.id]?.text;
    if(own&&!preferOnline.has(s.id))return {...parseLyricSheet(own),own:true};
    if(onlineLines[s.id])return onlineLines[s.id];
    const saved=(cached||read('verified-cues',{}))[this.id];
    if(!this.file&&!this.retrying&&saved?.expires>Date.now()&&saved.rows?.length&&validTimeline(saved.rows,saved.end)){
      // Only use this text as a reference. applySheet still checks the actual
      // playback duration and exact video before enabling any seek targets.
      return {...saved,lines:saved.rows.map(row=>({...analyze(row.jp),t:row.t}))};
    }
    const pairs=window.MV_LYRIC_PAIRS||{};
    for(const pinned of new Set([pairs[this.id],pairs[this.base],pairs[this.audioBackup]])){
      if(!pinned)continue;
      try{
        const data=await syncJSON('https://lrclib.net/api/get/'+pinned.record,4000);
        if(data.id===pinned.record&&data.trackName===pinned.title&&data.artistName===pinned.artist){
          const text=data.plainLyrics||data.syncedLyrics;
          if(text&&/[ぁ-ヿ]/.test(text)){const sheet=readingSheet(data);sheet.url='https://lrclib.net/api/get/'+pinned.record;onlineLines[s.id]=sheet;return sheet}
        }
      }catch{}
    }
    const lyrics=getLyrics(s).catch(()=>null);
    let sheet;
    if(this.id&&!this.file&&s.id.startsWith('yt-')){
      // A matching upload may already have timed Japanese lyrics while the
      // name search is still trying localized titles. Share the preflight.
      const video=this.id;
      const inspected=fetchVideoSources(s,video).then(data=>
        data?.video?.id===video?lookupSheet(data,null):null).catch(()=>null);
      sheet=await Promise.race([lyrics.then(value=>value||inspected),inspected.then(value=>value||lyrics)]);
    }else sheet=await lyrics;
    if(sheet&&!sheet.captionsOnly)onlineLines[s.id]=sheet;
    return sheet;
  }
  scheduleSheetRetry(){
    if(this.sheetRetryCount>=2)return;
    this.sheetRetryCount++;
    clearTimeout(this.sheetRetry);
    const delay=Math.max(2500*2**(this.sheetRetryCount-1),lyricRetryAt-Date.now()+120);
    if(delay<=300000)this.sheetRetry=setTimeout(()=>this.retrySheet(),delay);
  }
  async retrySheet(){
    if(this.closed||this.retrying||this.timed||!this.ready)return;
    this.retrying=true;
    try{
      if(!this.lines?.length)this.refTask=this.reference();
      this.preflight=prepareSources(this.s,this.id,this.refTask,true);
      await this.applySheet();
    }finally{
      this.retrying=false;
      if(!this.closed&&this.ready&&!this.timed)this.scheduleSheetRetry();
    }
  }
  async applySheet(){
    const turn=this.sheetTurn=(this.sheetTurn||0)+1;
    const own=imported[this.s.id]?.text;
    const ref=own&&!preferOnline.has(this.s.id)?{...parseLyricSheet(own),own:true}:await this.refTask;if(this.closed||turn!==this.sheetTurn)return;
    let seconds=this.duration();
    if(this.yt&&this.ready&&!seconds){
      const prepared=await this.preflight?.task;
      if(this.closed||turn!==this.sheetTurn)return;
      this.loadedSeconds=prepared?.seconds||0;seconds=this.duration();
    }
    if(seconds>0)this.loadedSeconds=seconds;
    if(this.closed||turn!==this.sheetTurn)return;
    let aligned=null;
    if(this.ready&&this.yt&&seconds>0){
      const saved=read('verified-cues',{})[this.id];
      if(!ref?.own&&saved?.expires>Date.now()&&Math.abs(saved.seconds-seconds)<=1&&saved.rows?.length&&validTimeline(saved.rows,saved.end)&&saved.rows.at(-1).t<seconds&&(!saved.end||saved.end<=seconds)&&
         (!ref?.lines?.length||lyricFingerprint(ref.lines.map(l=>l.jp).join(''))===lyricFingerprint(saved.rows.map(l=>l.jp).join('')))){
        aligned={lines:saved.rows.map(l=>({...analyze(l.jp),t:l.t})),end:saved.end,gaps:saved.gaps,url:saved.url,verified:true};
      }
      const warm=aligned?null:await this.preflight?.task;
      if(this.closed||turn!==this.sheetTurn)return;
      const sameText=!ref?.own||!ref?.lines?.length||lyricFingerprint(ref.lines.map(l=>l.jp).join(''))===lyricFingerprint(warm?.sheet?.lines.map(l=>l.jp).join('')||'');
      if(warm?.sheet&&sameText&&Math.abs(warm.seconds-seconds)<=2.5&&warm.sheet.lines.at(-1).t<seconds&&(!warm.sheet.end||warm.sheet.end<=seconds))aligned=warm.sheet;
      else if(!aligned){
        if(this.resolvedRecording?.video.id===this.id&&Math.abs(this.resolvedRecording.video.seconds-seconds)<=1)aligned=lookupSheet(this.resolvedRecording,ref);
        if(!aligned)aligned=await autoVersionSheet(this.s,this.id,ref,seconds);
      }
    }
    if(this.closed||turn!==this.sheetTurn)return;
    if(ref?.own&&aligned&&ref.lines.map(l=>l.jp).join('')!==aligned.lines.map(l=>l.jp).join(''))aligned=null;
    if(this.retrying&&!aligned&&this.lines.length)return;
    const sheet=aligned||ref||{lines:[],end:null};
    this.sheet=sheet;this.lines=sheet.lines;currentLines=this.lines;this.end=sheet.end;this.current=-1;this.loop=-1;
    this.timed=!!(this.ready&&aligned?.verified&&validTimeline(this.lines,this.end));this.offset=0;
    if(this.timed&&!ref?.own&&!sheet.captionsOnly){
      const cache=read('verified-cues',{}),now=Date.now();
      const kept=Object.entries(cache).filter(([id,x])=>id!==this.id&&x.expires>now).slice(-23);
      kept.push([this.id,{seconds,expires:now+7*86400000,rows:sheet.lines.map(({jp,t})=>({jp,t})),end:sheet.end,gaps:sheet.gaps||[],url:sheet.url}]);
      write('verified-cues',Object.fromEntries(kept));
    }
    this.el('#lyricFrom').innerHTML=sheet.own?'我的歌詞':sheet.url?external(sheet.url,'歌詞來源'):'';
    this.el('#paste').hidden=Boolean(this.lines.length);this.el('#originalLyrics').innerHTML=this.s.lyricUrl?external(this.s.lyricUrl,'完整歌詞 · 原站'):!this.lines.length?external(lyricSearchLink(this.s),'在歌網搜尋完整歌詞'):'';
    this.el('#syncBadge').textContent=this.lines.length?(this.timed?(sheet.captionsOnly?'影片日文字幕':'同步歌詞'):'歌詞對照'):'';
    this.el('#singHint').textContent=this.timed?'':this.lines.length?(this.ready?'播放時可對照下方歌詞。':'可在下方閱讀歌詞。'):'暫時沒有可顯示的歌詞。';
    if(this.ready&&!this.timed&&!this.retrying&&!this.root.classList.contains('is-opening'))this.scheduleSheetRetry();
    if(this.ready&&!this.timed&&this.audioBackup&&this.id!==this.audioBackup&&this.videos.includes(this.audioBackup)){
      this.el('#singHint').insertAdjacentHTML('beforeend',' <button class="text-btn" data-media="audio">試用官方音源跟唱</button>');
    }
    for(const selector of ['.sing-tools','.sing-controls','.sing-now'])this.el(selector).hidden=!this.timed;
    this.el('.sing-tools').hidden=!this.lines.length;this.el('#follow').closest('label').hidden=!this.timed;
    this.el('#repeat').hidden=!this.timed;
    this.list.hidden=!this.lines.length;
    this.renderRows();
    this.updateNow();
    this.controls();this.tick();resumeAnnotations(this.s,this.lines);
  }
  renderRows(){
    currentWords=[];const rows=this.timed?this.lines:this.lines.map(l=>({...l,t:null}));
    this.list.innerHTML=drawLines(this.s,rows,this.timed?'sing':'study');
  }
  playAt(t){
    t=Math.max(0,t);this.lock=performance.now()+440;
    if(this.media){this.media.currentTime=t;this.media.play().catch(()=>this.msg('請按影片上的播放鍵。'));}
    else{this.yt.seekTo(t,true);this.yt.playVideo();}
  }
  clock(){return this.media?.currentTime??this.yt?.getCurrentTime?.()??0;}
  duration(){return this.media?.duration||this.yt?.getDuration?.()||this.loadedSeconds||0;}
  controls(){
    const n=this.lines.length;this.el('#prev').disabled=!n||this.current<=0;this.el('#next').disabled=!n||this.current>=n-1;
    this.el('#repeat').disabled=!(this.ready&&this.timed);this.el('#repeat').setAttribute('aria-pressed',String(this.loop>=0));
  }
  updateNow(){
    if(this.closed)return;
    const l=this.lines[this.current];
    this.el('#nowLabel').textContent=l?(this.timed?'目前這一句':'選取的歌詞'):'準備跟唱';
    this.el('#singNow').textContent=l?.jp||(this.ready&&this.end&&this.clock()>=this.end+this.offset?'尾奏':'播放音樂，開始跟唱。');
    this.el('#nowRoma').textContent=l&&options.romaji?(readingsCache.get(l.jp)||''):'';
    this.el('#nowZh').textContent=l&&options.meaning?(editorialMeaning(this.s,l)||translations[l.jp]||''):'';
  }
  bindFollow(){
    const follow=this.el('#follow');
    const label=follow.nextElementSibling;
    const pause=()=>{
      if(!this.timed||!follow.checked)return;
      follow.checked=false;label.textContent='回到目前這句';
    };
    // Only user gestures stop following. Programmatic scroll and text reflow must not.
    this.list.addEventListener('wheel',pause,{passive:true});
    this.list.addEventListener('touchmove',pause,{passive:true});
    this.list.addEventListener('pointerdown',e=>{if(e.target===this.list&&e.pointerType==='mouse')pause()});
    this.list.addEventListener('keydown',e=>{
      if(['PageUp','PageDown','Home','End','ArrowUp','ArrowDown'].includes(e.key))pause();
    });
    this.list.addEventListener('click',e=>{if(e.target.closest('details,[data-noteline],[data-word]'))pause()});
    follow.onchange=()=>{
      label.textContent=follow.checked?'自動捲動':'回到目前這句';
      if(follow.checked)this.scrollToLine(this.list.children[this.current],true);
    };
  }
  scrollToLine(row,force=false){
    if(!row||!this.el('#follow').checked)return;
    const b=this.list.getBoundingClientRect(),r=row.getBoundingClientRect();
    if(force||r.top<b.top||r.bottom>b.bottom)this.list.scrollTop+=r.top-b.top-Math.min(b.height*.23,Math.max(0,b.height-r.height));
  }
  // Preserve the first visible verse across translation and reading-size changes,
  // including on browsers without automatic scroll anchoring.
  keepVerse(change,node){
    if(!this.list.scrollTop)return change();
    const rows=this.list.children,top=this.list.getBoundingClientRect().top;
    if(node&&node.getBoundingClientRect().top>=top)return change();
    let lo=0,hi=rows.length;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      // Ignore the last few pixels of the previous verse left by scroll-padding.
      if(rows[mid].getBoundingClientRect().bottom<=top+16)lo=mid+1;else hi=mid;
    }
    const row=rows[lo];
    if(!row)return change();
    const before=row.getBoundingClientRect().top-top;
    change();
    const gap=row.getBoundingClientRect().top-this.list.getBoundingClientRect().top-before;
    if(gap)this.list.scrollTop+=gap;
  }
  highlight(i){
    const row=this.list.children[i];
    this.scrollToLine(row);
    this.list.children[this.current]?.removeAttribute('aria-current');
    this.current=i;row?.setAttribute('aria-current','true');
    this.updateNow();this.controls();
  }
  seek(i){
    if(i<0||i>=this.lines.length)return;if(this.loop>=0)this.loop=i;
    if(!this.ready||!this.timed)return;
    this.msg('');
    this.pendingSeek={i,target:this.lines[i].t+this.offset,at:performance.now(),phase:0,video:this.id};
    this.playAt(this.pendingSeek.target);
  }
  seekFallback(pending){
    this.pendingSeek=null;this.loop=-1;this.controls();
    this.msg('播放器未能跳到指定位置。');
    if(!this.media&&pending.video===this.id&&/^[\w-]{11}$/.test(this.id)){
      const url=new URL('https://www.youtube.com/watch');
      url.search=new URLSearchParams({v:this.id,t:Math.max(0,Math.floor(pending.target))+'s'});
      this.el('#mediaMsg').insertAdjacentHTML('beforeend',' '+external(url.href,'在 YouTube 從第 '+(pending.i+1)+' 句播放'));
    }
  }
  tick(){
    if(this.closed||!this.ready||!this.timed||performance.now()<this.lock)return;
    const t=this.clock(),pending=this.pendingSeek;
    if(pending){
      const elapsed=performance.now()-pending.at;
      const next=this.lines[pending.i+1]?.t??this.end??this.duration();
      const inRange=t>=pending.target-0.12&&t<Math.min(next,pending.target+1.8);
      // seekTo may echo the target while the embedded player is still buffering.
      // Wait for the playback clock to advance before accepting the jump.
      if(inRange&&pending.observed==null)pending.observed=t;
      const moving=pending.observed!=null&&t>pending.observed+0.04&&t<=pending.target+elapsed/1000*2+1;
      if(moving||this.media&&inRange){
        this.pendingSeek=null;this.msg('');
      }else if(elapsed<(pending.phase===0?2600:pending.phase===1?3800:8000)){
        if(inRange&&this.current!==pending.i)this.highlight(pending.i);
        return;
      }else if(pending.phase===0){
        pending.phase=1;pending.at=performance.now();pending.observed=null;
        this.playAt(pending.target);return;
      }else if(pending.phase===1&&this.yt?.loadVideoById&&pending.video===this.id&&
               navigator.onLine!==false&&this.yt.getPlayerState?.()!==2){
        pending.phase=2;pending.at=performance.now();pending.observed=null;
        this.msg('正在重新連線到這一句…');
        try{
          this.yt.loadVideoById({videoId:this.id,startSeconds:pending.target});
          return;
        }catch{this.seekFallback(pending);return}
      }else{this.seekFallback(pending);return}
    }
    if(this.loop>=0&&(this.media?!this.media.paused:this.playing)){
      const next=this.lines[this.loop+1];
      const stop=next?next.t+this.offset:this.end?this.end+this.offset:this.duration();
      if(stop>this.lines[this.loop].t+this.offset&&t>=stop-.07){this.seek(this.loop);return;}
    }
    let i=this.end&&t>=this.end+this.offset?-1:cueIndexAt(this.lines,t-this.offset);
    if(i>=0&&this.sheet.gaps?.some(g=>g>this.lines[i].t&&g<=t-this.offset))i=-1;
    if(i!==this.current)this.highlight(i);
  }
  click(e){
    const b=e.target.closest('button');
    if(!b){
      if(e.target.closest('a,details,input,label,select,[role="button"]')||window.getSelection()?.toString())return;
      const row=e.target.closest('.sing-line');if(row)this.seek(Number(row.dataset.i));return;
    }
    if(b.dataset.jump!==undefined){this.seek(+b.dataset.jump);return;}
    switch(b.id||b.dataset.media){
      case 'prev':this.seek(this.current-1);break;case 'next':this.seek(this.current+1);break;
      case 'repeat':if(this.loop<0){this.loop=Math.max(0,this.current);this.seek(this.loop)}else this.loop=-1;this.controls();break;
      case 'discovered':this.setVideo(this.discoveredMV);break;
      case 'audio':case 'mv':{
        this.intent=b.dataset.media;
        this.primaryCheck=null;
        this.restoreMVIfUntimed=false;this.autoAudioTried=true;
        const order=this.intent==='audio'?[this.audioBackup,this.primary]:[this.primary,this.audioBackup];
        this.videos=order.filter(Boolean);
        this.advance();break;
      }
      case 'paste':openImport(this.s);break;case 'file':this.el('#mediaFile').click();break;
      case 'attach':this.attach();break;case 'retry':warmSongs.delete(songSourceQuery(this.s,this.id,'video'));startSing(this.s.id,this.intent);break;case 'original':localSessions.delete(this.s.id);overrides.delete(this.s.id);startSing(this.s.id);break;
    }
  }
  destroy(){window.removeEventListener('online',this.onReconnect);clearTimeout(this.sheetRetry);this.closed=true;this.sheetTurn=(this.sheetTurn||0)+1;this.cancelProbe?.();clearInterval(this.timer);this.media?.pause();if(this.url)URL.revokeObjectURL(this.url);try{this.yt?.destroy?.()}catch{}}
}

