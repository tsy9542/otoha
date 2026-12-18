'use strict';

// The sleeve, artist and bookmark are separate targets, including on touch screens.
function studioArrow(diagonal=false){
  return `<svg aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><path d="${diagonal?'M5 19 19 5M6 5h13v13':'M3 12h18m-8-8 8 8-8 8'}"/></svg>`;
}

function studioVinyl(){
  const grooves=Array.from({length:17},(_,i)=>`<circle r="${28+i*2.55}"/>`).join('');
  return `<circle r="76" fill="currentColor"/>
      <g class="disc-detail">
        <g stroke="var(--paper)" stroke-width=".55" opacity=".32">${grooves}</g>
        <path d="M-70 -9A71 71 0 0 1-37-60M70 9A71 71 0 0 1 37 60M-57-8A58 58 0 0 1-30-49M57 8A58 58 0 0 1 30 49" stroke="var(--paper)" stroke-width="1.4"/>
        <circle r="25" fill="var(--record-label)"/>
        <path d="M-17-6A18 18 0 0 1 16-8" stroke="var(--paper)" stroke-width="1" stroke-dasharray="2 2"/>
        <circle r="4.5" fill="var(--paper)"/>
      </g>`;
}

function studioRecord(){
  // A single set of Bézier curves draws the threads approaching the record.
  const waves=Array.from({length:14},(_,i)=>
    `<path d="M1 ${83+i*1.35} C54 ${82-i*2.7} 75 ${182-i*8.7} 148 ${95-i*1.5} S235 ${15+i*9.3} 323 ${75+i*2.5}"/>`).join('');
  return `<svg class="record-art" viewBox="0 0 460 180" aria-hidden="true" fill="none">
    <g class="threads" stroke="var(--blue)" stroke-width=".85">${waves}</g>
    <path d="M1 105C65 54 103 169 169 85S254 48 333 96" stroke="var(--signal)" stroke-width="1.6"/>
    <circle cx="75" cy="93" r="5.2" fill="var(--signal)"/>
    <g transform="translate(342 89)">
      ${studioVinyl()}
    </g>
    <g stroke="currentColor" stroke-width="2" stroke-linejoin="round">
      <path d="M441 34v49l-39 39" stroke-width="5"/><path d="M441 34v49l-39 39" stroke="var(--paper)"/>
      <circle cx="441" cy="34" r="11" fill="var(--paper)"/><circle cx="441" cy="34" r="5" fill="currentColor"/>
      <path d="m405 112 6 6-14 14-6-6z" fill="var(--paper)"/>
    </g>
  </svg>`;
}

function studioSleeve(song){
  return `<article class="sleeve">
    <a class="sleeve-link" href="${songHref(song.id)}" aria-label="跟唱〈${esc(song.title)}〉">
      <div class="sleeve-art"><img src="${coverPath(song)}" width="480" height="270" alt="">
        <span class="play-cue">${ic('play',19)}</span>
      </div>
      <h3 lang="ja">${esc(song.title)}</h3>
    </a>
    ${saveButton(song,true)}
    <div class="sleeve-artist" lang="ja">${performerLink(song)}</div>
  </article>`;
}

function studioLinks(){
  const profiles=['vaundy','kitani','natori','kaze','yonezu','otoda'].map(id=>artistData.find(a=>a.id===id)).filter(Boolean);
  const japan=Object.entries(shapes).map(([key,d])=>`<path fill="${key==='kinki'?'var(--signal)':'#c9cfc9'}" d="${d}"/>`).join('');
  return `<div class="studio-below">
    <section aria-labelledby="artists-title">
      <div class="studio-head"><h2 id="artists-title">推薦歌手</h2><a class="studio-more" href="#artists">所有歌手 ${studioArrow(true)}</a></div>
      <div class="profile-index">${profiles.map((a,i)=>`<a href="#artists/${esc(a.id)}">
        <span class="track-no" aria-hidden="true">0${i+1}</span><strong lang="ja">${esc(a.name)}</strong>
        ${a.latin&&a.latin!==a.name?`<small>${esc(a.latin)}</small>`:''}${studioArrow(true)}
      </a>`).join('')}</div>
    </section>
    <section aria-labelledby="dialect-title">
      <div class="studio-head"><h2 id="dialect-title">方言散步</h2><a class="studio-more" href="#map">方言地圖 ${studioArrow(true)}</a></div>
      <a href="#map/kinki" class="dialect-pick">
        <div><span>${ic('pin',15)}大阪・關西</span><strong lang="ja">おおきに</strong><p>謝謝你。</p></div>
        <svg aria-hidden="true" viewBox="0 8 336 248" stroke="var(--paper)" stroke-width="2">${japan}</svg>
      </a>
    </section>
  </div>
  <div class="quick-paths">
    <a href="#playlists">${ic('list',22)}<strong>匯入歌單</strong><span>用自己的 YouTube 歌單練習</span>${studioArrow()}</a>
    <a href="#games">${ic('trophy',21)}<strong>愛曲對決</strong><span>排出你最愛的歌曲</span>${studioArrow()}</a>
  </div>`;
}

