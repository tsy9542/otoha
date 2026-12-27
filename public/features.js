'use strict';

const readingsCache=new Map();
let annotationPass=0;
let deviceTranslationReady=false;
function modeNav(s,mode){
  return `<nav class="song-modes" aria-label="學習模式"><a href="#sing/${encodeURIComponent(s.id)}" ${mode==='sing'?'aria-current="page"':''}>${ic('headphones',17)} 跟唱模式</a><a href="#song/${encodeURIComponent(s.id)}" ${mode==='song'?'aria-current="page"':''}>${ic('book',17)} 逐句精讀</a></nav>`;
}
function companionOptions(){
  const context=window.otohaDeviceTranslationContext?.();
  const standalone=external(new URL(location.hash,location.origin).href,'在新分頁啟用裝置翻譯');
  const translation=context==='embedded'?standalone:context==='supported'?
    `<button type="button" class="text-btn" data-device-translation ${deviceTranslationReady?'disabled':''}>${deviceTranslationReady?'已啟用裝置翻譯':'啟用裝置翻譯'}</button><span class="small" data-device-status role="status"></span>`:'';
  return `<label class="ctrl-label"><input type="checkbox" data-pref="meaning" ${options.meaning?'checked':''}>中文翻譯</label><label class="ctrl-label"><input type="checkbox" data-pref="romaji" ${options.romaji?'checked':''}>羅馬拼音</label><label class="ctrl-label"><input type="checkbox" data-pref="localTranslation" ${options.localTranslation?'checked':''}>僅用本機翻譯</label>${translation}<button type="button" class="text-btn" data-import-translation>匯入對照譯文</button>`;
}
function editorialMeaning(s,l){return imported[s.id]?.notes?.[l.jp]||l.zh||'';}
function lineExtras(s,l,i){
  const text=editorialMeaning(s,l)||translations[l.jp]||'';
  return `<div class="romaji" data-romaji="${i}" lang="ja-Latn" ${options.romaji?'':'hidden'}>${esc(readingsCache.get(l.jp)||'讀音載入中…')}</div>
    <div class="lyric-translation" data-zh="${i}" ${options.meaning?'':'hidden'}>${esc(text||'翻譯載入中…')}</div>`;
}
function notesFor(s,lines,i){
  try {return window.otohaStudyNotes?.(lines[i],lines[i-1],lines[i+1],s.id,i)||[];}
  catch {return [];} // Keep the lyric, translation and dictionary usable for an unrecognized form.
}
function noteDetails(s,lines,i) {
  const l=lines[i], notes=notesFor(s,lines,i);
  const example=(jp,zh)=>options.examples&&jp?`<div class="example" lang="ja">${esc(jp)}<span lang="zh-Hant">${esc(zh||'')}</span></div>`:'';
  const includeBase=l.grammar&&!notes.some(n=>n.body===l.grammar||l.grammar.includes(n.title)&&l.grammar.includes(n.body));

  return `<details class="lyric-notes"><summary>學習筆記${notes.length||includeBase?' · '+(notes.length+(includeBase?1:0)):''}</summary>
    ${includeBase?`<div class="study-note"><b>文法</b><p>${esc(l.grammar)}</p>${example(l.ex,l.exZh)}</div>`:''}
    ${notes.map(n=>`<div class="study-note"><small>${esc(n.kind)}</small><strong>${esc(n.title)}</strong><p>${esc(n.body)}</p>${example(n.ex,n.exZh)}</div>`).join('')}<div class="token-detail"><button class="text-btn" data-tokenize="${i}">逐詞看讀音、原形與詞性</button><div class="token-result"></div></div></details>`;
}
function drawLines(s,lines,mode){
  return lines.map((l,i)=>{
    const marked=markLine(l,w=>currentWords.push(w)-1);
    if(mode==='sing')return `<article class="sing-line" data-i="${i}"><button class="sing-time" data-jump="${i}" aria-label="選取第 ${i+1} 句">${Number.isFinite(l.t)?cueClock(l.t):i+1}</button><div><div class="sing-jp" lang="ja">${marked}</div>${lineExtras(s,l,i)}${noteDetails(s,lines,i)}<button class="text-btn" data-noteline="${i}">編輯這句的中文譯文</button></div></article>`;
    return `<article class="line"><div class="line-top"><div class="lyric" lang="ja">${marked}</div><button class="iconbtn" data-sayline="${i}" aria-label="朗讀第 ${i+1} 句">${ic('volume',16)}</button></div>${lineExtras(s,l,i)}${noteDetails(s,lines,i)}${!s.lines?`<button class="text-btn" data-noteline="${i}">寫下自己的句意</button>`:''}</article>`;
  }).join('');
}
function keepAnnotationPosition(change,node){
  if(singSession)singSession.keepVerse(change,node);else change();
}
function companionNodes(selector,visible){
  const nodes=main.querySelectorAll(selector),hidden=!visible;
  nodes.forEach(n=>{if(n.hidden!==hidden)n.hidden=hidden});
  return nodes;
}
function updateReadings(lines){
  const nodes=companionNodes('[data-romaji]',options.romaji);
  if(!options.romaji||!window.otohaRomanizeLines||!nodes.length)return;
  const pending=[...new Set(lines.map(l=>l.jp).filter(x=>!readingsCache.has(x)))];
  const task=pending.length?window.otohaRomanizeLines(pending).then(arr=>pending.forEach((jp,i)=>{if(arr[i])readingsCache.set(jp,arr[i])})):Promise.resolve();
  task.catch(()=>{}).then(()=>{
    if(!options.romaji||!nodes[0].isConnected)return;
    keepAnnotationPosition(()=>{
      nodes.forEach(n=>{
        const text=readingsCache.get(lines[+n.dataset.romaji]?.jp)||'這句暫無可辨識的讀音。';
        if(n.textContent!==text)n.textContent=text;
      });
    });
    singSession?.updateNow();
  });
}
function resumeAnnotations(s,lines,translationOnly=false) {
  const seq=++annotationPass;
  const active=()=>annotationPass===seq&&activeSong?.id===s.id&&currentLines===lines;
  if(!translationOnly)updateReadings(lines);
  const zhNodes=companionNodes('[data-zh]',options.meaning);
  if(!lines.length||!options.meaning||!window.otohaTranslateRows)return;
  const messages={device:'請啟用裝置翻譯，或填寫自己的中文句意',error:'翻譯暫時無法取得',empty:'這句暫無翻譯',quota:'翻譯服務今日額度已用完',offline:'目前離線，暫無譯文'};
  window.otohaTranslateRows(lines,{
    localOnly: Boolean(options.localTranslation),
    priority:()=>singSession?.pendingSeek?.i??singSession?.current,
    getKnown:l=>editorialMeaning(s,l)||translations[l.jp]||'',isActive:()=>active()&&options.meaning,
    onLine:(i,text,kind)=>{
      if(!active())return;
      const node=zhNodes[i],l=lines[i];if(!node||!l)return;
      const known=editorialMeaning(s,l);
      const commit=()=>{
        if(text){
          if(!known)translations[l.jp]=text;
          if(node.textContent!==(known||text))node.textContent=known||text;
          node.classList.toggle('machine',!known);
          node.title=known?'編寫譯文／個人句意':'機器翻譯 · 可在逐句精讀中填寫自己的句意';
        }else node.innerHTML=esc(messages[kind]||'暫無譯文')+' <button class="text-btn" data-retry-trans>重試翻譯</button>';
        if(singSession?.current===i)singSession.updateNow();
      };
      if(kind==='machine'&&!known)keepAnnotationPosition(commit,node);else commit();
    },onStatus:()=>{}
  }).catch(()=>{if(active())zhNodes.forEach(n=>{if(n.textContent==='翻譯載入中…')n.innerHTML='翻譯暫時無法取得 <button class="text-btn" data-retry-trans>重試翻譯</button>'})});
}
function openTranslationImport(song, lines) {
  if (!lines.length) return;
  const original = lines.map(line => line.jp);
  const template = lines.map(line => line.jp + '\t' + editorialMeaning(song, line)).join('\n');
  dialog('匯入本機繁中譯文', `<form id="translationImport">
    <label class="input-label" for="parallelLyrics">每行保留日文原句，以 Tab 分隔繁中譯文</label>
    <p>可從試算表貼上日文、中文兩欄。請使用自譯或獲授權的譯文，留白會保留原有句意。</p>
    <textarea id="parallelLyrics" rows="10" maxlength="250000">${esc(template)}</textarea>
    <p role="status" class="hint" data-import-status></p><button class="primary">儲存在此裝置</button></form>`);
  const form = document.getElementById('translationImport');
  form.onsubmit = event => {
    event.preventDefault();
    const status = form.querySelector('[data-import-status]');
    const rows = form.querySelector('textarea').value.replace(/\r/g, '').replace(/\n+$/, '').split('\n');
    if (activeSong?.id !== song.id || rows.length !== original.length ||
        currentLines.length !== original.length || currentLines.some((line, i) => line.jp !== original[i])) {
      status.textContent = '曲目、版本或行數已改變，請重新開啟並核對。'; return;
    }
    const additions = new Map();
    for (const [index, row] of rows.entries()) {
      const [jp, zh = '', ...extra] = row.split('\t');
      const text = zh.trim();
      if (jp !== original[index] || extra.length || text.length > 650 ||
          (text && additions.has(jp) && additions.get(jp) !== text)) {
        status.textContent = '請核對第 ' + (index + 1) + ' 行的原句與譯文；相同原句請使用同一譯文。'; return;
      }
      if (text) additions.set(jp, text);
    }
    const entry = imported[song.id] || {};
    const notes = {...entry.notes, ...Object.fromEntries(additions)};
    const next = {...imported, [song.id]: {...entry, notes}};
    if (!write('imports', next)) { status.textContent = '裝置儲存空間不足。'; return; }
    imported = next;
    dlg.close();
    resumeAnnotations(song, currentLines);
    singSession?.updateNow();
  };
}
document.addEventListener('click', event => {
  if (activeSong && event.target.closest('[data-import-translation]')) openTranslationImport(activeSong, currentLines);
});
document.addEventListener('change',e=>{
  const pref=e.target.dataset.pref;
  if(!['meaning','romaji','localTranslation'].includes(pref)||!activeSong)return;
  options[pref]=e.target.checked;write('options',options);
  // Switching the reading overlay must not restart or abort an in-flight translation.
  keepAnnotationPosition(()=>{
    if(pref==='romaji')updateReadings(currentLines);
    else resumeAnnotations(activeSong,currentLines,true);
  });
  singSession?.updateNow();
});
document.addEventListener('click',async e=>{
  if(e.target.closest('[data-retry-trans]')&&activeSong)resumeAnnotations(activeSong,currentLines);
  const button=e.target.closest('[data-device-translation]');
  if(!button)return;
  const status=button.parentElement.querySelector('[data-device-status]');
  button.disabled=true;
  status.textContent='正在準備日文與繁中語言包…';
  try{
    await window.otohaEnableDeviceTranslation(progress=>{
      if(status.isConnected && Number.isFinite(progress))status.textContent='下載語言包 '+Math.round(progress*100)+'%';
    });
    deviceTranslationReady=true;
    if(button.isConnected)button.textContent='已啟用裝置翻譯';
    if(status.isConnected)status.textContent='';
    if(activeSong)resumeAnnotations(activeSong,currentLines);
  }catch(error){
    if(button.isConnected)button.disabled=false;
    if(!status.isConnected)return;
    if(error.kind==='embedded'){
      status.innerHTML=external(new URL(location.hash,location.origin).href,'在新分頁啟用裝置翻譯');
      return;
    }
    if(error.kind==='retry-converted')button.textContent='改用備援語言包';
    const messages={
      'retry-converted':'直譯語言包未能載入。點一下可改用備援語言包，輸出仍為繁中。',
      'activation':'瀏覽器需要再次點選，才能啟動語言包下載。',
      'language':'此瀏覽器目前未提供可用的日文到中文語言組合。',
      'offline-setup':'首次安裝需要網路。重新連線後可再試。',
      'converter':'繁中轉換檔暫時無法載入，請重試。',
      'unsupported':'此瀏覽器未提供裝置翻譯。'
    };
    status.textContent=messages[error.kind]||'瀏覽器未能載入語言包。網路恢復後可再試，現在仍可用線上翻譯。';
  }
});


