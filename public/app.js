'use strict';
const $=s=>document.querySelector(s), main=$('#main'), dlg=$('#dialog');let route='',routeArg='',viewId='',homeAll=false,bookTab='songs',activeSong=null,currentLines=[],currentWords=[],quiz=null,toastTimer,searchGeneration=0;
const songHref=id=>'#sing/'+encodeURIComponent(id),queryHref=q=>'#search/'+encodeURIComponent(q);
function coverPath(s){
  if(!s.video&&s.audioVideo)return 'https://i.ytimg.com/vi/'+encodeURIComponent(s.audioVideo)+'/hqdefault.jpg';
  if(!s.video)return /^https:\/\/[^/]+\.mzstatic\.com\//i.test(s.artwork||'')?esc(s.artwork):'';
  const featured=artistData.find(a=>a.song.video===s.video);
  return featured?artistCover(featured):'https://i.ytimg.com/vi/'+encodeURIComponent(s.video)+'/hqdefault.jpg';
}
function notice(msg){const el=$('#notice');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3200)}
function dialog(title,body){dlg.innerHTML=`<div class="dlg-head"><h2>${esc(title)}</h2><button class="iconbtn" aria-label="關閉" data-action="close">${ic('x')}</button></div><div class="dlg-body">${body}</div>`;if(!dlg.open)dlg.showModal()}
function refreshHeader(){const links=[['home','disc','探索音樂','探索'],['artists','headphones','歌手專頁','歌手'],['playlists','list','我的歌單','歌單'],['games','trophy','愛曲對決','對決'],['map','map','方言地圖','方言'],['book','book','學習手帳','手帳']];$('#header').innerHTML=`<div class="wrap bar"><a class="logo" href="#home" aria-label="音葉 OTOHA 首頁">${brand()}</a><nav class="nav" aria-label="主要選單">${links.map(([page,icon,label,short])=>`<a href="#${page}" aria-label="${label}" ${(page==='home'?['home','search','song','sing','library'].includes(route):route===page)?'class="active" aria-current="page"':''}>${ic(icon,20)}<span class="nav-long">${label}</span><span class="nav-short">${short}</span></a>`).join('')}</nav><span class="bar-divider" aria-hidden="true"></span><button class="journal" data-action="history">${ic('history',17)}最近學習</button></div>`;
$('#footer').innerHTML=`<div class="wrap foot"><span><img width="18" height="18" alt="" src="icon.svg"> <a href="https://tsy9542.github.io/projects/otoha/">音葉 OTOHA</a> · <a href="https://sponsor.madebyseren.com/support?project=otoha" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">支持音葉 ↗</a></span><button data-action="about">關於音葉與資料來源</button></div>`}
const crumb=(href='#home',label='探索音樂')=>`<a class="crumb" href="${href}">${ic('back',15)}${esc(label)}</a>`;
function searchForm(q=''){return `<div class="search-zone"><form class="search-form" id="searchForm" role="search">${ic('search',22)}<input type="search" enterkeyhint="search" name="q" id="q" aria-label="搜尋歌名、歌手、專輯或 YouTube 網址" value="${esc(q)}" placeholder="歌曲、歌手、專輯或網址" maxlength="350" required><button class="primary" type="submit">搜尋</button></form><div class="tips"><span>試試搜尋</span>${['キタニタツヤ','なとり','音田雅則','藤井風','米津玄師'].map(t=>`<a class="chip" href="${queryHref(t)}">${t}</a>`).join('')}</div></div>`}
const grade=n=>`<span class="level ${esc(n)}">${esc(n)}</span>`;
function saveButton(s,small=false){const on=savedSongs.includes(s.id);return `<button class="${small?'card-save':'outline savebutton'} ${on?'on':''}" data-save="${esc(s.id)}" aria-pressed="${on}" aria-label="${on?'取消收藏':'收藏'}〈${esc(s.title)}〉" title="${on?'取消收藏':'收藏歌曲'}">${ic('bookmark',small?17:18)}${small?'':on?'已收藏':'收藏歌曲'}</button>`}
function card(s){return `<article class="song-card"><div class="artbox"><img src="${coverPath(s)}" alt="" loading="lazy"></div><div class="card-body"><h3 lang="ja"><a class="song-destination" href="${songHref(s.id)}">${esc(s.title)}</a></h3><p>${performerLink(s)}</p><div class="card-meta"><span class="tiny-tag">J-POP</span><span class="dot"></span><span>${esc(s.album||'官方影片')}</span></div></div>${saveButton(s,true)}</article>`}
function home(){renderStudio(main)}
function syncFilter(){
  return '<label class="ctrl-label sync-filter"><input type="checkbox" data-sync-filter>只看已配對逐句歌詞</label>';
}
function resultRow(s,requestedVideo=''){
  const backup=verifiedAudio(s),choice=singChoices(s);
  const selected=choice&&typeof requestedVideo==='string'&&requestedVideo?
    requestedVideo===backup?'/audio':'/mv':'';
  const href=songHref(s.id),cover=coverPath(s);
  const videoTimed=s.video&&(window.MV_LYRIC_PAIRS?.[s.video]||window.OTOHA_CUE_PROFILES?.[s.video]||nanProfiles[s.video]);
  const timing=videoTimed?'MV 逐句':hasTiming(s)?'音源逐句':'';
  const tail=choice?`<a href="${href}/audio" aria-label="音源跟唱〈${esc(s.title)}〉">音源跟唱</a><a href="${href}/mv" aria-label="看 MV〈${esc(s.title)}〉">${videoTimed?'MV 逐句':'看 MV'}</a>`:
    `${timing?`<span class="row-timing">${timing}</span>`:''}${s.level?grade(s.level):s.audioVideo&&!s.video?'官方音源':ic(s.video?'play':'music',17)}`;
  return `<article class="result-row" data-has-timing="${Boolean(timing)}">${cover?`<img src="${cover}" alt="" loading="lazy">`:`<span class="result-cover">${ic('disc',25)}</span>`}<div><h3 lang="ja"><a class="song-destination" href="${href}${selected}">${esc(s.title)}</a></h3><p>${artistByline(s)}</p></div><div class="result-tail${choice?' version-links':''}">${tail}</div></article>`;
}
function empty(icon,title,description,link='',label=''){return `<div class="empty">${ic(icon,29)}<h3>${esc(title)}</h3><p>${esc(description)}</p>${link?`<a class="primary" href="${link}">${esc(label)}</a>`:''}</div>`}

