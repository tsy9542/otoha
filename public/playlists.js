'use strict';

let userPlaylists=read('playlists',[]), playlistSyncing=new Set();
const playlistById=id=>userPlaylists.find(p=>p.id===id);
const playlistUrl=id=>'https://www.youtube.com/playlist?list='+encodeURIComponent(id);

function parsePlaylistId(raw){
  try{
    const u=new URL(/^https?:\/\//i.test(raw)?raw:'https://'+raw);
    const host=u.hostname.toLowerCase().replace(/^www\./,'');
    if(!['youtube.com','m.youtube.com','music.youtube.com','youtu.be'].includes(host))return '';
    const id=u.searchParams.get('list')||(/^\/playlist\/([^/]+)/.exec(u.pathname)||[])[1]||'';
    return /^[A-Za-z0-9_-]{10,100}$/.test(id)&&!/^RD(?:MM|AMVM|CLAK|GMEM)?/i.test(id)?id:'';
  }catch{return ''}
}

function playlistSong(item){return getSong(item.songId)||getSong(item.song?.id)||item.song}
function hydratePlaylistSongs(){for(const p of userPlaylists)for(const item of p.items||[])if(item.song?.id==='yt-'+item.video&&!getSong(item.song.id))onlineSongs[item.song.id]=item.song}
hydratePlaylistSongs();

function playlistItemKind(song,data,known){
  const text=(data?.title||song.title||'')+' '+(data?.author_name||song.artist||'');
  if(/\b(interview|behind(?: the scenes)?|making(?: of)?|trailer|teaser|reaction|podcast|vlog|shorts?|digest|documentary)\b|インタビュー|メイキング|予告|ティザー|対談|密着|舞台裏/i.test(text))return 'blocked';
  if(known||/\bcover(?:ed)?\b|歌ってみた|翻唱/i.test(text)||/\b(?:official\s*(?:music\s*)?video|official\s*audio|lyric\s*video|visualizer)\b|\bMV\b|ミュージックビデオ|歌詞|[-–]\s*Topic$/i.test(text))return 'music';
  if(/[ぁ-ヿ一-龯]/.test(text)&&/[-–—／/「『]/.test(text))return 'music';
  return 'review';
}

function readPlayerPlaylist(YT, id, index, status) {
  return new Promise((resolve, reject) => {
    const container = document.createElement('div');
    const mount = document.createElement('div');
    container.append(mount);
    status.after(container);
    let player, poll, deadline, settled = false;

    function finish(ids, message) {
      if (settled) return;
      settled = true;
      clearInterval(poll);
      clearTimeout(deadline);
      try { player?.destroy(); } catch {}
      container.remove();
      if (ids) resolve(ids);
      else reject(new Error(message));
    }
    function read(target) {
      if (settled) return;
      const list = target?.getPlaylist?.();
      const valid = Array.isArray(list) ? list.filter(value => typeof value === 'string' && /^[\w-]{11}$/.test(value)) : [];
      if (valid.length) finish(valid);
    }
    function expire(message) {
      clearTimeout(deadline);
      deadline = setTimeout(() => finish(null, message), 16000);
    }
    expire('YouTube 播放器連線逾時。請確認瀏覽器允許載入 YouTube，再按一次匯入或同步。');
    try {
      player = new YT.Player(mount, {
        width: '100%', height: '240',
        playerVars: { playsinline: 1, origin: location.origin },
        events: {
          onReady(event) {
            if (settled) return;
            read(event.target);
            if (settled) return;
            expire('YouTube 播放器尚未回傳曲目。請用未登入 YouTube 的視窗開啟歌單分享連結，確認能看到曲目後再重試。');
            event.target.cuePlaylist({ listType: 'playlist', list: id, index });
            poll = setInterval(() => read(event.target), 350);
          },
          onStateChange(event) { read(event.target); },
          onError(event) {
            read(event.target);
            if (settled) return;
            const message = [101, 150].includes(event.data)
              ? 'YouTube 限制這部影片嵌入播放，播放器未提供歌單曲目。'
              : event.data === 153 ? 'YouTube 無法辨識此頁面的播放器來源。請在獨立分頁開啟音葉後重試。'
              : 'YouTube 播放器未能載入這份歌單。請用未登入 YouTube 的視窗確認分享連結能顯示曲目。';
            clearTimeout(deadline);
            deadline = setTimeout(() => { read(event.target); if (!settled) finish(null, message); }, 2000);
          }
        }
      });
    } catch { finish(null, 'YouTube 播放器初始化失敗，請重新整理後再試。'); }
  });
}

async function ytPlaylistIds(id) {
  const status = document.querySelector('#playlistImportStatus') || document.querySelector('#playlistSyncStatus');
  for (const index of [0, 1, 3, 8]) {
    try {
      const YT = await loadYT();
      return await readPlayerPlaylist(YT, id, index, status);
    } catch (error) {
      if (index === 8 || !status?.isConnected || /連線逾時|初始化失敗|播放器連線失敗/.test(error.message) && index >= 1) throw error;
      status.textContent = '正在重新連線並讀取歌單…';
    }
  }
}

async function mapLimit(items,limit,worker){
  const out=new Array(items.length);let next=0;
  async function run(){while(next<items.length){const i=next++;out[i]=await worker(items[i],i)}}
  await Promise.all(Array.from({length:Math.min(limit,items.length)},run));return out;
}

async function playlistDetails(id,previous=[],onPage){
  // An empty or failed page shouldn't pay for an index. Refresh it if a
  // background catalog patch arrived while waiting for YouTube.
  let index,revision;
  function currentIndex(){
    if(!index||revision!==playlistRevision()){
      index=playlistIndex();
      revision=playlistRevision();
    }
    return index;
  }
  const old=new Map(previous.map(i=>[i.video,i]));
  const rows=[];
  let state={id},name='',skipped=0;
  const seenTokens=new Set();
  const status = document.querySelector('#playlistImportStatus') || document.querySelector('#playlistSyncStatus');
  do {
    let page;
    for(let attempt=0;attempt<2;attempt++){
      try {
        page=await fetchJSON('/api/playlist',13000,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(state)});
        if(!Array.isArray(page.tracks))throw Error('page');
        break;
      } catch(error) {
        page=null;
        if(error.retryAfter||/HTTP (400|403|404|413)/.test(error.message))break;
        if(!attempt)await new Promise(resolve=>setTimeout(resolve,500));
      }
    }
    if(!page)break;
    name ||= page.name || '';
    skipped+=page.skipped||0;
    for(const data of page.tracks){
      const prior=old.get(data.video);
      try {
        rows.push(resolvePlaylistItem(currentIndex(),data,prior));
      } catch {
        const song=videoSong(data.video);
        rows.push(prior || {video:data.video,songId:song.id,song,kind:'review'});
      }
    }
    if(rows.length)onPage?.(rows,name);
    if(status?.isConnected)status.textContent='已讀取 '+rows.length+' 部影片'+(page.cursor?'，正在讀取下一頁…':'');
    if(!page.cursor&&rows.length)return {items:rows,name,skipped,partial:!!skipped};
    if(!page.cursor || seenTokens.has(page.cursor))break;
    seenTokens.add(page.cursor);
    state={id,cursor:page.cursor,version:page.version??state.version,visitor:page.visitor??state.visitor};
  } while(state.cursor);
  if(rows.length)return {items:rows,name,skipped,partial:true};
  let ids;
  try{ids=await ytPlaylistIds(id)}
  catch(error){
    if(!previous.length)throw error;
    return {items:previous,name,skipped,partial:true,retained:true};
  }
  let finished = 0;
  const partial=new Array(ids.length);
  const items=await mapLimit(ids,4,async (video,i)=>{
    try {
      const prior=old.get(video);
      const needsTitle=!currentIndex().videos.has(video)&&(!prior?.uploadTitle||prior.uploadTitle==='YouTube 影片'||prior.kind==='review');
      const data=needsTitle?await metadata(video):null;
      return partial[i]=resolvePlaylistItem(currentIndex(),{video,...data},prior);
    } catch {
      const song = videoSong(video);
      return partial[i]=old.get(video) || {video, songId:song.id, song, kind:'review'};
    } finally {
      finished++;
      if(finished===1||finished%20===0)onPage?.(partial.filter(Boolean),name);
      if (status?.isConnected) status.textContent = '正在整理曲目，已處理 '+finished+' / '+ids.length+' 部';
    }
  });
  return {items,name,skipped,partial:true};
}

