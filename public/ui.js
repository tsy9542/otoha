'use strict';
const icons={
cassette:'<rect x="2" y="5" width="20" height="15" rx="2.5"/><rect x="5" y="8" width="14" height="6" rx="3"/><circle cx="8" cy="11" r="1"/><circle cx="16" cy="11" r="1"/><path d="m6 20 2-4h8l2 4"/>',
music:'<path d="M9 18V6l11-2v12M9 10l11-2"/><ellipse cx="6" cy="18.5" rx="3" ry="2.5"/><ellipse cx="17" cy="16.5" rx="3" ry="2.5"/>',
disc:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M5.5 12a6.5 6.5 0 0 1 6.5-6.5M18.5 12a6.5 6.5 0 0 1-6.5 6.5"/>',
map:'<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
book:'<path d="M3 4.5c3-1 5.5-.8 9 1.5 3.5-2.3 6-2.5 9-1.5V19c-3-1-5.5-.8-9 1.5-3.5-2.3-6-2.5-9-1.5zM12 6v14"/>',
bookmark:'<path d="M6 4a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 4v17l-6-4-6 4z"/>',
search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
history:'<path d="M3 12a9 9 0 1 0 2.3-6M3 3v5h5m4-2v6l4 2"/>',
headphones:'<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',
pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z"/><circle cx="12" cy="10" r="2"/>',
more:'<path d="m8 10 4 4 4-4"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
back:'<path d="m14 6-6 6 6 6"/>',play:'<path d="m8 4 12 8-12 8z"/>', check:'<path d="m4 12 5 5L20 6"/>',
volume:'<path d="M3 9h4l5-4v14l-5-4H3zm12-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
plus:'<path d="M12 4v16M4 12h16"/>', external:'<path d="M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6M14 3h7v7m0-7L10 14"/>',
layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5m-18 4 9 5 9-5"/>',
spark:'<path d="m12 2 2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z"/>',
sliders:'<path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
text:'<path d="M3 5h18M3 10h13M3 15h17M3 20h10"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
shuffle:'<path d="M3 6h3c4 0 8 12 12 12h3M17 15l4 3-4 3M3 18h3c2 0 4-3 5-5m2-3c2-3 3-4 5-4h3m-4-3 4 3-4 3"/>',
translate:'<path d="M2 5h13M8 2v3m4 0c-1 5-4 8-9 11m2-8c2 4 4 6 8 7m2 6 4-11 4 11m-7-3h6"/>',
trophy:'<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v5m-4 1h8"/>'
,list:'<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 9a7 7 0 0 1 11.7-2L20 12M4 12l2.2 5a7 7 0 0 0 11.7-2"/>'
};
function ic(name,size=19){return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+(icons[name]||'')+'</svg>'}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const external=(url,label)=>{try{if(new URL(url).protocol!=='https:')return ''}catch{return ''}return '<a class="ext" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' '+ic('external',14)+'</a>'};
const brand=()=>'<img class="oto-mark" src="icon.svg" width="38" height="38" alt=""><span class="brand-jp">音葉</span><span class="brand-en">OTOHA</span>';
// Regional outlines are simplified for selecting a learning area. Okinawa sits in an inset.
const shapes={
hokkaido:'M259 23l10 11 11 6 7 1 6 8 9 1 5-5 5-4-1 11-9 10-5 2-8 1-10 6-7 7-9-3-7-4-9 1-5-2-3 4-7-2-3 6-6-4-4 2-3-5 4-4 4-4 5 1 1-7 5-1 4-5 3 1 3-5-3-6 3-3 4 1 3-6z',
tohoku:'M231 84l5-5 5 5 4-5 5 2 3 6-2 7 4 11-1 8-5 10-7 6-1 7-5 2-3 8-10 3-6-7-7-1 4-9 3-9 2-11 4-5 1-9 5-7z',
kanto:'M210 141l7 1 6 7 10-3 1 9 1 6 5 4-5 5-1 7-8 6-2-6 2-5-3-3-3 4-6-1-4 4-5-4-1-6-8-5 2-9z',
chubu:'M210 141l-12 10-2 9 8 5v8l-4 3-1 8-5 4-2-7-6-3-6 7-8 3-4-3 3-6-2-2-5 6-4-3-5-7-5-2-1-9 4-5 6 1 2-8 3-2-2-6 5-7 5 1-4 9-1 5 8 1 6-5 5-2 4 2 6-2 8-7 6-7 3 1z',
kinki:'M150 162l1 9 5 2 5 7 4 3-3 8-6 5-1 7-8 5-6-3-5-6 2-6-5-5 2-6-5-2-3 4-6-4-2-6 5-5 6 1 6-5 7 1 3-5z',
chugoku:'M119 174l2 6 6 4 3-4 5 2-2 6-8 1-7 4-7-2-7 3-7 1-7 4-7-1-4 2-5-1 5-8 3-2 3-7 9-1 9-4 7 1 6-4z',
shikoku:'M98 202l8-4 8 1 6-4 5 2-2 5-6 3-3 5-6-1-6 1-5 5-5-2-3 4-4-2 4-7 5-2z',
kyushu:'M73 199l6 2-2 5 7 2 2 6-4 8-5 7-3 9-6 5-3-3 2-6-4-2-4 7-6-4 2-8 5-6-1-7-3-1-5 4-4-3 4-4 1-5-3-2 4-4 5 3 4-5 6 2z',
okinawa:'M35 189l4-5 2 2-3 4-1 5-5 2-2-2 4-3z M25 202l-4 2 1 2 5-2z M16 207l-4 2 1 2 5-2z'
};
const palette={hokkaido:'#8cae94',tohoku:'#a3bda2',kanto:'#efab83',chubu:'#e1bf77',kinki:'#df8d87',chugoku:'#aaa9c6',shikoku:'#bbc99c',kyushu:'#9dbbc4',okinawa:'#93bac5'};
function atlas(active='',full=false){return '<svg class="japan '+(full?'full':'')+'" viewBox="0 8 336 248" role="'+(full?'group':'img')+'" aria-label="日本九個學習區域示意圖"><defs><pattern id="sea" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0v16" fill="none" stroke="#9db7c1" stroke-opacity=".27" stroke-width=".7"/></pattern></defs><rect width="340" height="270" fill="#e7f1ef"/><rect width="340" height="270" fill="url(#sea)"/><path d="M10 219h35l11-40" stroke="#99b2b3" fill="none" stroke-dasharray="3 3"/><g class="islands">'+Object.entries(shapes).map(([key,d])=>'<path '+(full?'tabindex="0" role="button" data-region="'+key+'" aria-label="'+esc(window.DIALECTS[key]?.name||key)+'"':'')+' class="'+(key===active?'selected':'')+'" d="'+d+'" fill="'+palette[key]+'" stroke="#fff" stroke-width="1.25" stroke-linejoin="round"/>').join('')+'</g><g fill="#668c97" font-family="Georgia,serif" font-style="italic" font-size="11" letter-spacing=".8"><text x="70" y="91">Sea of Japan</text><text x="195" y="221">Pacific Ocean</text></g><g transform="translate(27 37)" fill="none" stroke="#637f86"><path d="M0 12V-1m-4 6 4-8 4 8"/><text x="-3.5" y="-9" stroke="none" fill="#637f86" font-size="9">N</text></g></svg>'}