// A song, artist and search can each have their own back/forward entry.
// The history token is just a number. Do not retain rows, URLs or DOM nodes.
const listPositions=new Map();
let currentList,listSequence=0;
function listPosition(key){
  const history=window.history;
  let token=history?.state?.otohaList;
  const saved=listPositions.get(token);
  if(saved?.key===key)return saved;
  const slot={key};
  token=++listSequence;
  try{
    history.replaceState({...history.state,otohaList:token},'');
    history.scrollRestoration='manual';
  }catch{
    // An embedded browser may disallow history state updates.
    if(listPositions.has(key))return listPositions.get(key);
    token=key;
  }
  if(listPositions.size>=6)listPositions.delete(listPositions.keys().next().value);
  listPositions.set(token,slot);
  return slot;
}
const pagingControls='<div class="list-progress"><span class="small" id="songCount" role="status"></span><button class="outline" id="libraryMore" hidden>顯示更多歌曲</button></div>';
function pageResults(list,initial,size=40){
  const filter=main.querySelector('[data-sync-filter]'),more=$('#libraryMore'),count=$('#songCount');
  const position=listPosition(viewId);
  const prior=position.limit?{...position}:null;
  const all=initial.slice();
  let visible=[],limit=prior?.limit||size;
  if(prior)filter.checked=prior.timed;
  function update(changed){
    if(!list.isConnected)return;
    const filtered=filter.checked?all.filter(hasTiming):all;
    const next=filtered.slice(0,limit);
    // Reconcile only visible changes. Identity and keyboard focus survive a
    // late catalogue response, including a new item ahead of a filtered row.
    const anchor=changed?.size&&list.firstElementChild&&[...list.children].find(el=>el.getBoundingClientRect().bottom>0);
    const before=anchor?anchor.getBoundingClientRect().top:0;
    const anchored=anchor&&visible[[...list.children].indexOf(anchor)];
    let i=0;
    while(i<next.length&&i<visible.length){
      const song=next[i],el=list.children[i];
      if(visible[i]!==song){
        el.insertAdjacentHTML('beforebegin',resultRow(song));
        visible.splice(i,0,song);
      }else if(changed?.has(song.id)){
        const focus=el.contains(document.activeElement)&&document.activeElement.getAttribute('href');
        el.outerHTML=resultRow(song);
        if(focus){
          const links=[...list.children[i].querySelectorAll('a')];
          (links.find(link=>link.getAttribute('href')===focus)||links[0])?.focus({preventScroll:true});
        }
      }
      i++;
    }
    if(i<next.length)list.insertAdjacentHTML('beforeend',next.slice(i).map(resultRow).join(''));
    while(list.children.length>next.length)list.lastElementChild.remove();
    visible=next;
    count.textContent=visible.length+' / '+filtered.length+' 首';
    more.hidden=visible.length>=filtered.length;
    if(anchored&&window.scrollY>0){
      const row=list.children[next.indexOf(anchored)];
      if(row)window.scrollBy(0,row.getBoundingClientRect().top-before);
    }
  }
  filter.onchange=()=>{limit=size;visible=[];list.replaceChildren();update()};
  more.onclick=()=>{
    const offset=visible.length;
    limit+=size;update();
    list.children[offset]?.querySelector('.song-destination')?.focus({preventScroll:true});
  };
  const controller={
    append(extra,changed){
      if(!list.isConnected)return;
      if(extra.length)all.push(...extra);
      if(extra.length||changed?.size)update(changed);
    },
    remember(){
      if(!list.isConnected)return;
      Object.assign(position,{limit,timed:filter.checked,y:window.scrollY});
    }
  };
  currentList=controller;update();
  if(prior)requestAnimationFrame(()=>{
    if(!list.isConnected)return;
    window.scrollTo(0,prior.y);
    if(prior.focus)list.children[prior.focus.row]?.querySelectorAll('a')[prior.focus.link]?.focus({preventScroll:true});
  });
  list.addEventListener('click',event=>{
    const link=event.target.closest('a'),row=link?.closest('article');
    if(!row)return;
    position.focus={row:[...list.children].indexOf(row),link:[...row.querySelectorAll('a')].indexOf(link)};
  });
  return controller;
}
window.onCatalogUpdate=changed=>{
  if(route==='playlists')window.refreshPlaylistCatalog?.(routeArg,changed);
  else currentList?.append([],changed);
};