function savePlaylists(){write('playlists',userPlaylists)}
function formatSyncTime(value){if(!value)return '尚未同步';const d=new Date(value);return '上次同步 '+d.toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}
function playlistImportPanel(){return `<section class="playlist-import panel"><div><h2>匯入 YouTube 歌單</h2><p class="flow">貼上公開或不公開的歌單連結。下次開啟時，音葉會檢查曲目與排序的變動。</p></div><form id="playlistImportForm"><label class="input-label" for="playlistUrl">YouTube 歌單網址</label><div class="playlist-form-row"><input class="field" id="playlistUrl" name="url" inputmode="url" required maxlength="500" placeholder="https://www.youtube.com/playlist?list=..."><button class="primary">匯入歌單</button></div><label class="input-label" for="playlistName">自訂名稱（可略過）</label><input class="field" id="playlistName" name="name" maxlength="80" placeholder="例如：最近最常聽的 J-POP"><p class="form-note">私人歌單無法由播放器讀取；YouTube 自動混合歌單（網址含 RD）內容會持續漂移，因此不納入匯入。</p><div id="playlistImportStatus" role="status"></div></form></section>`}

function playlistCover(p){const first=(p.items||[]).find(i=>i.kind==='music')||(p.items||[])[0];return first?`<img src="https://i.ytimg.com/vi/${esc(first.video)}/hqdefault.jpg" alt="" loading="lazy">`:`<span>${ic('list',34)}</span>`}
function playlistCard(p){const count=(p.items||[]).filter(i=>i.kind==='music').length,review=(p.items||[]).filter(i=>i.kind==='review').length;return `<a class="playlist-card" href="#playlists/${encodeURIComponent(p.id)}"><span class="playlist-cover">${playlistCover(p)}</span><span><strong>${esc(p.name)}</strong><small>${count} 首歌曲${review?' · '+review+' 部待確認':''}</small><small>${esc(formatSyncTime(p.syncedAt))}</small></span>${ic('back',18)}</a>`}

