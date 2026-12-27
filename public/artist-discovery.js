'use strict';
const artistSearchKey=s=>norm(s).replace(/[ァ-ヶ]/g,k=>String.fromCharCode(k.charCodeAt(0)-96));
function artistRoute(s){
  const known=artistOf(s.artist);
  if(known)return '#artists/'+known.id;
  if(/^\d+$/.test(String(s.artistId||'')))return '#artists/apple/'+s.artistId;
  return '#artists/name/'+encodeURIComponent(s.artist);
}
function performerLink(s){
  return s.artist?`<a class="performer-link" href="${artistRoute(s)}">${esc(s.artist)}</a>`:'';
}
function artistByline(s){return [performerLink(s),esc(s.album||'')].filter(Boolean).join(' · ')}
function artistSearchBox(q=''){return `<form class="search-form artist-search" role="search" aria-label="搜尋歌手" data-artist-search>${ic('search',20)}<input name="artist" type="search" aria-label="歌手名稱、別名或歌曲" placeholder="搜尋歌手、別名或代表作" maxlength="120" required value="${esc(q)}"><button class="primary">搜尋歌手</button></form>`}
function artistMatches(q){
  const key=artistSearchKey(q);
  if(!key)return artistData;
  const performers=new Set(allJPTracks().filter(s=>[s.title,...(s.titleAliases||[])].some(t=>artistSearchKey(t).includes(key))).map(s=>artistOf(s.artist)));
  return artistData.filter(a=>performers.has(a)||[a.name,a.latin,...a.aliases].some(x=>artistSearchKey(x).includes(key)));
}
const tasteGroups=[
  ['從日常對話讀懂感情',['星野源','back number','西野カナ','優里','あたらよ','あいみょん','幾田りら']],
  ['聽日語與英語的節奏變化',['宇多田ヒカル','milet','ONE OK ROCK','藤井風','椎名林檎']],
  ['跟著樂團與吉他練唱',['レミオロメン','緑黄色社会','LiSA','YUI','川崎鷹也','キタニタツヤ','スピッツ']],
  ['從網路創作走向流行舞台',['キタニタツヤ','なとり','米津玄師','YOASOBI','Eve','tuki.','ヨルシカ','ずっと真夜中でいいのに。']],
  ['跟著鋼琴或吉他聽歌詞敘事',['藤井風','音田雅則','tuki.','あいみょん','Official髭男dism','ヨルシカ']],
  ['從動畫主題曲認識歌手',['キタニタツヤ','Aimer','米津玄師','YOASOBI','King Gnu','Official髭男dism','Eve']],
  ['聽聽不同的唱作風格',['なとり','Vaundy','藤井風','音田雅則','あいみょん']]
];
function recommendations(a){
  const played=[...historyIds,...savedSongs].map(getSong).filter(Boolean).map(s=>artistOf(s.artist)?.id);
  const startingPicks=['aimer','vaundy','yorushika'];
  const seeds=a?[a.id]:[...new Set(played.filter(Boolean))].slice(0,3);
  const ranking=artistData.filter(other=>!seeds.includes(other.id)).map(other=>{
    const overlaps=tasteGroups.filter(([,names])=>names.some(n=>artistOf(n)===other)&&names.some(n=>seeds.includes(artistOf(n)?.id)));
    return {other,score:overlaps.length||(!seeds.length&&startingPicks.includes(other.id)?0.5:0),why:overlaps[0]?.[0]||('從〈'+other.song.title+'〉開始聽')};
  }).sort((x,y)=>y.score-x.score||Number(played.includes(x.other.id))-Number(played.includes(y.other.id)));
  return `<section class="artist-recs"><h2>${a?'喜歡這位歌手，也可以聽':'推薦你認識'}</h2><div class="artist-list">${ranking.slice(0,3).map(({other,why})=>`<a class="artist-tile" href="#artists/${other.id}"><span>${ic('headphones',22)}</span><div><strong>${esc(other.name)}</strong><small>${esc(why)}</small></div></a>`).join('')}</div></section>`;
}
function visibleDirectory(list){return list.map(artistTile).join('')||'<p class="small">站內尚未收錄，按「搜尋歌手」可查詢日本音樂目錄。</p>'}
function artistDirectory(q=''){
  const local=artistMatches(q);
  main.innerHTML=`<div class="wrap page">${crumb()}<div class="page-head"><h1 class="page-title">歌手專頁</h1></div>${artistSearchBox(q)}<div class="section-head"><h2 id="artistsHeading">${q?'符合的歌手':'探索歌手'}</h2></div><div class="artist-list" id="directoryResults">${visibleDirectory(local)}</div><div id="remoteArtists" aria-live="polite"></div>${recommendations(null)}${gigPanel()}</div>`;
  if(q)extendedSearch(q,local);
}
function remoteTile(a){return `<a class="artist-tile" href="#artists/apple/${Number(a.artistId)}"><span>${ic('disc',22)}</span><div><strong>${esc(a.artistName)}</strong><small>${esc(a.primaryGenreName||'Apple Music')}</small></div></a>`}
async function findAppleArtists(q){return (await apple('search',{term:q,media:'music',entity:'musicArtist',limit:30})).filter(a=>a.artistId&&a.artistName)}
async function extendedSearch(q,locals){
  const box=document.querySelector('#remoteArtists');if(!box)return;box.textContent='正在搜尋更多歌手…';
  try{const rows=await findAppleArtists(q);if(!box.isConnected||document.querySelector('[data-artist-search] input').value.trim()!==q)return;
    const ids=new Set();const matched=rows.filter(r=>{if(artistOf(r.artistName)||ids.has(r.artistId))return false;ids.add(r.artistId);return true});
    box.innerHTML=matched.length?`<h2>音樂目錄中的歌手</h2><div class="artist-list">${matched.map(remoteTile).join('')}</div>`:(locals.length?'':'沒有找到這位歌手，可以改用日文或英文名稱。');
  }catch{if(box.isConnected&&document.querySelector('[data-artist-search] input').value.trim()===q)box.innerHTML='目前無法連上音樂目錄。 <button class="text-btn" data-retry-directory>重新搜尋</button>';}
}
async function onlineArtistPage(id){
  const byId=id.match(/^apple\/(\d+)$/),name=id.startsWith('name/')?id.slice(5):'';
  const localSongs=Object.values({...custom,...onlineSongs}).filter(s=>byId?String(s.artistId)===byId[1]:name&&norm(s.artist)===norm(name));
  main.innerHTML=`<div class="wrap page">${crumb('#artists','全部歌手')}${artistSearchBox()}<section id="onlineArtist"><h1 class="page-title">${esc(name||localSongs[0]?.artist||'歌手專頁')}</h1><p role="status">正在載入歌手作品…</p></section>${syncFilter()}<div class="search-list" id="artistTracks"></div><p class="sync-empty">目前沒有已配對的曲目。</p>${pagingControls}${recommendations(null)}</div>`;
  const box=document.querySelector('#onlineArtist');
  const pager=pageResults(document.querySelector('#artistTracks'),localSongs);
  try{
    let artistId=byId?.[1];
    if(!artistId){
      const exact=(await findAppleArtists(name)).filter(r=>artistSearchKey(r.artistName)===artistSearchKey(name));
      if(!box.isConnected)return;
      if(exact.length!==1){box.innerHTML=`<h1 class="page-title">${esc(name||'歌手專頁')}</h1>${exact.length?'<p>找到同名歌手，請選擇正確的目錄。</p><div class="artist-list">'+exact.map(remoteTile).join('')+'</div>':'<p>尚無可確認的歌手資料。</p>'}`;return}
      artistId=exact[0].artistId;
    }
    const rows=await apple('lookup',{id:artistId,entity:'song',limit:200});if(!box.isConnected)return;
    const a=rows.find(r=>String(r.artistId)===String(artistId)&&r.wrapperType==='artist');
    if(!a)throw Error();

    const changes=new Set();
    const tracks=rows.filter(r=>r.kind==='song'&&String(r.artistId)===String(artistId)).map(row=>mapApple(row,changes));
    const songs=[...new Map([...tracks,...localSongs].map(s=>[s.id,s])).values()];
    box.innerHTML=`<h1 class="page-title">${esc(a.artistName)}</h1><p>${esc(a.primaryGenreName||'')}</p>${external(a.artistLinkUrl||a.artistViewUrl,'Apple Music 歌手頁')}<h2>歌曲作品</h2>`;
    document.title=a.artistName+'｜音葉 OTOHA';
    const seen=new Set(localSongs.map(s=>s.id));
    pager.append(songs.filter(s=>!seen.has(s.id)),changes);
    if(!songs.length)box.insertAdjacentHTML('beforeend','<p>目前沒有可載入的作品。</p>');
  }catch{if(box.isConnected)box.querySelector('[role=status]').innerHTML='暫時無法取得更多歌手資料。 <button class="text-btn" data-retry-directory>重新載入</button>'}
}
document.addEventListener('input',e=>{
 if(!e.target.closest('[data-artist-search]')||!document.querySelector('#directoryResults'))return;
 const q=e.target.value.trim();document.querySelector('#artistsHeading').textContent=q?'符合的歌手':'探索歌手';
 document.querySelector('#directoryResults').innerHTML=visibleDirectory(artistMatches(q));document.querySelector('#remoteArtists').replaceChildren();
});
document.addEventListener('submit',e=>{if(!e.target.matches('[data-artist-search]'))return;e.preventDefault();const q=e.target.elements.artist.value.trim();if(q)nextHash('#artists/search/'+encodeURIComponent(q))});
document.addEventListener('click',e=>{if(e.target.closest('[data-retry-directory]'))renderRoute()});