function library(){
  main.innerHTML=`<div class="wrap page">${crumb()}<div class="page-head"><h1 class="page-title">J-POP 學習曲庫</h1><p class="desc">選一首進入跟唱，或搜尋歌手、專輯和其他曲目。</p></div>${searchForm()}<div class="section-head"><h2>站內選曲</h2>${syncFilter()}</div><div id="libraryRows" class="search-list"></div>${pagingControls}</div>`;
  pageResults($('#libraryRows'),allJPTracks(),60);
}
function search(q){
  const token=++searchGeneration,vid=vidOf(q),artist=vid===null?artistOf(q):null;
  const local=vid?[...catalog,...videoTracks,...indexedTracks].filter(s=>s.video===vid||verifiedAudio(s)===vid):vid===null?localSearch(q):[];
  main.innerHTML=`<div class="wrap page">${crumb()}<h1 class="page-title">搜尋音樂</h1>${searchForm(q)}<div class="section-head"><h2 id="resultsTitle">${vid!==null?'YouTube 影片':`「${esc(q)}」的搜尋結果`}</h2></div>${artist?'<div class="artist-list">'+artistTile(artist)+'</div>':''}${vid===null?syncFilter():''}<div id="results" class="search-list"></div>${vid===null?'<p class="sync-empty">目前結果沒有已配對逐句歌詞的版本。</p>'+pagingControls:''}<div id="remoteStatus" class="space" aria-live="polite"></div></div>`;
  const status=$('#remoteStatus'),list=$('#results');
  if(vid===''){status.innerHTML=empty('search','這個連結沒有影片編號','請貼上單支影片、短片或 YouTube Music 的歌曲連結。');return}
  if(vid){
    if(local.length){
      list.innerHTML=local.map(s=>resultRow(s,vid)).join('');
      status.innerHTML='<p class="hint">已找到對應的官方影片，點選歌曲開始學習。</p>';return
    }
    const stub=videoSong(vid);list.innerHTML=resultRow(stub);
    status.innerHTML='<span class="loading hint">正在讀取影片標題與歌手…</span>';
    metadata(vid).then(d=>{
      if(token!==searchGeneration||!list.isConnected)return;
      list.innerHTML=resultRow(d?videoSong(vid,d):stub);
      status.innerHTML=`<p class="hint">${d?'已讀取影片資訊。':'影片標題暫時無法讀取。可進入學習頁補上歌名、歌手或貼上歌詞。'}</p>`;
    });return;
  }
  remoteSearch(q,token,local,pageResults(list,local));
}