function playlistPage(id=''){
  const relevant=id?[playlistById(id)].filter(Boolean):userPlaylists;
  if(reconcilePlaylists(relevant))savePlaylists();
  if(id){const p=playlistById(id);if(!p){main.innerHTML=`<div class="wrap page">${crumb('#playlists','我的歌單')}${empty('list','找不到這份歌單','可重新貼上 YouTube 歌單網址。','#playlists','回到我的歌單')}</div>`;return}playlistDetail(p);if(!playlistSyncing.has(id)&&Date.now()-new Date(p.checkedAt||0).getTime()>10*60*1000)setTimeout(()=>syncYoutubePlaylist(id,true),50);return}
  main.innerHTML=`<div class="wrap page playlist-page">${crumb()}<div class="page-head"><h1 class="page-title">我的歌單</h1></div>${playlistImportPanel()}<section class="space"><div class="section-head"><h2>已連動的歌單</h2><span class="small">${userPlaylists.length} 份</span></div>${userPlaylists.length?`<div class="playlist-grid">${userPlaylists.map(playlistCard).join('')}</div>`:empty('list','還沒有匯入歌單','貼上 YouTube 歌單網址後，音葉會先核對影片並整理成可學習歌曲。')}</section><p class="source-note">歌單資料目前保存在此瀏覽器。開啟歌單時會重新比對站內曲庫，並定期檢查 YouTube 是否有更新。</p></div>`;
}

