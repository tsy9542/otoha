'use strict';

// Both formats replay the opening draw and votes, so going back is lossless.
(() => {
  function maxRounds(n){
    let limit=0;
    for(let width=1;width<n;width*=2)
      for(let i=0;i+width<n;i+=2*width)limit+=Math.min(2*width,n-i)-1;
    return limit;
  }
  // Each sorted list consists of rank groups. Tied songs advance together.
  function sortBoard(ids,votes){
    let lists=ids.map(id=>[[id]]),index=0,limit=maxRounds(ids.length);
    const log=[];
    while(lists.length>1){
      const next=[];
      for(let j=0;j<lists.length;j+=2){
        const a=lists[j],b=lists[j+1],out=[];
        if(!b){next.push(a);continue}
        let x=0,y=0;
        const start=index,capacity=a.flat().length+b.flat().length-1;
        while(x<a.length&&y<b.length){
          const pair=[a[x][0],b[y][0]];
          if(index===votes.length){
            return {pair,groups:[a[x],b[y]],log,limit:limit-capacity+index-start+a.length-x+b.length-y-1};
          }
          const vote=votes[index++];
          log.push({pair,winner:pair[vote]||null,label:'第 '+index+' 場'});
          if(vote===2)out.push(a[x++].concat(b[y++]));
          else out.push(vote===0?a[x++]:b[y++]);
        }
        limit-=capacity-(index-start);
        next.push(out.concat(a.slice(x),b.slice(y)));
      }
      lists=next;
    }
    return {ranks:lists[0],log,used:index};
  }
  const stage=n=>n===2?'決賽':n===4?'四強賽':n===8?'八強賽':n+' 強賽';
  function cupBoard(ids,votes){
    let field=ids.slice(),index=0;
    const log=[],eliminated=[];
    while(field.length>1){
      // Give byes only in the first round, leaving a power-of-two bracket.
      const width=2**Math.ceil(Math.log2(field.length));
      const games=field.length-width/2,losers=[],next=[],label=stage(width);
      for(let j=0;j<games;j++){
        const pair=field.slice(j*2,j*2+2);
        if(index===votes.length)return {
          pair,log,label,position:j+1,games,limit:ids.length-1,
          remaining:field.slice(j*2+2,games*2),byes:field.slice(games*2)
        };
        const choice=votes[index++],winner=pair[choice];
        next.push(winner);losers.push(pair[1-choice]);
        log.push({pair,winner,label});
      }
      eliminated.unshift(losers);
      field=next.concat(field.slice(games*2));
    }
    return {ranks:[field,...eliminated],log,used:index};
  }
  const replay=d=>(d.mode==='cup'?cupBoard:sortBoard)(d.ids,d.votes);
  function shuffle(items){
    const a=items.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const modeName=m=>m==='cup'?'快速淘汰賽':'完整愛曲榜';
  const artistBy=id=>artistData.find(a=>a.id===id);
  const song=id=>tracks.find(t=>t.id===id);
  const title=id=>esc(song(id)?.title||'');
  const btn=(action,text,cls='',attrs='')=>`<button type="button" data-gm="${action}" class="${cls}" ${attrs}>${text}</button>`;
  const data=id=>`data-id="${esc(id)}"`;
  const pressed=on=>`aria-pressed="${!!on}"`;
  const recordKey=()=> 'games.duel.'+artist.id;
  const lastKey=()=> 'games.order.'+artist.id;
  const historyKey=()=> 'games.results.'+artist.id;
  const media=t=>[...new Set([t.video,verifiedAudio(t)].filter(v=>typeof v==='string'&&/^[\w-]{11}$/.test(v)))];
  const thumb=t=>{
    const video=media(t)[0];
    return `<span class="gm-art">${ic('disc',34)}${video?`<img src="https://i.ytimg.com/vi/${video}/hqdefault.jpg" alt="" loading="lazy">`:''}</span>`;
  };
  const heart=`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 21 3.8 13C-2 6.3 6 0 12 6.7 18 0 26 6.3 20.2 13Z"/></svg>`;
  // Both square sleeves come from one day/night print. The records use the home logo's grooves.
  function records(){
    const sleeve=(side)=>{
      const day=side==='day';
      const x=day?123:303;
      return `<g class="gm-${side}" transform="translate(${x} 67) rotate(${day?-7:7})">
        <g transform="translate(${day?-58:58} 0) scale(.67)">
          <g class="gm-vinyl">${studioVinyl()}</g>
        </g>
        <g class="gm-sleeve">
          <rect x="-54" y="-54" width="108" height="108" fill="${day?'#e9cc9f':'#3b566e'}"/>
          <svg x="-54" y="-54" width="108" height="108" viewBox="${day?0:100} 0 100 100" overflow="hidden">
            <image href="art/duel-sleeves.webp" width="200" height="100"/>
          </svg>
          <rect x="-53.65" y="-53.65" width="107.3" height="107.3" stroke="#303634" stroke-opacity=".16" stroke-width=".7"/>
        </g>
      </g>`;
    };
    return `<svg class="gm-records" viewBox="0 0 426 134" aria-hidden="true" fill="none">
      ${sleeve('day')}
      <text x="213" y="73" text-anchor="middle" fill="currentColor">vs.</text>
      <path d="M197 82Q214 76 231 77Q211 79 197 82Z" fill="var(--signal)"/>
      ${sleeve('night')}
    </svg>`;
  }
  let artist,tracks=[],playable=[],mode='cup',draft=[],match,board,view='',lock=false,transition,shared=false;
  function leave(){
    clearTimeout(transition);lock=false;view='';match=null;board=null;
    dlg.querySelector('.gm-player')?.remove();
  }
  function render(body,scroll=false){
    main.innerHTML=`<div class="wrap page gm">${body}</div>`;
    if(scroll)window.scrollTo(0,0);
  }
  function selectTracks(){
    const seen=new Set(),seenVideo=new Set(),baseTitles=new Set();
    tracks=allJPTracks().filter(t=>{
      if(artistOf(t.artist)!==artist)return false;
      const k=norm(t.title);
      if(!k||seen.has(k)||/\b(instrumental|karaoke)\b|カラオケ|オフボーカル/i.test(t.title))return false;
      seen.add(k);return true;
    });
    playable=tracks.filter(t=>{
      const v=media(t)[0],key=norm(t.title.replace(/\s*[(（](?:feat\.|.*?edit|.*?ver\.?|acapella|ballad|demo|.*?version).*$/i,''));
      if(!v||seenVideo.has(v)||baseTitles.has(key)||/\b(live|remix|acoustic)\b/i.test(t.title))return false;
      seenVideo.add(v);baseTitles.add(key);return true;
    });
  }
  const validIds=ids=>Array.isArray(ids)&&ids.length>=2&&ids.length<=32&&new Set(ids).size===ids.length&&ids.every(id=>!!song(id));
  function restore(obj,complete=false){
    if(!validIds(obj?.ids)||!Array.isArray(obj.votes))return null;
    const mode=obj.mode??'sort'; // Earlier sessions always used merge sort.
    if(!['cup','sort'].includes(mode)||obj.votes.length>maxRounds(obj.ids.length)||
      !obj.votes.every(v=>v===0||v===1||mode==='sort'&&v===2))return null;
    const d={mode,ids:obj.ids.slice(),votes:obj.votes.slice(),date:obj.date,uid:obj.uid};
    const result=replay(d);
    return (complete?result.used===obj.votes.length:!!result.pair)?d:null;
  }
  function recent(){
    const list=read(historyKey(),[]);
    return Array.isArray(list)?list.map(x=>restore(x,true)).filter(Boolean).slice(0,8):[];
  }
  function draw(n){
    shared=false;
    draft=shuffle(playable).concat(shuffle(tracks.filter(t=>!playable.includes(t)))).slice(0,n).map(t=>t.id);
  }
  function open(path){
    leave();
    const [page,id,format,ids]=path.split('/');
    artist=artistBy(id)||artistBy(read('games.artist','natori'))||artistData[0];
    write('games.artist',artist.id);
    selectTracks();
    mode=read('games.format','cup')==='sort'?'sort':'cup';
    draw(8);
    if(page==='play'){
      const list=ids?.split('~');
      if(artist.id===id&&validIds(list)&&['cup','sort'].includes(format)){
        shared=true;mode=format;draft=list;
      }else notice('這個挑戰連結已失效，請重新選曲。');
    }
    setup();
  }
  const search=(name)=>`<label class="gm-search">${ic('search',19)}<input type="search" autocomplete="off" aria-label="${name}" placeholder="${name}" id="gm-find"></label>`;
  function artistDialog(){
    dialog('選擇歌手',search('搜尋歌手、羅馬拼音或別名')+'<div class="gm-picker" id="gm-list"></div>');
    const input=$('#gm-find');
    function filter(){
      const q=artistSearchKey(input.value);
      const found=artistData.filter(a=>[a.name,a.latin,...a.aliases].some(s=>artistSearchKey(s).includes(q)));
      $('#gm-list').innerHTML=found.map(a=>btn('select',`<strong>${esc(a.name)}</strong><small>${esc(a.latin)}</small>${artist===a?ic('check'):''}`,'gm-person',data(a.id))).join('')||'<p>找不到歌手，試試其他寫法。</p>';
    }
    input.oninput=filter;filter();input.focus();
  }
  const option=(action,id,label,on,cls='')=>btn(action,label,cls,data(id)+' '+pressed(on));
  const formatInfo=()=>mode==='cup'?`共 ${draft.length-1} 場，每場勝者晉級。`:`最多 ${maxRounds(draft.length)} 場，可選並列。`;
  const listen=(id,label='試聽')=>media(song(id)).length?btn('preview',ic('play',16)+label,'gm-listen',data(id)+` aria-label="試聽 ${title(id)}"`):`<a class="gm-listen" href="${songHref(id)}" aria-label="查看 ${title(id)}">${ic('book',16)} 歌曲頁</a>`;
  function setup(scroll=false){
    leave();view='setup';
    const progress=restore(read(recordKey(),null));
    const hasResults=recent().length||validIds(read(lastKey(),null));
    const presets=['natori','kitani','yonezu','kaze','otoda','tuki'].map(artistBy).filter(Boolean);
    const count=draft.length;
    const resume=progress?`<div class="gm-resume"><div><strong>${esc(artist.name)} · ${modeName(progress.mode)}</strong><p>上次選了 ${progress.ids.length} 首，已完成 ${progress.votes.length} 場。</p></div>${btn('resume','繼續上次對決','outline')}</div>`:'';
    render(`<header class="gm-intro">
        <div>
          <div class="gm-title"><h1>愛曲對決</h1>${hasResults?btn('history',ic('history',17)+' 我的愛曲榜','gm-link'):''}</div>
          <p>每回合選出更喜歡的那首歌，排出你的愛曲榜。</p>
        </div>
        ${records()}
      </header>
      ${resume}
      <div class="gm-setup">
        <section class="gm-controls">
          <div><h2>選擇歌手</h2>
            ${btn('artist',ic('search',20)+`<strong>${esc(artist.name)}</strong><span>${tracks.length} 首</span>`+ic('more',18),'gm-artist','aria-label="選擇歌手，目前是'+esc(artist.name)+'"')}
            <div class="gm-quick">${presets.filter(a=>a!==artist).slice(0,4).map(a=>btn('select',esc(a.name),'',data(a.id))).join('')}</div>
          </div>
          <div><h2>對決方式</h2><div class="gm-modes" role="group" aria-label="對決方式">${['cup','sort'].map((m,i)=>option('mode',m,`<strong>${modeName(m)}</strong><small>${i?'排出每首歌的名次':'一路選出冠軍曲'}</small>`,m===mode)).join('')}</div></div>
          <div><h2>參賽首數</h2><div class="gm-sizes" role="group" aria-label="參賽首數">${[4,8,16,32].filter(n=>n<=tracks.length).map(n=>option('size',n,n+' 首',count===n)).join('')}${![4,8,16,32].includes(count)?option('size',count,count+' 首',true):''}</div></div>
          <div class="gm-start"><p>${shared?'好友挑戰 · 同一組對戰順序。':formatInfo()}${mode==='cup'&&count>2&&(count&(count-1))?' 首輪部分歌曲輪空。':''}</p>
          ${btn('begin',(shared?'接受挑戰':'開始對決')+studioArrow(),'primary gm-primary',count<2?'disabled':'')}</div>
        </section>
        <section class="gm-sheet">
          <div class="gm-bar gm-list-head">
            <h2>參賽曲目 <span>${count} 首</span></h2>
            <div class="gm-list-actions">
              ${btn('custom',ic('sliders',17)+' 自己選歌','gm-link')}
              ${btn('draw',ic('shuffle',17)+' 重新抽歌','gm-link')}
            </div>
          </div>
          <div class="gm-setlist" tabindex="0" aria-label="參賽曲目清單">${draft.map((id,i)=>`<div class="gm-row"><span class="gm-num">${String(i+1).padStart(2,'0')}</span>${thumb(song(id))}<div><strong lang="ja">${title(id)}</strong><small>${esc(song(id).album&&song(id).album!==song(id).title?song(id).album:artist.name)}</small></div>${listen(id)}</div>`).join('')}</div>
        </section>
      </div>`,scroll);
  }
  function customize(){
    const picks=new Set(draft);
    const liked=tracks.filter(t=>savedSongs.includes(t.id));
    dialog('自己選歌',`${search('搜尋歌名或專輯')}
      <div class="gm-bar"><strong id="gm-count" aria-live="polite"></strong>
        <button class="gm-link" id="gm-liked" aria-pressed="false" ${liked.length?'':'disabled'}>只看收藏 (${liked.length})</button>
        <button class="gm-link" id="gm-clear">清空</button></div>
      <div class="gm-picker" id="gm-list"></div>
      <button class="primary gm-primary" id="gm-confirm">套用曲目</button>`);
    const input=$('#gm-find'),list=$('#gm-list'),ok=$('#gm-confirm'),saved=$('#gm-liked');
    let onlyLiked=false;
    function update(){
      $('#gm-count').textContent=`已選 ${picks.size} / 32 首`;
      ok.textContent=picks.size>=2?`套用 ${picks.size} 首`:'至少選 2 首';
      ok.disabled=picks.size<2;
      for(const box of list.querySelectorAll('input'))box.disabled=!box.checked&&picks.size>=32;
    }
    function filter(){
      const q=artistSearchKey(input.value);
      const items=(onlyLiked?liked:tracks).filter(t=>[t.title,t.album,...(t.titleAliases||[])].some(s=>artistSearchKey(s).includes(q)));
      list.innerHTML=items.map(t=>`<div class="gm-choice"><label><input type="checkbox" value="${esc(t.id)}" ${picks.has(t.id)?'checked':''}><span>${esc(t.title)}<small>${esc(t.album||t.artist)}</small></span></label>${media(t).length?'':ic('book',17)}</div>`).join('')||'<p>找不到歌曲，試試其他關鍵字。</p>';
      update();
    }
    list.onchange=e=>{const el=e.target;if(el.checked)picks.add(el.value);else picks.delete(el.value);update()};
    saved.onclick=()=>{onlyLiked=!onlyLiked;saved.setAttribute('aria-pressed',String(onlyLiked));filter()};
    $('#gm-clear').onclick=()=>{picks.clear();filter()};
    input.oninput=filter;
    ok.onclick=()=>{if(validIds([...picks])){draft=[...picks];shared=false;dlg.close();setup()}};
    filter();input.focus();
  }
  function begin(){
    const ids=shared?draft.slice():shuffle(draft);
    if(!validIds(ids))return;
    match={ids,mode,votes:[],uid:Date.now()};shared=false;
    play(true);
  }
  function save(){
    if(!write(recordKey(),match)&&!match.warned){
      match.warned=true;notice('無法儲存進度，請在這個分頁完成。');
    }
  }
  function play(scroll=false){
    view='match';lock=false;
    board=replay(match);
    if(board.ranks){results(true);return}
    save();
    const n=match.votes.length,limit=board.limit,cup=match.mode==='cup';
    const label=cup?board.label+(board.games>1?' · 第 '+board.position+' 組':''):'第 '+(n+1)+' 場';
    const prompt=cup&&board.games===1&&limit===n+1?'選出你的冠軍曲':'你比較喜歡哪一首？';
    render(`<section class="gm-stage"><div class="gm-bar"><h1>愛曲對決</h1>${btn('pause','儲存並離開','gm-link')}</div>
      <div class="gm-bar gm-stats"><strong>${esc(artist.name)}　·　${label}</strong>${btn('log',ic('list',17)+(cup?'查看賽程':'對決紀錄'),'gm-link')}</div>
      <div class="gm-meter" role="progressbar" aria-label="已完成場次" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${limit}"><i style="width:${n/limit*100}%"></i></div>
      <div class="gm-bar gm-counts"><span>${modeName(match.mode)} · ${match.ids.length} 首</span><span>${cup?`第 ${n+1} / ${limit} 場`:`已完成 ${n} 場，最多還有 ${limit-n} 場`}</span></div>
      <h2 class="gm-prompt" aria-live="polite">${prompt}</h2>
      <div class="gm-match">${board.pair.map((id,i)=>{
        const t=song(id),group=board.groups?.[i]||[id];
        const extra=group.length>1?`<small>與 ${group.slice(1).map(title).join('、')} 並列</small>`:'';
        return `<article><button class="gm-song" data-gm="vote" ${data(i)} aria-label="選擇 ${title(id)}">${thumb(t)}
          <div><strong lang="ja">${title(id)}</strong>${extra}<small>${esc(t.album||artist.name)}</small></div>
          <span class="gm-pick">${heart}選這首</span></button>${listen(id)}</article>`;
      }).join('')}<b aria-hidden="true">VS</b></div>
      <div class="gm-bar gm-tools">${btn('undo',ic('history',18)+' 回上一步','outline',n?'':'disabled')}
      ${cup?'':btn('vote','兩首並列','outline',data(2))}
      <small class="gm-keys">按 1 或 2 選歌 · Z 復原</small></div></section>`,scroll);
  }
  function vote(side){
    if(lock||view!=='match'||![0,1,2].includes(side)||(side===2&&match.mode!=='sort'))return;
    lock=true;
    const articles=main.querySelectorAll('.gm-match article');
    articles.forEach((el,i)=>el.classList.add(side===2||side===i?'gm-won':'gm-lost'));
    match.votes.push(side);
    // Save the final pick too, even if the page closes during the transition.
    const result=replay(match);
    if(result.ranks){board=result;persistResult()}
    else save();
    transition=setTimeout(()=>play(),window.matchMedia('(prefers-reduced-motion:reduce)').matches?80:300);
  }
  function undo(){
    if(lock||!match?.votes.length)return;
    if(view==='result'){
      const older=recent().filter(x=>x.uid!==match.uid);
      write(historyKey(),older);
      write(lastKey(),older.length?replay(older[0]).ranks.flat():null);
    }
    match.votes.pop();play(view==='result');
  }
  function showLog(){
    const cup=match.mode==='cup';
    const line=(pair,winner)=>`<div class="gm-log">${pair.map(id=>`<span class="${winner===id?'gm-highlight':''}">${winner===id?ic('check',16):''} ${title(id)}</span>`).join('<b>VS</b>')}</div>`;
    let label='';
    const past=board.log.map(row=>{
      const header=!cup||label!==row.label?`<h3>${row.label}${!row.winner?' · 並列':''}</h3>`:'';
      label=row.label;return header+line(row.pair,row.winner);
    }).join('');
    const upcoming=[];
    for(let i=0;i<board.remaining?.length;i+=2)upcoming.push(line(board.remaining.slice(i,i+2)));
    dialog(cup?'對決賽程':'對決紀錄',`<div class="gm-logbook">${board.pair?`<h3>進行中 · ${cup?board.label:'第 '+(board.log.length+1)+' 場'}</h3>${line(board.pair)}
      ${upcoming.length?'<h3>本輪接下來</h3>'+upcoming.join(''):''}
      ${board.byes?.length?'<p>本輪輪空　'+board.byes.map(title).join('、')+'</p>':''}`:''}
      ${past?'<h2>已完成</h2>'+past:''}</div>`);
  }
  function preview(id,index=0){
    const track=song(id);
    if(!track)return;
    const sources=media(track),source=sources[index];if(!source)return;
    const other=view==='match'?board.pair.find(x=>x!==id):null;
    dialog(track.title,`<div class="gm-player"><iframe title="${title(id)} 官方影片" src="https://www.youtube.com/embed/${source}?autoplay=1&amp;playsinline=1&amp;rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe></div>
      <div class="gm-actions">${other&&media(song(other)).length?btn('preview','換聽另一首','outline',data(other)):''}
      ${sources.length>1?btn('source','切換音源','gm-link',data(id)+' data-index="'+(1-index)+'"'):''}
      ${external('https://www.youtube.com/watch?v='+source,'在 YouTube 開啟')}<button class="primary" data-action="close">返回</button></div>`);
    const frame=dlg.querySelector('iframe');
    dlg.addEventListener('close',()=>frame.remove(),{once:true});
  }

  function persistResult(){
    match.date=Date.now();
    const saved=write(historyKey(),[match,...recent().filter(x=>x.uid!==match.uid)].slice(0,8));
    const backup=write(lastKey(),board.ranks.flat());
    if(saved||backup)write(recordKey(),null);
    if(!saved)notice('瀏覽器儲存空間不足，建議下載榜單。');
  }
  function history(){
    const rows=recent();
    if(!rows.length){
      const ids=read(lastKey(),null);
      if(!validIds(ids))return;
      match={mode:'sort',ids,votes:[],legacy:true};board={ranks:ids.map(x=>[x]),log:[]};
      return results(false);
    }
    dialog(artist.name+' 的愛曲榜',`<div class="gm-picker">${rows.map((row,i)=>{
      const first=replay(row).ranks[0];
      return btn('saved',`${thumb(song(first[0]))}<div><strong>${first.map(title).join('、')}</strong><small>${modeName(row.mode)} · ${row.ids.length} 首 · ${esc(new Date(row.date).toLocaleDateString('zh-TW'))}</small></div>`,'gm-person',data(i));
    }).join('')}</div>`);
  }
  function rankedRows(){
    const rows=[];
    let rank=1;
    for(const group of board.ranks){
      const name=match.mode==='cup'?(rank===1?'冠軍':rank===2?'亞軍':stage(2**Math.ceil(Math.log2(rank))).replace('賽','')):(group.length>1?'並列 ':'')+rank;
      for(const id of group)rows.push({id,name,rank});
      rank+=group.length;
    }
    return rows;
  }
  const challengeUrl=()=>location.origin+location.pathname+'#games/play/'+artist.id+'/'+match.mode+'/'+match.ids.map(encodeURIComponent).join('~');
  function results(current){
    view='result';lock=false;
    const first=board.ranks[0],cup=match.mode==='cup';
    const wins=board.log.filter(t=>t.winner===first[0]);
    const rows=rankedRows();
    render(`<section class="gm-stage gm-results">
      <div class="gm-bar"><h1>我的愛曲榜</h1>${btn('pause','重新選歌','gm-link')}</div>
      <div class="gm-winner">
        <div class="gm-winner-art">
          <svg aria-hidden="true" viewBox="-78 -78 156 156" fill="none">${studioVinyl()}</svg>
          ${thumb(song(first[0]))}
        </div><div>
        <p>${ic('trophy',19)} ${first.length===1?'冠軍曲':'並列第一'}</p><h2 lang="ja">${first.map(title).join('、')}</h2>
        <p>${esc(artist.name)} · ${modeName(match.mode)} · ${match.ids.length} 首</p>
        <a class="primary" href="${songHref(first[0])}">${ic('headphones',18)} 跟唱冠軍曲</a>
      </div></div>
      ${cup?`<details class="gm-road"><summary>冠軍之路 · 連贏 ${wins.length} 場</summary>${wins.map(row=>`<p>${row.label}　勝過〈${title(row.pair.find(id=>id!==first[0]))}〉</p>`).join('')}</details>`:''}
      <div class="gm-actions">${btn('image','下載榜單圖','primary gm-primary')}${btn('copy','複製排名','outline')}${!match.legacy?btn('invite','邀朋友玩同一組歌','outline'):''}</div>
      <div class="gm-sheet">
        <div class="gm-bar"><h2>${cup?'晉級結果':'完整排名'}</h2>${match.legacy?'':btn('log',ic('list',17)+' 對決紀錄','gm-link')}</div>
        ${cup&&rows.length>3?'<small>同一輪淘汰的歌曲並列，依出場順序顯示。</small>':''}
        <ol class="gm-ranking">${rows.map(({id,name,rank})=>`<li class="gm-row"><b class="${rank===1?'gm-gold':''}">${name}</b>${thumb(song(id))}<strong lang="ja">${title(id)}</strong>
          <a class="gm-link" href="${songHref(id)}" aria-label="跟唱 ${title(id)}">跟唱</a></li>`).join('')}</ol>
      </div>
      <div class="gm-actions">${btn('again',ic('refresh',18)+' 再玩這組歌','outline')}${btn('pause','換歌手或曲目','outline')}${current?btn('undo','回上一步','gm-link'):''}</div>
    </section>`,true);
  }
  function inviteFriends(){
    const url=challengeUrl();
    dialog('邀朋友玩同一組歌',`<p>${esc(artist.name)} · ${modeName(match.mode)} · ${match.ids.length} 首</p>
      <p>朋友會拿到相同的首輪配對，連結不含你的投票或排名。</p>
      <textarea class="gm-url" aria-label="挑戰網址" rows="3" readonly>${esc(url)}</textarea>
      <div class="gm-actions"><button id="gm-copy-url" class="primary gm-primary">複製挑戰連結</button>
        <a class="gm-link" href="${esc(url)}" target="_blank" rel="noopener">預覽挑戰 ${ic('external',16)}</a></div>
      <p role="status" id="gm-share-note"></p>`);
    const field=dlg.querySelector('textarea'),note=$('#gm-share-note');
    field.onfocus=()=>field.select();
    $('#gm-copy-url').onclick=async()=>{
      field.select();
      try{await navigator.clipboard.writeText(url);note.textContent='已複製挑戰連結。'}
      catch{note.textContent='請長按上方網址，或按 Ctrl / ⌘ + C 複製。'}
    };
  }
  async function copyRanking(){
    const message=[artist.name+' ｜ 我的愛曲榜',...rankedRows().map(x=>x.name+'　'+song(x.id).title),'音葉 OTOHA'].join('\n');
    try{await navigator.clipboard.writeText(message);notice('已複製完整排名。')}
    catch{dialog('複製內容',`<textarea aria-label="分享文字" readonly class="field" rows="8">${esc(message)}</textarea>`);dlg.querySelector('textarea').select()}
  }
  // Draw the poster locally. External thumbnails would taint the export canvas.
  function poster(){
    const rows=rankedRows(),canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=Math.max(1200,475+rows.length*96+130);
    const ctx=canvas.getContext('2d'),h=canvas.height;
    const label=(message,x,y,size,max,color='#283348',weight=700)=>{
      ctx.fillStyle=color;
      for(;;){
        ctx.font=weight+' '+size+'px "Oto Sans","Noto Sans TC",sans-serif';
        if(ctx.measureText(message).width<=max||size<=26)break;
        size-=2;
      }
      ctx.fillText(message,x,y,max);
    };
    const disk=(x,y,r,color)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
    };
    ctx.fillStyle='#faf9f6';ctx.fillRect(0,0,1080,h);
    ctx.fillStyle='#708b7f';ctx.fillRect(64,395,950,3);
    disk(893,48,212,'#303634');
    for(let r=197;r>74;r-=11){ctx.beginPath();ctx.arc(893,48,r,0,2*Math.PI);ctx.strokeStyle='#64716a';ctx.lineWidth=3;ctx.stroke()}
    disk(893,48,72,'#b16c5c');disk(893,48,11,'#fffaf1');
    label('音葉  OTOHA    /    我的愛曲榜',65,98,35,565,'#425f55');
    label(artist.name,65,228,78,606);
    label(modeName(match.mode)+'   ·   '+rows.length+' 首',68,334,35,920,'#465f56');
    rows.forEach(({name,id,rank},i)=>{
      const y=483+i*96;
      ctx.fillStyle='#dadcd6';ctx.fillRect(64,y+34,950,2);
      label(name,66,y,32,165,rank===1?'#58756a':'#58718d');
      label(song(id).title,253,y,42,761,rank===1?'#425f55':'#303634');
    });
    label('J-POP     /     愛曲對決',67,h-72,32,520,'#58718d');
    label('OTOHA',852,h-72,36,160);
    canvas.toBlob(blob=>{
      if(!blob){notice('無法產生圖片，請改用複製排名。');return}
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download='OTOHA-'+artist.id+'.png';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    },'image/png');
  }
  function requestStart(){
    const previous=restore(read(recordKey(),null));
    if(previous?.votes.length){
      dialog('開始新對決？',`<p>將取代這位歌手未完成的對決，已完成的榜單會保留。</p><div class="gm-actions"><button class="outline" data-action="close">取消</button>${btn('replace','開始新對決','primary gm-primary')}</div>`);
    }else begin();
  }
  document.addEventListener('keydown',e=>{
    if(dlg.open||view!=='match'||e.repeat||e.ctrlKey||e.altKey||e.metaKey||lock)return;
    if(['1','2','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();vote(['1','ArrowLeft'].includes(e.key)?0:1)}
    if(e.key.toLowerCase()==='z')undo();
  });
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-gm]');
    if(!button||!view||lock)return;
    const {gm,id,index}=button.dataset;
    switch(gm){
      case 'artist':artistDialog();break;
      case 'select':{
        dlg.close();if(artist.id===id||!artistBy(id))return;
        location.hash='#games/duel/'+id;break;
      }
      case 'size':draw(+id);setup();break;
      case 'mode':if(mode!==id){mode=id;shared=false;write('games.format',id);setup()}break;
      case 'draw':draw(draft.length);setup();break;
      case 'custom':customize();break;
      case 'preview':preview(id);break;
      case 'source':preview(id,+index);break;
      case 'begin':requestStart();break;
      case 'replace':dlg.close();begin();break;
      case 'resume':{
        match=restore(read(recordKey(),null));
        if(!match){notice('進度已更新，請重新選歌。');setup();break}
        mode=match.mode;draft=match.ids.slice();shared=false;play(true);break;
      }
      case 'vote':vote(+id);break;
      case 'undo':undo();break;
      case 'pause':setup(true);break;
      case 'log':showLog();break;
      case 'history':history();break;
      case 'saved':{
        dlg.close();match=recent()[+id];
        if(!match){setup();break}
        board=replay(match);results(false);break;
      }
      case 'again':draft=match.ids.slice();mode=match.mode;shared=true;requestStart();break;
      case 'image':poster();break;
      case 'copy':copyRanking();break;
      case 'invite':inviteFriends();break;
    }
  });
  document.addEventListener('error',e=>{
    if(e.target?.matches?.('.gm-art img'))e.target.remove();
  },true);
  window.OtohaGames={open,leave};
})();