async function remoteSearch(q,token,local,pager){
  const status=$('#remoteStatus');
  status.innerHTML='<span class="hint loading">正在搜尋日本區音樂曲庫…</span>';
  try{
    const changes=new Set();
    const items=await searchApple(q,local,changes);
    if(token!==searchGeneration||!status.isConnected)return;
    const keys=new Set(local.map(s=>songKey(s.artist,s.title)));
    const extra=items.filter(s=>!keys.has(songKey(s.artist,s.title)));
    pager.append(extra,changes);
    status.innerHTML=items.length?'':empty('disc','找不到符合的曲目','可改用日文原名、貼上 YouTube 影片連結，或建立自己的歌曲筆記。');
  }catch{
    if(token!==searchGeneration||!status.isConnected)return;
    status.innerHTML='<p class="hint">目前無法連上日本區音樂曲庫。可以重試、貼上 YouTube 連結，或用自己的歌詞開始練習。</p><button class="outline space" data-action="moreSearch">重新搜尋</button>';
  }
  if(!local.length&&!$('#results').childElementCount&&!main.querySelector('[data-sync-filter]')?.checked){
    status.insertAdjacentHTML('beforeend','<div class="space"><button class="outline" data-action="newSong">建立歌曲筆記</button></div>');
  }
}
function openImport(s,manual=false){const prev=imported[s.id]?.text||'';dialog(manual?'編輯歌名與歌手':'匯入歌詞',`<form id="importForm" data-id="${esc(s.id)}" data-manual="${manual}">${manual?`<label class="input-label" for="songName">歌曲名稱</label><input class="field" id="songName" name="title" required maxlength="160" value="${esc(s.title==='YouTube 影片'?'':s.title)}"><label class="input-label" for="singer">歌手</label><input class="field" id="singer" name="artist" maxlength="160" value="${esc(s.artist)}">`:`<p>每行貼上一句日文。支援含 [分:秒.毫秒] 標記的 LRC 歌詞，可用來同步跟唱。</p><label class="input-label" for="lyricsInput">日文歌詞</label><textarea id="lyricsInput" name="lyrics" required maxlength="18000" placeholder="每行貼上一句日文歌詞，或貼上帶時間標記的 LRC。">${esc(prev)}</textarea><p class="form-note">最多 350 行、18,000 字元。貼上的文字與筆記保存在此瀏覽器。</p>`}<button type="submit" class="primary space">${manual?'儲存歌曲資訊':'開始逐句學習'}</button></form>`)}
function levelControls(){return `<div class="level-controls">${levels.map(n=>`<button class="level ${n}" aria-pressed="${options.levels.includes(n)}" aria-label="顯示 ${n} 詞彙標記" data-filter="${n}">${n}</button>`).join('')}</div>`}
function displayLines(s){if(s.lines)return s.lines;if(preferOnline.has(s.id)&&onlineLines[s.id])return onlineLines[s.id].lines;if(imported[s.id]?.text)return parseLines(imported[s.id].text);return onlineLines[s.id]?.lines||[]}
function markLine(line,register){let html='',end=0;for(const w of line.words){const pos=w.at??line.jp.indexOf(w.surface,end);if(pos<end)continue;html+=esc(line.jp.slice(end,pos));const index=register({...w,line:line.jp,at:pos});html+=options.levels.includes(w.n)?`<button class="word ${esc(w.n)}" data-word="${index}" title="${esc(w.n)} · ${esc(w.kana)}" aria-label="${esc(w.surface+' '+w.n+'，查看詞義')}">${esc(w.surface)}</button>`:esc(w.surface);end=pos+w.surface.length}return html+esc(line.jp.slice(end))}
function noteControls(s){return `<div class="controls"><h3>${ic('sliders',18)} 學習設定</h3>${companionOptions()}<label class="ctrl-label"><input type="checkbox" data-option="examples" ${options.examples?'checked':''}>顯示文法例句</label><div class="small space">詞彙標記</div>${levelControls()}<p class="hint">點選級別可切換標色。N1–N5 為學習難度估計。</p></div>`}
function song(id,again=false){const s=getSong(id);if(!s){main.innerHTML=`<div class="wrap page">${crumb()}${empty('disc','找不到這首歌的筆記','可回到曲庫選歌，或再次搜尋這首歌。','#library','瀏覽曲庫')}</div>`;return}if(!again)remember(s);activeSong=s;currentLines=displayLines(s);currentWords=[];const has=currentLines.length>0;const info='J-POP · 歌曲導聽';const vocab=(s.vocab||[]).map(w=>{const index=currentWords.push(w)-1;return `<button class="vocab-row" data-word="${index}"><span><b lang="ja">${esc(w.base)}</b> <small>${esc(w.kana)}</small></span>${grade(w.n)}</button>`}).join('');
main.innerHTML=`<div class="wrap page">${crumb('#library','學習曲庫')}<div class="mini-hero">${coverPath(s)?`<img src="${coverPath(s)}" alt="">`:`<span class="mini-record">${ic('disc',55)}</span>`}<div><div class="eyebrow">${ic('cassette',16)}${info}</div><h1 class="page-title" lang="ja">${esc(s.title)}</h1><p class="desc">${artistByline(s)||'可補上歌手與曲名'}</p>${s.level?`<div class="card-meta">${grade(s.level)} ${esc(s.tag)}</div>`:''}${s.id.startsWith('yt-')||s.id.startsWith('own-')?'<button class="text-btn" data-action="editSong">編輯歌名與歌手</button>':''}</div>${saveButton(s)}</div>${modeNav(s,'song')}<div class="song-details"><section><div class="section-head"><div class="heading"><span class="accent">${ic('text',22)}</span><h2>逐句學習</h2></div>${has?`<span class="small">共 ${currentLines.length} 句</span>`:''}</div>${s.lines?'':`<div class="panel blank-lyrics"><p>${has?'可更換這首歌的學習文字。':'載入這首歌的日文歌詞，或貼上想練習的段落。'}</p><div class="actions"><button class="${has?'outline':'primary'}" data-action="onlineLyrics">${ic('music',16)}載入線上歌詞</button><button class="secondary" data-action="import">${ic('plus',16)}貼上歌詞</button>${preferOnline.has(s.id)&&imported[s.id]?.text?'<button class="text-btn" data-action="useImport">切回我的歌詞</button>':''}</div><div id="lyricStatus" class="hint" role="status">${esc(sourceMessages[s.id]||'')}${has&&onlineLines[s.id]&&(!imported[s.id]?.text||preferOnline.has(s.id))?external(onlineLines[s.id].url,'歌詞來源 · LRCLIB'):''}</div>${s.lyricUrl?external(s.lyricUrl,'查閱原站歌詞'):''}</div>`}${has?`<div class="panel reading ${s.lines?'':'space'}">${drawLines(s,currentLines,'study')}</div>`:''}${has&&!s.lines?'<p class="source-note">可優先使用裝置翻譯。裝置翻譯無法使用時，未有譯文的句子會送到 MyMemory。你也可以寫下自己的句意。</p>':''}${vocab?`<div class="panel space"><h3>聽歌前，先認識這些詞</h3><div class="vocab-list">${vocab}</div></div>`:''}</section><aside>${s.theme?`<div class="notepanel"><h3>${ic('book',18)} ${s.lines?'讀這首短歌':'編輯導聽'}</h3><p>${esc(s.theme)}</p>${s.study?`<p class="space"><b>聽歌練習</b><br>${esc(s.study)}</p>`:''}</div>`:''}${noteControls(s)}</aside></div></div>`;resumeAnnotations(s,currentLines);if(!again&&!has&&!s.lines&&s.artist&&!sourceMessages[s.id])loadOnline(main.querySelector('[data-action="onlineLyrics"]'))}