function playlistRow(p,item,cues){
  const s=playlistSong(item);
  if(!s)return '';
  const learn=item.kind==='music', alternate=getSong(item.alternateId);
  const other=learn&&alternate&&hasTiming(alternate)?alternate:null;
  const cached=cues[s.video]||cues[verifiedAudio(s)];
  const timed=learn&&(hasTiming(s)||cached?.expires>Date.now()&&cached.rows?.length&&validTimeline(cached.rows,cached.end));
  const reading=imported[s.id]?.text||onlineLines[s.id]?.lines?.length||s.readingRecord?.record||
    window.OTOHA_READING_IDS?.[artistOf(s.artist)?.name||s.artist]?.[s.title];
  const label=timed?'已配對逐句歌詞':reading?'已收錄歌詞':item.matchId?'已收錄歌曲':'';
  const swapped=item.songId!==item.song?.id&&s.video!==item.video&&verifiedAudio(s)!==item.video;
  const keys=[s.title,s.artist,...(s.titleAliases||[]),artistOf(s.artist)?.latin,item.uploadTitle,item.channel,other?.title,other?.artist];
  return `<article class="playlist-song ${learn?'':'needs-review'}" data-song="${esc(s.id)}"
    data-filter="${esc(keys.map(playlistKey).join(' '))}" data-timed="${timed?'direct':other?'other':''}">
    <a class="playlist-thumb" href="https://www.youtube.com/watch?v=${esc(item.video)}" target="_blank" rel="noopener noreferrer" aria-label="在 YouTube 開啟歌單影片">
      <img src="https://i.ytimg.com/vi/${esc(item.video)}/hqdefault.jpg" alt="" loading="lazy"></a>
    <div><h3 lang="ja">${learn?`<a href="${songHref(s.id)}">${esc(s.title)}</a>`:esc(s.title)}</h3>
      <p>${esc(s.artist||'尚未辨識歌手')}${swapped?' · 站內版本':''}</p>
      ${learn?`<span class="playlist-pair">${label}</span>`:''}
      ${other?`<a class="playlist-other" href="${songHref(other.id)}">跟唱其他版本 · ${esc(other.artist)}〈${esc(other.title)}〉</a>`:''}
    </div>
    <div class="playlist-song-actions">${learn?`<a class="softbtn" href="${songHref(s.id)}">${timed?'逐句跟唱':other?'開啟歌單版本':'開啟歌曲'}</a>`:
      `<span class="review-tag">待確認</span><button class="outline" data-action="playlistApprove" data-playlist="${esc(p.id)}" data-video="${esc(item.video)}">這是歌曲</button>`}</div>
  </article>`;
}

// Background probes are opportunistic. Navigating to a song never queues
// behind other playlist rows, and re-rendering cannot reset the rate budget.
const playlistProbes=new Map(),playlistFilters=new Map();
let playlistBudget=[],playlistActive=0,stopPlaylistProbes=()=>{};
function playlistProbePlan(s){
  const pair=window.MV_LYRIC_PAIRS?.[s.video]||window.MV_LYRIC_PAIRS?.[verifiedAudio(s)];
  const reading=s.readingRecord?.record||window.OTOHA_READING_IDS?.[artistOf(s.artist)?.name||s.artist]?.[s.title];
  const record=pair?.record||reading;
  const id=s.video||verifiedAudio(s);
  const search=!pair&&!versionSensitive(s)&&!!s.artist;
  // Bound browser requests, including syncJSON's one possible retry, not
  // just the number of rows. Cached responses only reduce the actual cost.
  const cost=pair?2:(record?2:0)+(id?1:0)+(search?1:0);
  return {pair,record,id,search,cost};
}
async function probePlaylistSong(s,plan=playlistProbePlan(s),active=()=>true){
  const {pair,record,id,search}=plan;
  let textFound=false;
  if(record){
    if(Date.now()<lyricRetryAt)return '';
    const data=await syncJSON('https://lrclib.net/api/get/'+record,4000);
    if(data?.id!==record||data.instrumental||!/[ぁ-ヿ]/.test(data.plainLyrics||data.syncedLyrics))return '';
    if(pair)return data.trackName===pair.title&&data.artistName===pair.artist?'lyrics':'';
    const profile=artistOf(s.artist);
    textFound=shortVersions([s.title,s.readingRecord?.trackName,...(s.titleAliases||[])]).includes(norm(data.trackName))&&
      shortVersions([s.artist,s.readingRecord?.artistName,profile?.latin,...(profile?.aliases||[])]).includes(norm(data.artistName));
  }
  if(!active()||!s.title||s.title==='YouTube 影片')return '';
  if(id){
    const data=await fetchVideoSources(s,id);
    if(data?.video?.id===id&&lookupSheet(data,null)?.verified)return 'timed';
  }
  if(textFound)return 'lyrics';
  if(!search||!active()||Date.now()<lyricRetryAt)return '';
  const uta=/^https:\/\/www\.uta-net\.com\/song\/(\d+)\/$/.exec(s.lyricUrl||'')?.[1]||'';
  const result=await lyricSourceRecords(s,uta);
  const artist=artistOf(s.artist);
  const titles=shortVersions([s.title,...(s.titleAliases||[])]),artists=shortVersions([s.artist,artist?.name,artist?.latin,...(artist?.aliases||[]),...(s.artistAliases||[])]);
  return result?.records?.some(r=>!r.instrumental&&titles.includes(norm(r.trackName))&&artists.includes(norm(r.artistName))&&
    /[ぁ-ヿ]/.test(r.plainLyrics||r.syncedLyrics))?'lyrics':'';
}