const partLabels={'名詞':'名詞','動詞':'動詞','形容詞':'形容詞','副詞':'副詞','助詞':'助詞','助動詞':'助動詞','連体詞':'連體詞','接続詞':'連接詞','感動詞':'感嘆詞','接頭詞':'接頭詞','記号':'符號','フィラー':'填充詞','その他':'其他'};
const tokenGlosses=new Map((window.LEXICON||[]).map(w=>[w.base,w.zh]));
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-tokenize]');if(!b)return;
  const idx=+b.dataset.tokenize,line=currentLines[idx];if(!line)return;
  b.disabled=true;const output=b.nextElementSibling;output.textContent='正在分析這句的詞形…';
  try{
    const result=await window.otohaTokenizeLine(line.jp);
    if(!b.isConnected)return;
    const tokens=result.filter(([surface,,pos])=>surface.trim()&&pos!=='記号');
    if(!tokens.length){output.textContent='暫時無法載入詞典，可重試。';return;}
    output.innerHTML=tokens.map(([surface,kana,pos,base])=>{
      const f=base||surface,gloss=tokenGlosses.get(f);
      const reading=kana.replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60));
      return `<div class="morpheme"><strong lang="ja">${esc(surface)}</strong> <small>${esc(reading)} · ${esc(partLabels[pos]||pos)}</small>${surface!==f?`<span>原形　<b lang="ja">${esc(f)}</b></span>`:''}${gloss?`<span>${esc(gloss)}</span>`:''}${external('https://jisho.org/search/'+encodeURIComponent(f),'查字典')}</div>`;
    }).join('');b.hidden=true;
  }catch{if(b.isConnected)output.textContent='詞典暫時無法使用。';}
  finally{b.disabled=false;}
});