function mapPage(key){window.dialectWalk(main,key)}
function wordKey(w){return [w.base,w.kana,w.surface||w.base].join('|')}
function wordFormBody(note,loading=false){
  const rows=[['歌詞詞形',note.surface],['辭書形',note.base],['詞性',note.pos],['活用與用法',note.label]];
  return rows.filter(([,v])=>v).map(([k,v])=>`<div class="morpheme"><small>${esc(k)}</small> <strong>${esc(v)}</strong></div>`).join('')
    +(note.chain&&note.chain!==note.surface?`<p lang="ja">${esc(note.chain)}</p>`:'')
    +(note.usage?`<p>${esc(note.usage)}</p>`:'')
    +(!note.label?`<p class="small">${loading?'正在用日文詞典核對詞性…':'此詞形尚無可靠的活用註解。'}</p>`:'');
}
function wordDialog(w){
  if(!w)return;
  const key=wordKey(w),found=savedWords.some(i=>wordKey(i)===key);
  const note=window.otohaWordForms.describe(w);
  dialog('單字筆記',`<div class="badge-group">${grade(w.n)}<span class="small">學習難度</span></div>
    <div class="word-large" lang="ja">${esc(note.surface)}</div><div lang="ja">辭書形讀音　${esc(w.kana)}</div><p>${esc(w.zh)}</p>
    <section class="study-note"><strong>詞形與用法</strong><div id="wordForm" aria-live="polite">${wordFormBody(note,true)}</div>
    ${w.line?`<small>出現的句子</small><p lang="ja">${esc(w.line)}</p>`:''}</section>
    <div class="row"><button class="primary" id="toggleWord">${ic(found?'check':'bookmark',16)}${found?'已收進單字本':'收進單字本'}</button><button class="secondary" id="sayWord">${ic('volume',16)}朗讀詞形</button></div>`);
  if(!note.label){
    const panel=$('#wordForm');
    window.otohaWordForms.enrich(w,note).catch(()=>note).then(n=>{if(panel.isConnected)panel.innerHTML=wordFormBody(n);});
  }
  $('#toggleWord').onclick=()=>{
    if(found)savedWords=savedWords.filter(i=>wordKey(i)!==key);
    else savedWords=[{base:w.base,kana:w.kana,zh:w.zh,n:w.n,song:w.song||activeSong?.id||'',surface:note.surface,line:w.line||'',at:w.at,type:w.type},...savedWords];
    write('words',savedWords);wordDialog(w);if(route==='book')book();
  };
  $('#sayWord').onclick=()=>speak(note.surface===w.base?w.kana:note.surface);
}
function book(){const songItems=savedSongs.map(getSong).filter(Boolean);const isWords=bookTab==='words';main.innerHTML=`<div class="wrap page">${crumb()}<div class="page-head"><div class="eyebrow">STUDY JOURNAL</div><h1 class="page-title">我的學習手帳</h1><p class="desc">重聽收藏的歌，把歌詞裡遇見的單字拿出來複習。</p></div><div class="tabs" role="tablist"><button role="tab" data-book="songs" aria-selected="${!isWords}">收藏歌曲 · ${songItems.length}</button><button role="tab" data-book="words" aria-selected="${isWords}">單字本 · ${savedWords.length}</button></div>${isWords?(savedWords.length?`<div class="topline"><h2 class="section-h2">我的單字</h2><button class="primary" data-action="quiz">${ic('layers',18)}翻卡複習</button></div><div class="book-table space">${savedWords.map((w,i)=>`<div class="vocab-row"><div><strong lang="ja">${esc(w.surface||w.base)}</strong>　<small>${esc(w.surface&&w.surface!==w.base?w.base+'（'+w.kana+'）':w.kana)}</small><p>${esc(w.zh)}</p></div>${grade(w.n)}<button class="iconbtn" aria-label="查看 ${esc(w.base)} 筆記" data-bookword="${i}">${ic('book',16)}</button></div>`).join('')}</div>`:empty('book','留下第一個想記住的單字','在歌詞裡點選有色底線的詞，再按「收進單字本」。','#song/haru','試讀〈春のホーム〉')):(songItems.length?`<div class="search-list">${songItems.map(resultRow).join('')}</div>`:empty('bookmark','把喜歡的歌放進手帳','點選歌曲封面右上角的書籤，就能在這裡找到它。','#library','去曲庫選歌'))}<p class="source-note">收藏、匯入的歌詞與個人筆記保存在目前使用的瀏覽器。</p></div>`}
function startQuiz(){const deck=[...savedWords];for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}quiz={deck,index:0,known:0,again:[],revealed:false};quizView()}
function quizView(){if(!quiz)return;const {deck,index,known,again,revealed}=quiz,w=deck[index];if(!w){dialog('本輪複習完成',`<div class="quiz"><div class="quiz-reveal">${ic('trophy',38)}</div><p class="count">已記住 ${known} 個 · 再練習 ${again.length} 個</p><div class="actions space">${again.length?'<button class="primary" data-action="quizAgain">重練不熟的單字</button>':''}<button class="secondary" data-action="close">完成</button></div></div>`);return}dialog('單字翻卡',`<div class="quiz"><p class="count">${index+1} / ${deck.length}　${grade(w.n)}</p><div class="word-large" lang="ja">${esc(w.surface||w.base)}</div>${revealed?`<div class="quiz-reveal">${esc(w.base)}（${esc(w.kana)}）<br>${esc(w.zh)}<br>${esc(window.otohaWordForms.describe(w).label)}</div><div class="actions"><button class="secondary" data-action="quizMiss">再練習</button><button class="primary" data-action="quizKnown">已記住</button></div>`:`<div class="actions"><button class="primary" data-action="quizFlip">翻面看詞義</button></div>`}</div>`)}
function speak(text){if(!('speechSynthesis'in window)){notice('這個瀏覽器未提供語音朗讀。');return}const voices=speechSynthesis.getVoices();const voice=voices.find(v=>/^ja(?:[-_]|$)/i.test(v.lang));if(voices.length&&!voice){notice('目前裝置尚未安裝日文語音。');return}const u=new SpeechSynthesisUtterance(text);u.lang='ja-JP';if(voice)u.voice=voice;u.rate=.86;u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))notice('日文語音暫時無法使用，請確認裝置的語音設定。')};speechSynthesis.cancel();speechSynthesis.speak(u)}
function showHistory(){const list=historyIds.map(getSong).filter(Boolean);dialog('最近學習',list.length?`<div class="search-list">${list.map(resultRow).join('')}</div>`:'<p>讀過的歌曲會出現在這裡。</p><a class="primary" href="#library">瀏覽學習曲庫</a>')}
function about(){dialog('關於音葉',`<p>音葉用歌詞練習日文。J-POP 歌曲的編輯導聽提供一種閱讀角度。</p><p>級別是本站對學習難度的估計。商業歌曲頁提供原站入口，線上歌詞由 LRCLIB 依曲名與歌手比對，歌曲卡使用官方影片縮圖。</p><div class="ext-list">${external('https://www.jlpt.jp/e/faq/','JLPT 官方說明')}${external('https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/','Apple 音樂曲庫')}${external('https://lrclib.net/docs','LRCLIB')}${external('https://mymemory.translated.net/doc/spec.php','MyMemory')}</div><p>日本方言頁列有各地資料與錄音出處。裝置日文語音用於標準日語的跟讀練習。</p>`)}
function toggleSong(id){const s=getSong(id);if(!s)return;if(!catalog.some(t=>t.id===id)){custom[id]=s;write('custom',custom)}const add=!savedSongs.includes(id);savedSongs=add?[id,...savedSongs]:savedSongs.filter(x=>x!==id);write('songs',savedSongs);document.querySelectorAll('[data-save]').forEach(b=>{if(b.dataset.save===id)b.outerHTML=saveButton(s,b.classList.contains('card-save'))});notice(add?'已收藏〈'+s.title+'〉':'已從收藏移除')}
let pendingLyrics=new Set();
async function loadOnline(btn){const s=activeSong;if(!s||pendingLyrics.has(s.id))return;if(imported[s.id]?.text&&!preferOnline.has(s.id)){dialog('使用線上歌詞',`<p>匯入的歌詞仍保存在這個瀏覽器。可先暫時切換文字來源，再切回原來的版本。</p><div class="actions"><button class="primary" id="switchOnline">載入線上版本</button><button class="secondary" data-action="close">保留目前版本</button></div>`);$('#switchOnline').onclick=async()=>{dlg.close();await download(true)};return}await download(false);
async function download(override){pendingLyrics.add(s.id);const status=$('#lyricStatus');if(status)status.innerHTML='<span class="loading">正在比對曲名與歌手…</span>';if(btn)btn.disabled=true;try{const result=onlineLines[s.id]||await getLyrics(s);onlineLines[s.id]=result;if(override)preferOnline.add(s.id);sourceMessages[s.id]='';if(route==='song'&&activeSong?.id===s.id)song(s.id,true)}catch(e){sourceMessages[s.id]=e.message.startsWith('未找到')||e.message.startsWith('請先')?e.message:'線上歌詞暫時無法取得。可重試、使用原站歌詞或貼上段落。';if(route==='song'&&activeSong?.id===s.id&&status)status.innerHTML=esc(sourceMessages[s.id])+' '+external(s.lyricUrl||lyricSearchLink(s),s.lyricUrl?'查閱完整歌詞':'在歌網搜尋完整歌詞')}finally{pendingLyrics.delete(s.id);if(btn)btn.disabled=false}}}
const preferOnline=new Set();
function renderRoute(){
  currentList?.remember();
  currentList=null;
  window.OtohaGames?.leave();stopSing();annotationPass++;const path=location.hash.slice(1).split('/'),next=path.shift()||'home';const intent=next==='sing'&&path.length===2&&['mv','audio'].includes(path[1])?path.pop():'';
  try{routeArg=decodeURIComponent(path.join('/'))}catch{routeArg=''}route=['home','map','song','sing','library','search','book','artists','playlists','games'].includes(next)?next:'home';const prev=viewId;viewId=route+'/'+routeArg;searchGeneration++;activeSong=null;if(dlg.open)dlg.close();refreshHeader();if(route==='home')home();else if(route==='search')search(routeArg||'YOASOBI');else if(route==='library')library(routeArg);else if(route==='song')song(routeArg);else if(route==='sing')startSing(routeArg,intent);else if(route==='games')window.OtohaGames.open(routeArg);else if(route==='map')mapPage(routeArg);else if(route==='artists')artistPage(routeArg);else if(route==='playlists')playlistPage(routeArg);else book();document.title=route==='home'?document.querySelector('meta[property="og:title"]').content:(activeSong?.title||({home:'J-POP 日文學習室',artists:artistData.find(a=>a.id===routeArg)?.name||'歌手專頁',playlists:'我的 YouTube 歌單',book:'我的學習手帳',map:'日本方言地圖',games:'愛曲對決',search:'搜尋音樂',library:'學習曲庫'}[route]||'逐句學習'))+'｜音葉 OTOHA';if(!(route==='map'&&prev.startsWith('map/'))&&!(route==='library'&&prev.startsWith('library/'))&&!(route==='playlists'&&prev.startsWith('playlists/')))window.scrollTo(0,0)}