function preparePlaylistRows(root){
  const rows=[...root.querySelectorAll('.playlist-song')];
  const search=root.querySelector('input[type="search"]'),filter=root.querySelector('input[type="checkbox"]');
  const queue=new Set();
  let observer,resume,closed=false;
  function apply(){
    const id=root.dataset.playlistView;
    if(search.value||filter.checked)playlistFilters.set(id,{query:search.value,only:filter.checked});
    else playlistFilters.delete(id);
    const query=search.value.trim().split(/\s+/).map(playlistKey);
    let count=0;
    for(const row of rows){
      row.hidden=(filter.checked&&!row.dataset.timed)||!query.every(key=>row.dataset.filter.includes(key));
      if(!row.hidden)count++;
    }
    for(const panel of root.parentElement.querySelectorAll('.review-panel'))panel.hidden=!!search.value.trim()||filter.checked;
    root.querySelector('output').textContent=count+' / '+rows.length+' 首';
    root.querySelector('.playlist-none').hidden=!!count;
  }
  search.oninput=filter.onchange=apply;
  apply();
  function show(row,status){
    if(closed||!root.isConnected||!status||row.dataset.timed==='direct')return;
    if(status==='timed'){
      row.dataset.timed='direct';
      row.querySelector('.softbtn').textContent='逐句跟唱';
      row.querySelector('.playlist-pair').textContent='已配對逐句歌詞';
      if(filter.checked)apply();
    }else row.querySelector('.playlist-pair').textContent='已找到歌詞';
  }
  function pump(){
    if(closed||!root.isConnected||document.hidden||navigator.onLine===false)return;
    clearTimeout(resume);
    playlistBudget=playlistBudget.filter(t=>Date.now()-t<60000);
    let full=false;
    for(const row of queue){
      const s=getSong(row.dataset.song);
      if(!s||row.hidden||imported[s.id]?.text){queue.delete(row);continue}
      const key=s.id+'|'+(s.video||'')+'|'+(verifiedAudio(s)||'');
      const hit=playlistProbes.get(key);
      // A redraw can subscribe to a running probe even with no slots left.
      const active=()=>!closed&&root.isConnected&&!row.hidden&&!document.hidden&&navigator.onLine!==false;
      if(hit&&hit.until>Date.now()){
        queue.delete(row);
        if(hit.active)hit.active=active;
        hit.task.then(status=>show(row,status));
        continue;
      }
      if(full||playlistActive>=2)continue;
      const plan=playlistProbePlan(s);
      if(playlistBudget.length+plan.cost>10){full=true;continue}
      queue.delete(row);
      if(!plan.cost)continue;
      for(let i=0;i<plan.cost;i++)playlistBudget.push(Date.now());
      playlistActive++;
      const entry={until:Date.now()+90000,active};
      if(playlistProbes.size>=48)playlistProbes.delete(playlistProbes.keys().next().value);
      playlistProbes.set(key,entry);
      entry.task=probePlaylistSong(s,plan,()=>entry.active()).catch(()=>'').then(status=>{
        if(!status)entry.until=Date.now()+15000;
        return status;
      }).finally(()=>{entry.active=null;playlistActive--;pump()});
      entry.task.then(status=>show(row,status));
    }
    if(queue.size){
      // Another view can still have a request in flight after a re-render.
      const delay=full||playlistBudget.length>=10?60010-(Date.now()-playlistBudget[0]):600;
      resume=setTimeout(pump,Math.max(100,delay));
    }
  }
  function prioritize(event){
    const row=event.target.closest('.playlist-song');
    if(!row||row.contains(event.relatedTarget)||navigator.connection?.saveData)return;
    // A known recording only needs warming on explicit interest, and should
    // never consume the last few slots ahead of visible unmatched rows.
    if(row.dataset.timed==='direct'){queue.add(row);pump();return}
    const rest=[...queue];queue.clear();queue.add(row);rest.forEach(r=>queue.add(r));pump();
  }
  root.onmouseover=prioritize;
  root.addEventListener('focusin',prioritize);
  if('IntersectionObserver' in window&&!navigator.connection?.saveData){
    observer=new IntersectionObserver(entries=>{
      for(const e of entries)if(e.isIntersecting&&e.target.dataset.timed!=='direct')queue.add(e.target);else queue.delete(e.target);
      pump();
    },{rootMargin:'70px'});
    for(const row of rows)if(row.dataset.timed!=='direct')observer.observe(row);
  }
  window.addEventListener('online',pump);
  document.addEventListener('visibilitychange',pump);
  stopPlaylistProbes=()=>{
    closed=true;clearTimeout(resume);observer?.disconnect();queue.clear();
    root.removeEventListener?.('focusin',prioritize);
    root.onmouseover=null;
    window.removeEventListener('online',pump);
    document.removeEventListener('visibilitychange',pump);
    stopPlaylistProbes=()=>{};
  };
}
window.addEventListener('hashchange',()=>stopPlaylistProbes());