function renderStudio(root){
  // Keep first paint independent of online artwork and remote catalog availability.
  const picks=['featured-kitani','featured-natori','nan-nan','lemon','featured-tuki','featured-otoda']
    .map(getSong).filter(s=>s&&hasTiming(s));
  root.innerHTML=`<div class="wrap studio">
    <section class="studio-find" aria-labelledby="studio-title">
      <div class="studio-left">
        <h1 id="studio-title"><span aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>J-POP 日文學習室</h1>
        <form class="studio-search" id="searchForm" role="search">
          ${ic('search',26)}
          <input type="search" name="q" id="q" aria-label="搜尋歌名、歌手、專輯或 YouTube 連結" placeholder="歌名、歌手或 YouTube" maxlength="350" enterkeyhint="search" required>
          <button type="submit" aria-label="搜尋">${studioArrow()}</button>
        </form>
        <div class="studio-tags"><span>推薦搜尋</span>${['なとり','藤井風','米津玄師','キタニタツヤ','音田雅則'].map(t=>`<a href="${queryHref(t)}" lang="ja">${t}</a>`).join('')}</div>
      </div>
      <button type="button" class="studio-random" title="隨機選一首有逐句時間軸的歌曲">
        ${studioRecord()}<span>${ic('shuffle',16)} 隨機選曲</span>
      </button>
    </section>
    <section class="studio-picks" aria-labelledby="picks-heading">
      <div class="studio-head">
        <h2 id="picks-heading">精選跟唱</h2>
        <a class="studio-more" href="#library">全部曲目 ${studioArrow(true)}</a>
        <div class="rack-nav">
          <button aria-label="上一組歌曲" aria-controls="record-rack" disabled>${ic('back',20)}</button>
          <button aria-label="下一組歌曲" aria-controls="record-rack">${ic('back',20)}</button>
        </div>
      </div>
      <div class="record-rack" id="record-rack">${picks.map(studioSleeve).join('')}</div>
    </section>
    ${studioLinks()}
  </div>`;
  root.querySelector('.studio-random').onclick=()=>{
    const pool=allJPTracks().filter(s=>!retiredIds.has(s.id)&&hasTiming(s));
    const choice=pool[Math.floor(Math.random()*pool.length)];
    nextHash(choice?songHref(choice.id):'#library');
  };
  const input=root.querySelector('#q');
  const rack=root.querySelector('#record-rack');
  const [prev,next]=root.querySelectorAll('.rack-nav button');
  const update=()=>{
    const end=rack.scrollWidth-rack.clientWidth;
    prev.disabled=rack.scrollLeft<2;
    next.disabled=rack.scrollLeft>=end-2;
    prev.parentElement.hidden=end<2;
  };
  const shift=direction=>{
    if(rack.childElementCount<2)return;
    const step=rack.children[1].offsetLeft-rack.children[0].offsetLeft;
    const count=Math.max(1,Math.floor((rack.clientWidth+step-rack.children[0].offsetWidth+1)/step));
    rack.scrollBy({left:direction*step*count});
  };
  prev.onclick=()=>shift(-1);
  next.onclick=()=>shift(1);
  rack.addEventListener('scroll',update,{passive:true});
  const resize=()=>{
    const w=input.clientWidth;
    input.placeholder=w<255?'歌名、歌手或 YouTube':w<465?'歌名、歌手、專輯或 YouTube 連結':'搜尋歌名、歌手、專輯，或貼上 YouTube 連結';
    update();
  };
  if('ResizeObserver' in window){
    const observer=new ResizeObserver(()=>{
      if(!rack.isConnected)observer.disconnect();
      else resize();
    });
    observer.observe(rack);
    observer.observe(input);
  }
  resize();
}