function nextHash(hash){if(location.hash===hash)enterRoute();else location.hash=hash}
document.addEventListener('submit',e=>{const form=e.target;if(!['searchForm','importForm','noteForm','newForm','playlistImportForm'].includes(form.id))return;e.preventDefault();const f=new FormData(form);if(form.id==='playlistImportForm'){importYoutubePlaylist(form);return}if(form.id==='searchForm'){const q=f.get('q').trim();if(q)nextHash(queryHref(q));return}if(form.id==='newForm'){const title=f.get('title').trim();if(!title)return;const s={id:'own-'+(crypto.randomUUID?.()||Date.now()),type:'track',title,artist:f.get('artist').trim(),album:''};const words=f.get('lyrics').trim();if(words){if(!/[ぁ-ヿ一-龯]/.test(words)){notice('請輸入日文歌詞。');return}if(words.split(/\r?\n/).length>350){notice('每次最多可匯入 350 行。');return}imported[s.id]={text:words};write('imports',imported)}custom[s.id]=s;write('custom',custom);dlg.close();nextHash(songHref(s.id));return}
const s=activeSong;if(!s)return;if(form.id==='importForm'){if(form.dataset.manual==='true'){const t=f.get('title').trim();if(!t)return;custom[s.id]={...s,title:t,artist:f.get('artist').trim()};onlineSongs[s.id]=custom[s.id];write('custom',custom)}else{const text=f.get('lyrics').trim();if(!text||!/[ぁ-ヿ一-龯]/.test(text)){notice('請輸入要練習的日文歌詞。');return}if(text.split(/\r?\n/).length>350){notice('每次最多可匯入 350 行。');return}imported[s.id]={...imported[s.id],text};preferOnline.delete(s.id);sourceMessages[s.id]='';write('imports',imported)}dlg.close();if(route==='sing'&&singSession)singSession.applySheet();else song(s.id,true);return}
const l=currentLines[Number(form.dataset.line)];if(!l)return;const notes=imported[s.id]?.notes||{},val=f.get('note').trim();if(val)notes[l.jp]=val;else delete notes[l.jp];imported[s.id]={...imported[s.id],notes};write('imports',imported);dlg.close();if(route==='sing'&&singSession){resumeAnnotations(s,currentLines);singSession.updateNow()}else song(s.id,true)});
document.addEventListener('change',e=>{if(e.target.dataset.option){const open=[...main.querySelectorAll('.line details')].map(d=>d.open);options[e.target.dataset.option]=e.target.checked;write('options',options);song(activeSong.id,true);main.querySelectorAll('.line details').forEach((d,i)=>{d.open=!!open[i]})}});
document.addEventListener('keydown',e=>{if(e.target.dataset?.region&&['Enter',' '].includes(e.key)){e.preventDefault();location.hash='#map/'+e.target.dataset.region}});
dlg.addEventListener('click',e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close()}if(e.target.closest('a[href^="#"]'))dlg.close()});
document.addEventListener('click',async e=>{if(e.target.closest('.skip')){e.preventDefault();main.focus();return}const el=e.target.closest('button,[data-region]');if(!el)return;const d=el.dataset,s=activeSong;if(d.save){toggleSong(d.save);return}if(d.region){nextHash('#map/'+d.region);return}if(d.book){bookTab=d.book;book();return}if(d.library){nextHash('#library/'+d.library);return}if(d.filter){options.levels=options.levels.includes(d.filter)?options.levels.filter(x=>x!==d.filter):[...options.levels,d.filter];write('options',options);song(s.id,true);return}if(d.word!==undefined){wordDialog(currentWords[+d.word]);return}if(d.bookword!==undefined){wordDialog(savedWords[+d.bookword]);return}if(d.sayline!==undefined){speak(currentLines[+d.sayline].jp);return}if(d.translate!==undefined){const line=currentLines[+d.translate];el.disabled=true;el.textContent='翻譯中…';try{translations[line.jp]=await translateLine(line.jp);if(activeSong?.id===s.id)song(s.id,true)}catch(err){el.disabled=false;el.textContent='重試翻譯';notice(err.message.startsWith('這一行')?err.message:'翻譯服務暫時無法使用，可寫下自己的句意。')}return}if(d.noteline!==undefined){const l=currentLines[+d.noteline];dialog('寫下這一句的意思',`<p lang="ja">${esc(l.jp)}</p><form id="noteForm" data-line="${d.noteline}"><label class="input-label" for="myNote">我的中文句意</label><textarea name="note" id="myNote" maxlength="650">${esc(imported[s.id]?.notes?.[l.jp]||'')}</textarea><button class="primary space">儲存句意</button></form>`);return}
switch(d.action){case 'close':dlg.close();break;case 'history':showHistory();break;case 'about':about();break;case 'moreSearch':search(routeArg);break;case 'import':openImport(s);break;case 'editSong':openImport(s,true);break;case 'onlineLyrics':loadOnline(el);break;case 'useImport':preferOnline.delete(s.id);song(s.id,true);break;case 'playlistSync':syncYoutubePlaylist(d.playlist);break;case 'playlistDelete':deleteYoutubePlaylist(d.playlist);break;case 'playlistApprove':approvePlaylistItem(d.playlist,d.video);break;case 'quiz':startQuiz();break;case 'quizFlip':quiz.revealed=true;quizView();break;case 'quizKnown':case 'quizMiss':if(d.action==='quizKnown')quiz.known++;else quiz.again.push(quiz.deck[quiz.index]);quiz.index++;quiz.revealed=false;quizView();break;case 'quizAgain':quiz={deck:[...quiz.again],index:0,known:0,again:[],revealed:false};quizView();break;case 'newSong':dialog('建立歌曲筆記',`<form id="newForm"><label class="input-label" for="ownTitle">歌名</label><input class="field" id="ownTitle" name="title" required value="${esc(routeArg)}" maxlength="160"><label class="input-label" for="ownArtist">歌手</label><input class="field" id="ownArtist" name="artist" maxlength="160"><label class="input-label" for="ownLyrics">日文歌詞（可稍後加入）</label><textarea id="ownLyrics" name="lyrics" maxlength="18000"></textarea><button class="primary space">建立筆記</button></form>`);break}});
// Only load optional tools at first use. URLs are a fixed allowlist, never hash input.
const routeAssets=new Map([
  ['games',['games.css','games.js']],
  ['map',['dialects-extra.css','dialects.js','dialects-extra.js']],
  ['playlists',['playlist-match.js']]
]);
const filesInUse=new Map();
function routeFile(file){
  if(filesInUse.has(file))return filesInUse.get(file);
  const task=new Promise((resolve,reject)=>{
    const css=file.endsWith('.css');
    const tag=document.createElement(css?'link':'script');
    if(css){tag.rel='stylesheet';tag.href=file}
    else{tag.async=false;tag.src=file}
    tag.onload=()=>resolve();
    tag.onerror=()=>{tag.remove();filesInUse.delete(file);reject(Error(file))};
    document.head.insertBefore(tag,document.querySelector('link[href="studio.css"]'));
  });
  filesInUse.set(file,task);
  return task;
}
async function loadRouteFiles(section){
  const files=routeAssets.get(section);
  if(!files)return;
  // The map extension initializes from its base data at execution time.
  if(section==='map'){
    await Promise.all([routeFile(files[0]),routeFile(files[1]).then(()=>routeFile(files[2]))]);
  }else await Promise.all(files.map(routeFile));
}

let navigation=0;
async function enterRoute(){
  const turn=++navigation,section=location.hash.slice(1).split('/')[0];
  const needsCatalog=['artists','search','library','sing','song','book','playlists','games'].includes(section);
  const base=loadCatalog();
  if(needsCatalog&&!indexedTracks.length&&!main.firstElementChild){
    main.innerHTML='<div class="wrap page"><p class="loading">正在開啟曲庫…</p></div>';
  }
  try{
    await Promise.all([needsCatalog?base:null,loadRouteFiles(section)]);
  }catch{
    if(turn!==navigation)return;
    currentList?.remember();currentList=null;
    stopSing();window.OtohaGames?.leave();searchGeneration++;
    main.innerHTML='<div class="wrap page"><p role="status">這個頁面暫時無法載入。</p><button class="outline" id="retryPage">重試</button>　<a href="#home">探索音樂</a></div>';
    $('#retryPage').onclick=enterRoute;
    return;
  }
  if(turn===navigation)renderRoute();
}
window.addEventListener('hashchange',enterRoute);enterRoute();