function playlistDetail(p){
  const items=p.items||[],music=items.filter(i=>i.kind==='music'),review=items.filter(i=>i.kind==='review'),blocked=items.filter(i=>i.kind==='blocked');
  const cues=read('verified-cues',{}),busy=playlistSyncing.has(p.id);
  const old=main.querySelector('[data-playlist-view]');
  const keep=old?.dataset.playlistView===p.id;
  const {query='',only=false}=playlistFilters.get(p.id)||{};
  const focused=keep&&old.querySelector('input[type="search"]')===document.activeElement;
  stopPlaylistProbes();
  main.innerHTML=`<div class="wrap page playlist-page">${crumb('#playlists','我的歌單')}
    <section class="playlist-head"><div><div class="eyebrow">YOUTUBE PLAYLIST</div>
    <h1 class="page-title">${esc(p.name)}</h1><p class="desc">${music.length} 首歌曲${review.length?' · '+review.length+' 部待確認':''}</p><p class="small">${esc(formatSyncTime(p.syncedAt))}</p></div>
    <div class="actions"><a class="outline" href="${playlistUrl(p.id)}" target="_blank" rel="noopener noreferrer">在 YouTube 開啟 ${ic('external',14)}</a>
    <button class="primary" data-action="playlistSync" data-playlist="${esc(p.id)}" ${busy?'disabled':''}>${ic('refresh',16)}${busy?'同步中…':'立即同步'}</button></div></section>
    <div id="playlistSyncStatus" class="sync-message" role="status">${esc(p.message||'')}</div>
    ${music.length?`<section data-playlist-view="${esc(p.id)}">
      <div class="playlist-tools"><input class="field" aria-label="搜尋歌單" type="search" value="${esc(query)}" placeholder="搜尋歌單中的歌名或歌手">
      <label><input type="checkbox" ${only?'checked':''}> 只看有逐句跟唱的歌曲</label><output></output></div>
      <p class="playlist-none small" hidden>找不到符合條件的歌曲，試試其他關鍵字或取消篩選。</p>
      <div class="playlist-songs">${music.map(i=>playlistRow(p,i,cues)).join('')}</div>
    </section>`:empty('music','尚未找到可學習歌曲','同步後，確認為歌曲的影片會出現在這裡。')}
    ${review.length?`<details class="review-panel space" open><summary>需要你確認 · ${review.length} 部</summary>
      <div class="playlist-songs">${review.map(i=>playlistRow(p,i,cues)).join('')}</div></details>`:''}
    ${blocked.length?`<details class="review-panel space"><summary>已排除的非音樂內容 · ${blocked.length} 部</summary>
      <div class="playlist-songs blocked">${blocked.map(i=>playlistRow(p,{...i,kind:'review'},cues)).join('')}</div></details>`:''}
    <div class="danger-zone"><button class="text-btn" data-action="playlistDelete" data-playlist="${esc(p.id)}">移除這份歌單</button></div></div>`;
  const view=main.querySelector('[data-playlist-view]');
  if(view)preparePlaylistRows(view);
  if(view&&focused)view.querySelector('input[type="search"]').focus({preventScroll:true});
}

