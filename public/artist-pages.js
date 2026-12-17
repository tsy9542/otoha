'use strict';
const regionNames={TW:'台灣',JP:'日本',KR:'韓國',SG:'新加坡',US:'美國',MX:'墨西哥',CA:'加拿大',GB:'英國',FR:'法國',NL:'荷蘭',HK:'香港',MO:'澳門'};
const timeZones={TW:'Asia/Taipei',JP:'Asia/Tokyo',KR:'Asia/Seoul',SG:'Asia/Singapore',MX:'America/Mexico_City',CA:'America/Toronto',GB:'Europe/London',FR:'Europe/Paris',NL:'Europe/Amsterdam'};
const regionName=code=>regionNames[code]||new Intl.DisplayNames(['zh-TW'],{type:'region'}).of(code);
let gigRegion=read('gig-region','all'),gigLimit=8,localeMessage='';
function allJPTracks(){const seen=new Set();return [...catalog,...videoTracks,...indexedTracks].filter(s=>{const key=s.video||s.artist+'|'+s.title;if(seen.has(key))return false;seen.add(key);return true})}
function artistTile(a){
 return `<a class="artist-tile artist-profile-link" href="#artists/${a.id}"><span>${ic('disc',25)}</span><div><strong lang="ja">${esc(a.name)}</strong><small>${esc(a.latin)}</small></div></a>`;
}
function eventDay(concert){const zone=timeZones[concert.country]||(concert.city==='紐華克'?'America/New_York':'America/Los_Angeles');return new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function upcoming(id){return window.OTOHA_GIGS.filter(g=>(!id||g.artist===id)&&g.date>=eventDay(g))}
function gigPanel(id=''){
 const upcomingShows=upcoming(id);
 const shows=upcomingShows.filter(g=>gigRegion==='all'||g.country===gigRegion);
 const regions=[...new Set(['TW','JP',...Object.keys(regionNames),...(gigRegion==='all'?[]:[gigRegion])])];
 const schedule=window.OTOHA_LIVE_LINKS[id];
 return `<section class="gig-panel panel" id="concerts" data-performer="${esc(id)}"><div class="gig-heading"><h2>${ic('pin',22)} 近期演出</h2><span>官方公告選錄 · 2026/11/23 核對</span></div>
 <div class="gig-tools"><label>演出地區 <select id="gig-region"><option value="all">全部地區</option>${regions.map(code=>`<option value="${code}" ${gigRegion===code?'selected':''}>${esc(regionName(code))}</option>`).join('')}</select></label><button class="outline" data-geo>使用我的位置</button></div>
 <p class="small" role="status" data-location-note>${esc(localeMessage)}</p>
 ${shows.length?`<ul class="shows">${shows.slice(0,gigLimit).map(g=>{const a=artistData.find(a=>a.id===g.artist);return `<li><time datetime="${g.date}"><small>${g.date.slice(0,4)}</small>${g.date.slice(5).replace('-','/')}</time><div><strong>${esc(g.title)}</strong><p>${id?'':esc(a?.name)+' · '}${esc(regionName(g.country))}・${esc(g.city)} · ${esc(g.venue)}</p></div>${external(g.source,'演出公告')}</li>`}).join('')}</ul>${shows.length>gigLimit?`<button class="outline" data-more-gigs>再顯示 ${Math.min(8,shows.length-gigLimit)} 場（共 ${shows.length} 場）</button>`:''}`:`<p>目前收錄的官方公告中，這個地區尚無接下來的場次。</p>`}
 ${schedule?external(schedule,'查看最新官方日程'):''}${id?liveWidget(id):''}</section>`;
}
function refreshGigs(){const old=document.querySelector('#concerts');if(old)old.outerHTML=gigPanel(old.dataset.performer)}
function setGigRegion(value){gigRegion=value;write('gig-region',value);gigLimit=8;refreshGigs()}
let shapesRequest;
function insideRing(x,y,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const [xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside}return inside;}
async function coordinatesToCountry(x,y){
 // Small islands omitted by the 1:110m Natural Earth outline.
 const islands=[['TW',118.16,24.35,118.49,24.55],['TW',119.48,23.50,119.7,23.68],['JP',127.63,26.16,127.76,26.28],['SG',103.61,1.19,104.04,1.47],['HK',114.10,22.20,114.25,22.36],['MO',113.53,22.11,113.59,22.22]];
 const patch=islands.find(([,w,s,e,n])=>x>=w&&x<=e&&y>=s&&y<=n);if(patch)return patch[0];
 if(!shapesRequest)shapesRequest=fetch('country-shapes.json').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(err=>{shapesRequest=null;throw err});
 for(const [code,polygons] of Object.entries(await shapesRequest))
   if(polygons.some(([outer,...holes])=>insideRing(x,y,outer)&&!holes.some(r=>insideRing(x,y,r))))return code;
 return '';
}
async function locateShows(button){
 const panel=button.closest('#concerts');const note=panel.querySelector('[data-location-note]');
 if(!navigator.geolocation){note.textContent='這個瀏覽器無法定位，請選擇演出地區。';return;}
 button.disabled=true;note.textContent='正在確認所在地區…';
 const fail=()=>{if(!panel.isConnected)return;note.textContent='未取得可辨識的位置，請手動選擇地區。';button.disabled=false};
 navigator.geolocation.getCurrentPosition(async pos=>{try{const code=await coordinatesToCountry(pos.coords.longitude,pos.coords.latitude);if(!panel.isConnected)return;if(!code){fail();return}localeMessage='依裝置位置顯示'+regionName(code)+'場次。';setGigRegion(code)}catch{fail()}},fail,{maximumAge:300000,timeout:10000});
}
function resourceGroups(a){
 const social=/^(?:X(?:$|・)|Twitter|Instagram|Facebook|TikTok|YouTube|LINE|Threads|微博|小紅書|Weibo|Bilibili|Niconico|Bluesky)/i;
 const groups=[['官網與歌迷服務',a.links.filter(([k])=>!social.test(k))],['官方社群',a.links.filter(([k])=>social.test(k))]];
 return groups.filter(([,links])=>links.length).map(([title,links])=>`<section class="fan-resources"><h3>${title}</h3><div>${links.map(([label,url])=>external(url,label)).join('')}</div></section>`).join('');
}
function artistPage(id){
 gigLimit=8;localeMessage='';
 const directName=id.startsWith('name/')?id.slice(5):id;
 const a=artistData.find(a=>a.id===id)||artistOf(directName);
 if(a)id=a.id;
 if(!a){if(!id||id.startsWith('search/'))artistDirectory(id.slice(7));else onlineArtistPage(id);return;}
 const songs=allJPTracks().filter(s=>artistOf(s.artist)?.id===id).sort((s,t)=>(t.video===a.song.video)-(s.video===a.song.video)||Number(hasTiming(t))-Number(hasTiming(s)));
 main.innerHTML=`<div class="wrap page">${crumb('#artists','全部歌手')}${artistSearchBox()}<section class="artist-intro"><div class="artist-image"><img src="${artistCover(a)}" alt="${esc(a.song.title)} 官方影片縮圖"></div><div><span class="eyebrow">${esc(a.latin)}</span><h1 class="page-title" lang="ja">${esc(a.name)}</h1><p>${esc(a.bio)}</p><div class="artist-citations">${a.sources.map(([l,u])=>external(u,l)).join('')}</div></div></section>
 <div class="game-links">${window.OtohaGames?.canGuess(a.id)?`<a href="#games/guess/${esc(a.id)}">${ic('trophy',18)} 猜歌挑戰</a>`:''}<a href="#games/duel/${esc(a.id)}">${ic('shuffle',18)} 愛曲對決</a></div>
 <div class="fan-panel panel">${resourceGroups(a)}</div>
 <div class="section-head"><h2>用${esc(a.name)}的歌學日文</h2><a class="text-btn" href="${queryHref(a.name)}">搜尋更多歌曲</a></div>${syncFilter()}<div class="search-list" id="artistSongList">${songs.map(resultRow).join('')}</div><p class="sync-empty">目前沒有已配對的曲目。</p>${recommendations(a)}${window.OTOHA_LIVE_LINKS[id]?gigPanel(id):''}</div>`;
 const list=document.querySelector('#artistSongList');
 searchApple(a.name).then(items=>{
   if(!list.isConnected)return;
   const seen=new Set(songs.map(s=>norm(s.title)));
   const extra=items.filter(s=>artistOf(s.artist)?.id===id&&!seen.has(norm(s.title))&&seen.add(norm(s.title)));
   list.insertAdjacentHTML('beforeend',extra.map(resultRow).join(''));
 }).catch(()=>{});
}
document.addEventListener('change',e=>{if(e.target.id==='gig-region'){localeMessage='';setGigRegion(e.target.value)}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-geo'))locateShows(b);if(b.hasAttribute('data-more-gigs')){gigLimit+=8;refreshGigs()}});
function artistCover(a){return 'https://i.ytimg.com/vi/'+encodeURIComponent(a.song.video)+'/hqdefault.jpg'}