// Keep live controls, scroll position and already rendered rows on append
// and background repair. Rebuild when a row changes section or moves.
function patchPlaylistRows(p,prior,changed){
  const view=main.querySelector('[data-playlist-view]');
  if(!view||view.dataset.playlistView!==p.id||prior.length>p.items.length||
    prior.some((x,i)=>x.video!==p.items[i].video||x.kind!==p.items[i].kind)||
    p.items.slice(prior.length).some(x=>x.kind!=='music'))return playlistDetail(p);
  const list=view.querySelector('.playlist-songs');
  let j=0,cues;
  const row=item=>playlistRow(p,item,cues??=read('verified-cues',{}));
  for(let i=0;i<prior.length;i++){
    const item=p.items[i];
    if(item.kind!=='music')continue;
    const el=list.children[j++];
    if(!el)return playlistDetail(p);
    if(item===prior[i]&&!changed?.has(item.songId)&&!changed?.has(item.alternateId))continue;
    const focus=el.contains(document.activeElement)?[...el.querySelectorAll('a')].indexOf(document.activeElement):-1;
    el.outerHTML=row(item);
    if(focus>=0)list.children[j-1]?.querySelectorAll('a')[focus]?.focus({preventScroll:true});
  }
  if(j!==list.children.length)return playlistDetail(p);
  if(p.items.length>prior.length)list.insertAdjacentHTML('beforeend',p.items.slice(prior.length).map(row).join(''));
  main.querySelector('.playlist-head .desc').textContent=list.children.length+' 首歌曲'+
    (p.items.some(x=>x.kind==='review')?' · '+p.items.filter(x=>x.kind==='review').length+' 部待確認':'');
  main.querySelector('#playlistSyncStatus').textContent=p.message||'';
  stopPlaylistProbes();
  preparePlaylistRows(view);
}

window.refreshPlaylistCatalog=(id,changed)=>{
  if(typeof reconcilePlaylists!=='function')return;
  const p=playlistById(id);
  if(!p){
    // Avoid replacing the import form while the visitor is typing.
    if(!id&&reconcilePlaylists(userPlaylists)){
      savePlaylists();
      const grid=main.querySelector('.playlist-grid');
      if(grid)grid.innerHTML=userPlaylists.map(playlistCard).join('');
    }
    return;
  }
  const prior=p.items||[];
  if(!prior.length)return;
  if(reconcilePlaylists([p]))savePlaylists();
  patchPlaylistRows(p,prior,changed||new Set(p.items.map(x=>x.songId)));
};

async function importYoutubePlaylist(form){
  const f=new FormData(form),id=parsePlaylistId(String(f.get('url')||'')),status=document.querySelector('#playlistImportStatus'),button=form.querySelector('button');
  if(!id){status.textContent='請貼上一般 YouTube 歌單網址；自動混合歌單與單支影片網址無法匯入。';return}
  if(playlistById(id)){location.hash='#playlists/'+encodeURIComponent(id);return}
  if(playlistSyncing.has(id)){status.textContent='這份歌單正在匯入中。';return}
  button.disabled=true;status.className='loading hint';status.textContent='正在讀取歌單與核對影片…';
  const p={id,name:String(f.get('name')||'').trim(),url:playlistUrl(id),items:[]};
  const revision=playlistRevision();
  let registered=false;
  function checkpoint(items,name){
    if(registered && playlistById(id)!==p)return;
    p.name ||= name || '我的 YouTube 歌單';
    p.items=items.slice();
    if(revision===playlistRevision())rememberPlaylistMatch(p.items);
    else reconcilePlaylists([p]);
    p.checkedAt=new Date().toISOString();
    p.message='已讀取 '+items.length+' 部影片，正在確認其餘曲目…';
    if(!registered){userPlaylists=[p,...userPlaylists];registered=true}
  }
  playlistSyncing.add(id);
  try{
    const result=await playlistDetails(id,[],(items,name)=>{
      const prior=p.items;
      checkpoint(items,name);
      if(playlistById(id)!==p)return;
      savePlaylists();
      if(form.isConnected)location.hash='#playlists/'+encodeURIComponent(id);
      if(route==='playlists'&&routeArg===id)patchPlaylistRows(p,prior);
    });
    checkpoint(result.items,result.name);
    if(playlistById(id)!==p)return;
    if(!result.backup)p.syncedAt=p.checkedAt;
    p.message=playlistResultMessage(result);
    savePlaylists();
    if(form.isConnected)location.hash='#playlists/'+encodeURIComponent(id);
  }catch(e){
    status.className='source-error small';
    status.textContent=e.message||'歌單暫時無法匯入，請稍後重試。';
    button.disabled=false;
  }finally{
    playlistSyncing.delete(id);
    if(route==='playlists'&&routeArg===id&&playlistById(id)===p)playlistDetail(p);
  }
}

function playlistResultMessage(result){
  if(result.retained)return 'YouTube 暫時未提供最新歌單。已保留原有曲目，仍可搜尋和跟唱。';
  return '已讀取 '+result.items.length+' 部影片。'+(result.skipped?'略過 '+result.skipped+' 個無法使用的項目。':'')+
    (result.partial?'目前僅能確認部分曲目，可按「立即同步」再讀取。':'');
}

function mergePlaylistPage(fresh,previous){
  // Only a complete server listing proves a removal. Count occurrences so
  // that the second copy of a track survives a truncated page.
  const remaining=new Map();
  for(const {video} of fresh)remaining.set(video,(remaining.get(video)||0)+1);
  const unseen=previous.filter(({video})=>{
    const n=remaining.get(video)||0;
    if(!n)return true;
    remaining.set(video,n-1);
    return false;
  });
  return [...fresh,...unseen];
}

async function syncYoutubePlaylist(id,silent=false){
  const p=playlistById(id);if(!p||playlistSyncing.has(id))return;playlistSyncing.add(id);if(route==='playlists'&&routeArg===id&&playlistById(id)===p)playlistDetail(p);
  try{
    const old=p.items||[],result=await playlistDetails(id,old);
    if(playlistById(id)!==p)return;
    p.items=result.partial?mergePlaylistPage(result.items,old):result.items;
    p.checkedAt=new Date().toISOString();if(!result.retained&&!result.backup)p.syncedAt=p.checkedAt;
    p.message=playlistResultMessage(result);savePlaylists();
  }catch(e){if(playlistById(id)!==p)return;p.checkedAt=new Date().toISOString();p.message='暫時無法更新 YouTube 清單，已保留原有曲目。';savePlaylists();if(!silent)notice('歌單同步失敗，請稍後重試。')}finally{playlistSyncing.delete(id);if(route==='playlists'&&routeArg===id&&playlistById(id)===p)playlistDetail(p)}
}
function approvePlaylistItem(id,video){const p=playlistById(id),item=p?.items?.find(i=>i.video===video);if(!item)return;item.kind='music';p.message='已將〈'+(playlistSong(item)?.title||'這部影片')+'〉加入學習歌單。';savePlaylists();playlistDetail(p)}
function deleteYoutubePlaylist(id){const p=playlistById(id);if(!p||!confirm('確定要移除「'+p.name+'」？歌曲筆記與收藏不會一併刪除。'))return;playlistFilters.delete(id);userPlaylists=userPlaylists.filter(x=>x.id!==id);savePlaylists();location.hash='#playlists'}
