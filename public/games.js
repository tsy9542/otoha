'use strict';

(() => {
  // A bottom-up merge keeps every track ranked, including early runners-up.
  // Choices are replayable. Persist only the opening draw and left/right votes.
  function compareSongs(ids,votes){
    let groups=ids.map(id=>[id]),n=0;
    while(groups.length>1){
      const next=[];
      for(let i=0;i<groups.length;i+=2){
        const a=groups[i],b=groups[i+1],output=[];
        if(!b){next.push(a);continue}
        let l=0,r=0;
        while(l<a.length&&r<b.length){
          if(n===votes.length)return {pair:[a[l],b[r]],remaining:groups.length};
          output.push(votes[n++]===0?a[l++]:b[r++]);
        }
        next.push(output.concat(a.slice(l),b.slice(r)));
      }
      groups=next;
    }
    return {order:groups[0],used:n};
  }
  const mixed=items=>{
    const a=items.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  };
  const cardArt=(duel=false)=>duel?
    `<svg class="gm-art" viewBox="0 0 240 170" aria-hidden="true">
    <g transform="rotate(-15 83 89)"><rect x="29" y="33" width="107" height="109" rx="6" fill="#247568"/><circle cx="83" cy="86" r="44" fill="#17324a"/>
    <g fill="none" stroke="#607e94" stroke-width="1.5"><circle cx="83" cy="86" r="38"/><circle cx="83" cy="86" r="30"/></g><circle cx="83" cy="86" r="16" fill="#f8d67b"/><circle cx="83" cy="86" r="4" fill="#fff"/></g>
    <g transform="rotate(13 158 85)"><rect x="103" y="22" width="112" height="119" rx="6" fill="#e66a6c" stroke="#fff3e7" stroke-width="4"/><circle cx="159" cy="81" r="45" fill="#fff3da"/><circle cx="159" cy="81" r="38" fill="none" stroke="#edc499" stroke-width="2"/><path d="M159 108L134 82C119 65 145 46 159 66C173 46 199 65 184 82Z" fill="#df525b"/></g></svg>`:
    `<svg class="gm-art" viewBox="0 0 240 170" aria-hidden="true">
    <g transform="rotate(-9 120 85)"><rect x="36" y="39" width="172" height="108" rx="13" fill="#253a64"/>
    <rect x="33" y="31" width="172" height="108" rx="12" fill="#4769be" stroke="#253a64" stroke-width="3"/>
    <rect x="45" y="42" width="148" height="73" rx="8" fill="#fff9e9"/><path d="M46 83H192V95H46Z" fill="#f4bd63"/><path d="M46 95H192V105H46Z" fill="#ea7775"/>
    <path d="M66 59H142" stroke="#31466d" stroke-width="3"/><path d="M65 139L74 120H164L173 139" fill="#203960"/>
    <rect x="63" y="72" width="112" height="34" rx="17" fill="#203960"/><rect x="104" y="81" width="30" height="16" rx="3" fill="#b2cbf3"/>
    ${[81,157].map(x=>`<circle cx="${x}" cy="89" r="12" fill="#fff4d9"/><circle cx="${x}" cy="89" r="6" fill="#253a64"/>`).join('')}</g>
    <circle cx="197" cy="40" r="27" fill="#f6ca65" stroke="#fff7de" stroke-width="4"/><text x="197" y="52" font-size="36" font-weight="900" text-anchor="middle" fill="#203960">?</text></svg>`;
  const home=()=>`<section class="compact-section"><div class="section-head"><div class="heading"><span class="accent">${ic('trophy',24)}</span><h2>音樂遊戲</h2></div></div>
    <div class="gm-promo">${['guess','duel'].map((tag,i)=>`<a class="gm-banner ${i?'rose':''}" href="#games/${tag}"><div><h3>${i?'愛曲對決':'猜歌挑戰'}</h3><p>${i?'兩首選一首，排出你的愛曲榜。':'看封面、聽片段，挑戰最快紀錄。'}</p></div>${cardArt(i)}</a>`).join('')}</div></section>`;

  let artist,tracks,playable,visual,mode,screen,round,duel,draft,history,top,personal=false,kind='total';
  let fileAudio,fileURL;
  let series=0,timer,watch,player,sound,clipIndex=0;
  const validVideo=v=>typeof v==='string'&&/^[\w-]{11}$/.test(v);
  const videos=t=>[...new Set([t.video,verifiedAudio(t)].filter(validVideo))];
  const sec=n=>Number.isFinite(n)?(n/1000).toFixed(2)+' 秒':'—';
  const media=t=>videos(t)[0];
  const art=v=>'https://i.ytimg.com/vi/'+encodeURIComponent(v)+'/hqdefault.jpg';
  const title=id=>esc(getSong(id)?.title||'未收錄曲目');
  const tag=()=>artist.id+'.'+mode;
  const btn=(action,label,cls='outline',attrs='')=>`<button type="button" class="${cls}" data-gm="${action}" ${attrs}>${label}</button>`;
  const link=(page,label,cls='outline')=>`<a class="${cls}" href="#games/${page}/${artist.id}">${label}</a>`;
  const busy=msg=>`<p class="gm-busy" role="status">${msg}</p>`;
  const pickArtist=()=>btn('artist',`${ic('headphones',18)} <span>${esc(artist.name)}</span> ${ic('more',17)}`,'gm-artist','aria-label="選擇歌手，目前是'+esc(artist.name)+'"');
  const thumb=t=>`<span class="gm-artwork">${ic('disc',42)}${media(t)?`<img alt="" src="${art(media(t))}" loading="lazy">`:''}</span>`;
  const topBar=(label,back='')=>`<div class="gm-bar"><h1>${label}</h1>${back?btn(back,'結束這局','text-btn'):pickArtist()}</div>`;
  function render(body,scroll=false){
    main.innerHTML=`<div class="wrap page gm">${crumb('#home','探索音樂')}${body}</div>`;
    if(scroll)window.scrollTo(0,0);
  }
  function stopMedia(){
    if(fileAudio){
      fileAudio.onerror=fileAudio.onended=fileAudio.onloadedmetadata=null;
      fileAudio.pause();fileAudio.removeAttribute('src');fileAudio.load();
      URL.revokeObjectURL(fileURL);fileAudio=null;fileURL=null;
    }
    clearInterval(watch);
    try{player?.destroy()}catch{}
    player=null;
  }
  function leave(){
    series++;clearInterval(timer);stopMedia();
    if(sound){sound.close().catch(()=>{});sound=null}
    round=null;screen='';
  }
  function selectTracks(){
    const keys=new Set();
    tracks=allJPTracks().filter(t=>{
      if(artistOf(t.artist)!==artist)return false;
      const k=norm(t.title);
      if(!k||keys.has(k)||/\b(instrumental|karaoke)\b|カラオケ|オフボーカル/i.test(t.title))return false;
      keys.add(k);return true;
    });
    const seen=new Set(),albums=new Set(),originals=new Set();
    playable=tracks.filter(t=>{
      const v=media(t);
      if(!v||seen.has(v)||/\b(live|remix|acoustic)\b/i.test(t.title))return false;
      const base=norm(t.title.replace(/\s*[(（](?:feat\.|.*?edit|.*?ver\.?|acapella|ballad|demo|.*?version).*$/i,''));
      if(originals.has(base))return false;
      originals.add(base);seen.add(v);return true;
    });
    visual=playable.filter(t=>{
      if(t.video||!t.album)return true;
      if(albums.has(t.album))return false;
      albums.add(t.album);return true;
    });
    if(visual.length<5)visual=playable;
  }
  function open(path){
    leave();
    const [page,id]=path.split('/');
    artist=artistData.find(a=>a.id===(id||read('games.artist','natori')))||artistData[0];
    write('games.artist',artist.id);selectTracks();
    mode=read('games.mode','picture')==='listen'?'listen':'picture';
    if(page==='duel')return setupDuel();
    lobby();
  }
  function artistDialog(){
    dialog('選擇歌手',`<label class="gm-search">${ic('search')}<input aria-label="搜尋遊戲歌手" placeholder="輸入歌手名或羅馬拼音" id="gm-find" autocomplete="off"></label><div id="gm-list"></div>`);
    const input=$('#gm-find');
    function filter(){
      const q=artistSearchKey(input.value);
      const found=artistData.filter(a=>[a.name,a.latin,...a.aliases].some(s=>artistSearchKey(s).includes(q)));
      $('#gm-list').innerHTML=found.map(a=>btn('select',`<strong>${esc(a.name)}</strong><small>${esc(a.latin)}</small>${artist===a?ic('check'):''}`,'gm-person',`data-id="${a.id}"`)).join('')||'<p>找不到這位歌手，試試日文或英文名。</p>';
    }
    input.oninput=filter;filter();input.focus();
  }
  function changeArtist(id){
    dlg.close();
    const url='#games/'+(screen==='duelSetup'?'duel':'guess')+'/'+id;
    if(location.hash!==url)location.hash=url;
  }
  function getHistory(){
    const list=read('games.scores.'+tag(),[]);
    return Array.isArray(list)?list.filter(x=>x&&Number.isFinite(x.total)&&Number.isInteger(x.hits)&&getSong(x.song)).slice(0,50):[];
  }
  const modeTab=()=>`<div class="gm-choices" role="group" aria-label="出題方式">${['picture','listen'].map((m,i)=>btn('mode',i?'閉眼聽歌':'看圖猜歌','',`data-id="${m}" aria-pressed="${m===mode}"`)).join('')}</div>`;
  function lobby(){
    leave();screen='lobby';personal=false;history=getHistory();top=null;
    const listen=mode==='listen',count=(listen?playable:visual).length;
    render(`${topBar('音樂遊戲')}<div class="gm-grid">
      <section class="gm-panel"><div class="gm-banner"><div><span>GUESS THE SONG</span><h2>猜歌挑戰</h2><p>5 題・四選一・每題 15 秒</p></div>${cardArt()}</div>
        <div class="gm-pad">${modeTab()}<p>${listen?'閉眼聽 5 秒，聽到兩聲提示再睜眼作答。YouTube 可能顯示歌名。':'看官方影片或音源封面，從四個歌名中選出答案。5 秒後會出現提示。'}</p>
        <div class="gm-actions">${btn('ranked','挑戰匿名榜','primary',count<5?'disabled':'')}${btn('practice','自己練習','outline',count<5?'disabled':'')}${listen?btn('files','用本機音檔','text-btn'):''}</div>
        <small>${count<5?'曲庫載入不完整，請重新整理。':'挑戰會公開匿名代號、成績和最快猜中的曲名。練習只存本機。'}</small></div>
      </section>
      <section class="gm-panel"><div class="gm-banner rose"><div><span>SONG SORTER</span><h2>愛曲對決</h2><p>每回合兩首，選你更愛的那首</p></div>${cardArt(true)}</div>
        <div class="gm-pad"><p>從 ${tracks.length} 首歌裡選出參賽曲目。兩兩比完，就能分享你的專屬愛曲榜。</p>
        <div class="gm-actions">${link('duel',read('games.duel.'+artist.id,null)?'查看對決進度':'選擇對決曲目','primary gm-coral')}${read('games.order.'+artist.id,[])?.length?btn('saved','我的愛曲榜'):''}</div>
        <small>進度儲存在這台裝置，可以隨時回來繼續。</small></div>
      </section></div><section class="gm-panel gm-board" id="gm-board"></section>`);
    loadBoard();
  }
  async function request(data){
    const path='/api/games/'+(data?'play':'board')+'?artist='+artist.id+'&mode='+mode;
    return fetchJSON(path,6500,{method:data?'POST':'GET',cache:'no-store',...(data?{headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  }
  async function loadBoard(){
    const ticket=series;top=null;drawBoard();
    try{const res=await request();if(ticket===series)top=res}
    catch{if(ticket===series)top=false}
    if(ticket===series)drawBoard();
  }
  function drawBoard(){
    const box=$('#gm-board');if(!box)return;
    const rows=personal?history.slice().sort((a,b)=>kind==='total'?b.hits-a.hits||a.total-b.total:a.fastest-b.fastest).slice(0,10):top?.[kind];
    const mine=read('games.code.'+tag(),'');
    const tabs=(list,current,action)=>`<div class="gm-choices">${list.map(([id,name])=>btn(action,name,'',`data-id="${id}" aria-pressed="${id===current}"`)).join('')}</div>`;
    box.innerHTML=`<div class="gm-bar"><h2>${ic('trophy',24)} ${esc(artist.name)} <span>· ${mode==='picture'?'看圖':'聽歌'}</span></h2>
    ${tabs([['world','匿名排行榜'],['local','我的紀錄']],personal?'local':'world','scope')}</div>
    <div class="gm-bar">${tabs([['total','五題總榜'],['speed','單曲最快']],kind,'kind')}<small>${kind==='total'?'先比答對題數，再比總耗時。答錯或逾時加計 16.5 秒。':'依單題答對所需秒數排序，同一代號取最佳紀錄。'}${!personal?' 匿名榜以伺服器往返時間計分。':''}</small></div>
    ${!personal&&top===null?busy('讀取排行榜中…'):!personal&&top===false?`<div class="gm-busy">暫時無法連上匿名榜。 ${btn('retryBoard','重新整理','text-btn')}</div>`:!rows?.length?busy(personal?'還沒有答對紀錄，完成一局後就能在這裡看見成績。':'本榜還沒有人上榜。完成五題並答對至少一題，就能留下第一筆紀錄。'):
      `<ol class="gm-scores">${rows.map((r,i)=>`<li><b>${i+1}</b><div><strong>${personal?esc(r.date):'匿名 #'+esc(r.code)+(mine===r.code?'（你）':'')}</strong><small>最快答對　${title(r.song)}</small></div><span>${r.hits} / 5</span><strong>${sec(kind==='total'?r.total:r.fastest)}</strong></li>`).join('')}</ol>`}`;
  }


  function chime(){
    if(!sound||sound.state!=='running')return;
    for(const i of [0,1]){
      const t=sound.currentTime+i*.18,v=sound.createGain(),o=sound.createOscillator();
      o.frequency.value=i?880:660;v.gain.setValueAtTime(.08,t);v.gain.exponentialRampToValueAtTime(.001,t+.16);
      o.connect(v);v.connect(sound.destination);o.start(t);o.stop(t+.17);
    }
  }
  function offline(){
    if(!round.ranked)return;
    round.ranked=false;
    round.reason='匿名榜連線中斷，這局改為本機練習。';
    notice(round.reason);
  }
  // Local files are matched by filename only. No upload, remote lookup or durable file handles.
  function matchFiles(songs,files){
    const groups=new Map(),matched=new Map();
    for(const t of songs){
      for(const title of [t.title,...(t.titleAliases||[])]){
        const key=norm(title);
        if(!key)continue;
        if(!groups.has(key))groups.set(key,new Set());
        groups.get(key).add(t.id);
      }
    }
    for(const file of files){
      if(!/\.(mp3|m4a|ogg|wav|flac|aac|opus|webm)$/i.test(file.name))continue;
      const raw=file.name.replace(/\.[^.]+$/,'').normalize('NFKC');
      const base=raw.replace(/^\d{1,3}[.\s_-]+/,'');
      const names=[raw,base,...base.split(/\s+[-–—]\s+|[「」]/u)];
      for(const item of names){
        const ids=groups.get(norm(item));
        if(ids?.size===1){
          const [id]=ids;
          if(!matched.has(id))matched.set(id,file);
          break;
        }
      }
    }
    return matched;
  }
  function localFiles(){
    dialog('用自己的音檔練習',`<p>選擇至少 5 首 ${esc(artist.name)} 的歌曲。用歌名當檔名，例如「${esc(tracks[0]?.title)}.mp3」。</p>
      <input type="file" multiple accept="audio/*,.m4a,.flac,.opus" class="field" aria-label="選擇本機音檔" id="gm-files">
      <p id="gm-match-files" role="status"></p><small>音檔只在這台裝置播放，離開這局即釋放。成績不列入匿名榜。</small>
      <div class="gm-actions"><button type="button" class="primary" id="gm-start-files" disabled>開始聽歌練習</button></div>`);
    const input=$('#gm-files'),go=$('#gm-start-files'),report=$('#gm-match-files');
    let matched;
    input.onchange=()=>{
      matched=matchFiles(tracks,input.files);
      go.disabled=matched.size<5;
      report.textContent=`選了 ${input.files.length} 個檔案，配對到 ${matched.size} 首不同歌曲。`+(go.disabled?'請一次選取至少 5 首能配對的音檔。':'');
    };
    go.onclick=()=>{dlg.close();start(false,matched)};
    dlg.addEventListener('close',()=>{input.value='';input.onchange=null;go.onclick=null},{once:true});
  }
  function localClip(){
    const ticket=++series;
    stopMedia();
    const file=round.files.get(round.song.id);
    $('#gm-clip').innerHTML=`${cardArt()}<h2>聽聽看，這是哪一首？</h2><p role="status" id="gm-signal">正在讀取本機音檔…</p>${btn('lobby','返回遊戲','text-btn')}`;
    const audio=new Audio();
    fileAudio=audio;fileURL=URL.createObjectURL(file);
    const failed=()=>{
      if(ticket!==series)return;
      series++;stopMedia();
      $('#gm-clip').innerHTML=`<h2>無法播放這份音檔</h2><p>請確認音訊格式可播放，且長度至少有 5 秒。</p><div class="gm-actions">${btn('files','重選音檔')}${btn('replay','重試')}${btn('lobby','返回遊戲')}</div>`;
    };
    const complete=()=>{
      if(ticket!==series)return;
      const current=++series;
      stopMedia();reveal(current);
    };
    audio.onerror=failed;
    audio.onloadedmetadata=()=>{
      if(ticket!==series)return;
      if(!Number.isFinite(audio.duration)||audio.duration<5)return failed();
      const from=Math.min(45,Math.floor(audio.duration*.21),audio.duration-5);
      audio.currentTime=from;
      watch=setInterval(()=>{
        if(ticket!==series)return;
        const elapsed=audio.currentTime-from;
        if(elapsed>=5)return complete();
        $('#gm-signal').textContent='聆聽中　'+Math.min(5,Math.ceil(5-elapsed))+' 秒';
      },50);
      audio.onended=()=>audio.currentTime-from>=4.95?complete():failed();
    };
    sound?.resume().catch(()=>{});
    audio.src=fileURL;
    audio.play().catch(failed);
  }

  async function start(ranked,files=null){
    leave();screen='quiz';
    const ticket=series;
    if(mode==='listen'){
      try{sound=new AudioContext();sound.resume().catch(()=>{})}catch{}
      if(!files)loadYT().catch(()=>{});
    }
    round={ranked,files,removed:[],rows:[],group:files?[...files.keys()].map(getSong):mode==='picture'?visual:playable};
    render(busy('正在準備五首歌…'),true);
    if(ranked){
      try{
        let playerKey=read('games.key','');
        if(!/^[a-f0-9-]{36}$/.test(playerKey)){playerKey=crypto.randomUUID();write('games.key',playerKey)}
        const x=await request({action:'start',player:playerKey});
        if(ticket!==series)return;
        if(!x.token||!getSong(x.song))throw Error();
        Object.assign(round,{token:x.token,code:x.code,next:x.song});
        write('games.code.'+tag(),x.code);
      }catch{
        if(ticket!==series)return;
        leave();screen='unavailable';
        render(`<div class="gm-panel gm-pad"><h2>匿名榜暫時無法連線</h2><p>可以先玩本機練習，這局不會送出成績。</p><div class="gm-actions">${btn('ranked','重試','primary')}${btn('practice','自己練習')}${btn('lobby','返回遊戲')}</div></div>`);
        return;
      }
    }
    prepare();
  }
  function gameFrame(body){
    const n=round.rows.length;
    render(`<div class="gm-stage">${topBar('猜歌挑戰','quit')}
      <div class="gm-bar gm-round"><strong>${esc(artist.name)} ・ ${round.ranked?'匿名 #'+esc(round.code):'本機練習'}</strong>
      <span>第 ${Math.min(5,n+1)} / 5 題</span></div>
      <div class="gm-progress">${[0,1,2,3,4].map(i=>`<i class="${i<n?round.rows[i].hit?'hit':'wrong':i===n?'now':''}"></i>`).join('')}</div>
      <section class="gm-panel gm-pad gm-question">${body}</section></div>`,true);
  }
  async function prepare(){
    const ticket=++series;
    round.phase='loading';round.sources=null;round.picture='';round.options=[];
    const used=new Set([...round.rows.map(r=>r.song),...(round.removed||[])]);
    round.song=round.ranked?getSong(round.next):mixed(round.group.filter(t=>!used.has(t.id)))[0];
    if(!round.song){offline();return prepare()}
    const t=round.song;
    if(mode==='listen'){
      clipIndex=0;
      gameFrame(`<div class="gm-listen" id="gm-clip">${cardArt()}<h2>準備好就閉上眼睛</h2><p>先聽 5 秒，再睜眼選歌名。${round.files?'使用本機音檔。':'若沒有聲音，請按 YouTube 播放鍵。'}</p>${btn('listen','播放片段','primary')}</div>`);
      return;
    }
    gameFrame(busy('正在載入封面…'));
    const src=art(media(t));
    const image=new Image();
    image.src=src;
    const ok=await Promise.race([image.decode().then(()=>image.naturalWidth>=320).catch(()=>false),new Promise(r=>setTimeout(()=>r(false),3800))]);
    if(ticket!==series)return;
    if(ok)round.picture=src;
    reveal(ticket);
  }
  async function replaceClip(){
    const ticket=++series;
    stopMedia();
    round.removed.push(round.song.id);
    gameFrame(busy('保留目前的成績，正在換歌…'));
    if(round.ranked){
      try{
        const res=await post('replace');
        if(ticket!==series)return;
        if(!getSong(res.song))throw Error();
        round.next=res.song;
      }catch{if(ticket!==series)return;offline()}
    }
    if(ticket===series)prepare();
  }
  async function listen(){
    if(round.files)return localClip();
    const ticket=++series;
    stopMedia();
    const here=()=>ticket===series&&$('#gm-clip');
    const sources=round.sources||videos(round.song);
    const failure=async problem=>{
      if(!here())return;
      const retry=++series;
      stopMedia();
      if(++clipIndex<sources.length&&problem!=='library'){listen();return}
      if(!round.sources&&problem!=='library'){
        const tried=new Set(sources);
        $('#gm-clip').innerHTML=busy('正在尋找同一首歌的其他官方音源…');
        const matches=await Promise.race([
          findPlayableVersions(round.song,tried).catch(()=>[]),
          new Promise(ok=>setTimeout(()=>ok([]),4500))
        ]);
        if(retry!==series)return;
        round.sources=sources.concat(matches.map(v=>v.id).filter(validVideo).slice(0,2));
        if(clipIndex<round.sources.length){listen();return}
      }
      const change=round.removed.length<Math.min(3,round.group.length-5)?btn('swap','保留成績換一首','primary'):'';
      const description={
        5:'瀏覽器無法播放這段 YouTube 影音。',
        100:'YouTube 已移除影片，或影片目前為私人影片。',
        101:'影片擁有者限制在其他網站播放。',
        150:'影片擁有者限制在其他網站播放。',
        153:'YouTube 無法確認播放器來源。',
        library:'YouTube 播放器尚未載入，請確認瀏覽器是否允許 YouTube。',
        stalled:'播放器未能讀取這段音樂，這題還沒開始計時。'
      }[problem]||'這題還沒開始計時。可以重試，或另開一局看圖練習。';
      $('#gm-clip').innerHTML=`<h2>這個片段目前無法播放</h2><p>${description}</p><div class="gm-actions">${change}${btn('replay','重新播放')}${btn('files','用本機音檔')}${btn('instead','改玩看圖練習')}${btn('lobby','返回遊戲')}</div>`;
    };
    sound?.resume().catch(()=>{});
    $('#gm-clip').innerHTML=busy('播放器準備中…');
    try{
      const id=sources[clipIndex];
      if(!id)return failure('missing');
      const start=Math.min(45,Math.max(0,Math.floor((round.song.duration||150)*.21)));
      const api=await loadYT();
      if(!here())return;
      const url=new URL('https://www.youtube.com/embed/'+id);
      url.search=new URLSearchParams({enablejsapi:'1',origin:location.origin,playsinline:'1',rel:'0',hl:'zh-TW',start:String(start)});
      $('#gm-clip').innerHTML=`<p id="gm-signal" role="status">準備閉眼，播放完畢會有兩聲提示。</p>
        <div class="gm-frame"><iframe id="gm-yt" src="${esc(url.href)}" title="YouTube 猜歌片段" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
        <p>若未自動播放，請按播放器內的播放鍵。</p><div class="gm-actions">${btn('replay','重試','text-btn')}${btn('instead','改玩看圖練習','text-btn')}</div>`;
      let played=0,previous=null,lastProgress=Date.now(),ready=false,manual=false;
      player=new api.Player($('#gm-yt'),{events:{
        onReady:e=>{
          if(!here())return;
          ready=true;lastProgress=Date.now();
          e.target.playVideo();
        },
        onAutoplayBlocked:()=>{
          if(!here())return;
          manual=true;
          $('#gm-signal').textContent='瀏覽器需要你按下播放鍵。按下後請閉眼聽歌。';
        },
        onError:e=>failure(e.data),
        onStateChange:e=>{if(!here())return;if(e.data===0)failure('ended')}
      }});
      watch=setInterval(()=>{
        if(!here())return;
        if(!ready){if(Date.now()-lastProgress>11000)failure('stalled');return}
        const state=player.getPlayerState();
        if(manual&&state!==1){lastProgress=Date.now();return}
        if(Date.now()-lastProgress>18000){failure('stalled');return}
        if(state!==1){previous=null;return}
        if(manual){manual=false;lastProgress=Date.now()}
        const actual=player.getVideoData?.()?.video_id;
        if(actual&&actual!==id){failure('mismatch');return}
        const at=player.getCurrentTime();
        if(previous!==null&&at>previous&&at-previous<.75){played+=at-previous;lastProgress=Date.now()}
        previous=at;
        $('#gm-signal').textContent='聆聽中　'+Math.max(0,Math.ceil(5-played))+' 秒';
        if(played>=5){
          const current=++series;stopMedia();
          $('#gm-clip').innerHTML=busy('準備作答…');reveal(current);
        }
      },80);
    }catch{failure('library')}
  }

  function hint(t){
    const units=name=>Array.from(name.replace(/\s/g,''));
    const chars=units(t.title);
    const same=round.options.map(getSong).filter(x=>x!==t&&units(x.title).length===chars.length);
    let count=1;
    while(count<chars.length&&same.some(x=>units(x.title).slice(0,count).join('')===chars.slice(0,count).join('')))count++;
    if(count>1)return '歌名有 '+chars.length+' 個字元，開頭是「'+esc(chars.slice(0,count).join(''))+'」';
    return `歌名有 ${chars.length} 個字元${chars.length>1?'，第一個是「'+esc(chars[0])+'」':t.album?'，收錄於《'+esc(t.album)+'》':'，字元類別是'+(/[\u4e00-\u9fff]/u.test(chars[0])?'漢字':'假名或其他文字')}`;
  }
  async function post(action,extra={}){
    return request({action,token:round.token,round:round.rows.length,...extra});
  }
  async function reveal(ticket){
    const t=round.song;
    if(round.ranked){
      try{
        const res=await post('reveal');if(ticket!==series)return;
        if(!Array.isArray(res.options)||!res.options.includes(t.id)||!res.options.every(getSong))throw Error();
        round.options=res.options;
      }catch{if(ticket!==series)return;offline()}
    }
    if(!round.ranked)round.options=mixed([t,...mixed(round.group.filter(s=>s.id!==t.id)).slice(0,3)]).map(s=>s.id);
    const picture=round.picture?`<img class="gm-cover" src="${round.picture}" alt="猜歌題目的官方縮圖">`:'';
    gameFrame(`<div class="gm-bar"><h2>${mode==='listen'?'剛才聽到哪首歌？':picture?'這是哪首歌？':'從歌名提示猜猜看'}</h2><b id="gm-clock">15.00 秒</b></div>
      <div class="gm-tick"><i></i></div>${picture}
      <p class="gm-hint" id="gm-hint">${mode==='listen'?'選出剛才播放的曲名。':picture?'5 秒後會出現歌名提示。':hint(t)}</p>
      <div class="gm-options">${round.options.map((id,i)=>btn('answer',`<b>${i+1}</b><span lang="ja">${title(id)}</span>`,'gm-option',`data-id="${i}"`)).join('')}</div>
      <div id="gm-feedback" role="status"></div>`);
    if(mode==='listen')chime();
    if(window.innerHeight<$('#gm-feedback').getBoundingClientRect().bottom){
      $('.gm-question').scrollIntoView({block:'start',behavior:'instant'});
    }
    round.began=performance.now();round.phase='playing';
    let shown=false;
    timer=setInterval(()=>{
      const elapsed=performance.now()-round.began;
      if(elapsed>=15000){answer(-1);return}
      $('#gm-clock').textContent=sec(15000-elapsed);
      $('.gm-tick i').style.width=(100-elapsed/150)+'%';
      if(picture&&!shown&&elapsed>=5000){shown=true;$('#gm-hint').innerHTML=hint(t)}
    },50);
  }
  async function answer(i){
    if(round?.phase!=='playing')return;
    const ticket=series;
    round.phase='checking';clearInterval(timer);
    let ms=Math.round(performance.now()-round.began);
    if(ms>=15000)i=-1;
    const t=round.song;
    let hit=round.options[i]===t.id;
    const buttons=[...main.querySelectorAll('.gm-option')];
    buttons.forEach(b=>b.disabled=true);
    $('#gm-clock').textContent=sec(Math.min(ms,15000));
    $('#gm-feedback').innerHTML=busy('確認答案中…');
    if(round.ranked){
      try{
        const res=await post('answer',{choice:i});
        if(ticket!==series)return;
        if(typeof res.hit!=='boolean'||(!res.finished&&!res.next))throw Error();
        hit=res.hit;ms=res.ms;round.next=res.next;top=res.board;
      }catch{if(ticket!==series)return;offline()}
    }
    round.rows.push({song:t.id,hit,ms:hit?ms:16500});
    buttons.forEach((b,j)=>b.classList.add(round.options[j]===t.id?'correct':j===i?'incorrect':'other'));
    const last=round.rows.length===5;
    const finalMsg=hit?'答對了！ '+sec(ms):i===-1?'時間到':round.options[i]===t.id?'作答逾時':'這題猜錯了';
    $('#gm-feedback').innerHTML=`<div class="gm-bar"><div><strong>${finalMsg}</strong>　〈${title(t.id)}〉</div>${btn(last?'finish':'next',last?'查看成績':'下一題','primary')}</div>`;
    $('#gm-clock').textContent=hit?sec(ms):'未得分';
    $('.gm-hint').textContent=t.album||artist.name;
    $('#gm-feedback button').focus({preventScroll:true});
    $('#gm-feedback').scrollIntoView({block:'nearest'});
    round.phase='review';
    if(last)rememberScore();
  }
  function rememberScore(){
    const wins=round.rows.filter(r=>r.hit).sort((a,b)=>a.ms-b.ms);
    const record={hits:wins.length,total:round.rows.reduce((sum,x)=>sum+x.ms,0),fastest:wins[0]?.ms,song:wins[0]?.song,date:new Date().toLocaleString('zh-TW')};
    round.record=record;
    if(wins.length){
      history=[record,...getHistory()].slice(0,50);
      if(!write('games.scores.'+tag(),history))notice('此瀏覽器無法儲存本機紀錄。');
    }
  }
  function finish(){
    const {record:r,rows,ranked,code,reason}=round;
    round.phase='done';screen='result';
    render(`<div class="gm-stage"><section class="gm-panel gm-pad"><span class="eyebrow">${esc(artist.name)}　/　${mode==='picture'?'看圖猜歌':'閉眼聽歌'}</span>
      <h1>答對 ${r.hits} / 5 題</h1><p>最快 ${sec(r.fastest)}　·　總耗時 ${sec(r.total)}</p><small>${ranked?r.hits?'本局已送交匿名榜，代號 #'+esc(code)+'。各榜取最佳成績。':'本局未答對，不列入匿名榜。':reason||'本機練習，不列入匿名榜。'}</small>
      <div class="gm-results">${rows.map(x=>`<a href="${songHref(x.song)}">${thumb(getSong(x.song))}<strong>${title(x.song)}</strong><small>${x.hit?sec(x.ms):'未答對'}　跟唱</small></a>`).join('')}</div>
      <div class="gm-actions">${btn(ranked?'ranked':'practice','再玩一局','primary')}${btn('lobby','返回遊戲')}${link('duel','愛曲對決')}</div></section>
      <section class="gm-panel gm-board" id="gm-board"></section></div>`,true);
    personal=!ranked;
    if(!top&&!personal)loadBoard();else drawBoard();
  }


  const duelKey=()=>'games.duel.'+artist.id;
  const orderKey=()=>'games.order.'+artist.id;
  const validIds=ids=>Array.isArray(ids)&&ids.length>=2&&ids.length<=32&&new Set(ids).size===ids.length&&ids.every(id=>tracks.some(t=>t.id===id));
  function newDraw(n){
    const lottery=mixed(playable);
    draft=lottery.concat(mixed(tracks.filter(t=>!playable.includes(t)))).slice(0,n).map(t=>t.id);
  }
  function setupDuel(keep=false){
    leave();screen='duelSetup';
    const saved=read(duelKey(),null);
    duel=validIds(saved?.ids)&&Array.isArray(saved.votes)&&saved.votes.length<=160&&saved.votes.every(v=>v===0||v===1)?saved:null;
    if(!keep)newDraw(8);
    render(`${topBar('愛曲對決')}<section class="gm-panel"><div class="gm-banner rose"><div><span>SONG SORTER</span><h2>哪一首最讓你心動？</h2><p>每輪選出更喜歡的一首，最後排出所有參賽歌曲的名次。</p></div>${cardArt(true)}</div>
      <div class="gm-pad">${duel?`<div class="gm-bar gm-resume"><p>上次選了 ${duel.ids.length} 首，已完成 ${duel.votes.length} 回合。</p>${btn('resume','繼續對決','primary gm-coral')}</div>`:''}
      <div class="gm-bar"><h2>參賽曲目</h2>${validIds(read(orderKey(),null))?btn('saved','上次的愛曲榜','text-btn'):''}</div>
      <div class="gm-actions">${[4,8,16,32].filter(n=>n<=tracks.length).map(n=>btn('size',n+' 首','gm-pill',`data-id="${n}" aria-pressed="${draft.length===n}"`)).join('')}
      ${btn('draw',ic('shuffle',16)+' 重新抽歌','text-btn')}${btn('custom','自己選歌','text-btn')}</div>
      <div class="gm-draw">${draft.map(id=>`<span>${title(id)}</span>`).join('')}</div>
      <div class="gm-actions">${btn('begin','開始對決','primary gm-coral',draft.length<2?'disabled':'')}${link('guess','回音樂遊戲')}<small>共 ${draft.length} 首，最多 ${maxRounds(draft.length)} 回合。進度會自動儲存。</small></div></div></section>`,true);
  }
  function maxRounds(n){
    let total=0;
    for(let width=1;width<n;width*=2){
      for(let i=0;i+width<n;i+=2*width)total+=Math.min(2*width,n-i)-1;
    }
    return total;
  }
  function customize(){
    const picks=new Set(draft);
    dialog('自己選歌',`<div class="gm-bar"><span id="gm-count"></span><button class="text-btn" id="gm-clear">清空選擇</button></div>
      <label class="gm-search">${ic('search')}<input type="search" id="gm-find" placeholder="輸入歌名" aria-label="搜尋參賽曲目"></label>
      <div id="gm-list"></div><button id="gm-apply" class="primary gm-coral">使用這些歌</button>`);
    const input=$('#gm-find'),box=$('#gm-list');
    function update(){
      $('#gm-count').textContent='已選 '+picks.size+' 首，請選 2 至 32 首';
      $('#gm-apply').disabled=picks.size<2;
      box.querySelectorAll('input').forEach(x=>x.disabled=!x.checked&&picks.size>=32);
    }
    function filter(){
      const q=norm(input.value);
      box.innerHTML=tracks.filter(t=>[t.title,...(t.titleAliases||[])].some(x=>norm(x).includes(q))).map(t=>
        `<label class="gm-select"><input type="checkbox" value="${esc(t.id)}" ${picks.has(t.id)?'checked':''}> ${esc(t.title)}</label>`).join('')||'<p>沒有符合的歌名。</p>';
      update();
    }
    box.onchange=e=>{const x=e.target;x.checked?picks.add(x.value):picks.delete(x.value);update()};
    input.oninput=filter;
    $('#gm-apply').onclick=()=>{draft=[...picks];dlg.close();setupDuel(true)};
    $('#gm-clear').onclick=()=>{picks.clear();filter()};
    filter();input.focus();
  }
  function beginDuel(){
    duel={ids:mixed(draft),votes:[]};playDuel();
  }
  function playDuel(){
    screen='duel';
    const {ids,votes}=duel;
    const result=compareSongs(ids,votes);
    if(result.order){
      if(write(orderKey(),result.order))write(duelKey(),null);
      else notice('此裝置無法儲存榜單，請複製排名。');
      return showOrder(result.order,true);
    }
    if(!write(duelKey(),duel)&&!duel.warned){
      notice('此裝置無法儲存進度，請在本頁完成。');duel.warned=true;
    }
    render(`<div class="gm-stage gm-wide"><div class="gm-bar"><h1>愛曲對決</h1>${btn('pause','儲存並離開','text-btn')}</div>
      <div class="gm-bar gm-round"><strong>${esc(artist.name)} ・ ${ids.length} 首</strong><span>第 ${votes.length+1} 回合${result.remaining===2?' ・ 最後排序':''}</span></div>
      <h2 class="gm-prompt">這兩首，你更喜歡哪一首？</h2>
      <div class="gm-match">${result.pair.map((id,i)=>{
        const t=getSong(id);
        return `<article class="gm-panel"><button data-gm="vote" data-id="${i}" class="gm-song" aria-label="選擇 ${title(id)}">${thumb(t)}
          <strong lang="ja">${title(id)}</strong><small>${esc(t.album||t.artist)}</small><span>${ic('check',17)} 選這首</span></button>
          ${media(t)?btn('preview',ic('play',14)+' 試聽','gm-preview',`data-id="${esc(id)}"`):`<a class="gm-preview" target="_blank" rel="noopener noreferrer" href="${songHref(id)}">查看歌曲 ${ic('external',15)}</a>`}</article>`;
      }).join('')}<b aria-hidden="true">VS</b></div>
      <div class="gm-bar gm-round">${btn('undo','回上一步','outline',!votes.length?'disabled':'')}<small>按 1 或 2 也能選歌</small></div></div>`);
  }
  function preview(id){
    const t=getSong(id),source=videos(t)[0];if(!source)return;
    dialog(t.title,`<div class="gm-frame"><iframe title="${title(id)} 官方影片" src="https://www.youtube.com/embed/${source}?autoplay=1&amp;playsinline=1&amp;rel=0" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe></div>
      <div class="gm-actions">${external('https://www.youtube.com/watch?v='+source,'在 YouTube 開啟')}<button class="outline" data-action="close">回到對決</button></div>`);
    const frame=dlg.querySelector('iframe');
    dlg.addEventListener('close',()=>frame.remove(),{once:true});
  }
  let order=[];
  function showOrder(ids,current=false){
    if(!validIds(ids)){notice('這份榜單已不在裝置上。');return}
    order=ids;screen='order';
    render(`<div class="gm-stage"><section class="gm-panel"><div class="gm-banner rose"><div><span>${esc(artist.name)} ・ TOP ${order.length}</span><h1>我的愛曲榜</h1><p>冠軍　〈${title(order[0])}〉</p></div>${cardArt(true)}</div>
      <div class="gm-pad"><div class="gm-actions">${btn('copy','複製排名','primary gm-coral')}${btn('pause','重新選歌')}${link('guess','回音樂遊戲')}${current?btn('undo','回上一步','text-btn'):''}</div>
      <ol class="gm-ranking">${order.map((id,i)=>`<li><b>${i+1}</b>${thumb(getSong(id))}<strong>${title(id)}</strong>
        <a href="${songHref(id)}" class="text-btn" aria-label="跟唱 ${title(id)}">跟唱</a></li>`).join('')}</ol></div></section></div>`,true);
  }
  async function copyOrder(){
    const message=[artist.name+' ｜ 我的愛曲榜',...order.map((id,i)=>(i+1)+'. '+getSong(id).title),'音葉 OTOHA '+location.origin+location.pathname+'#games/duel/'+artist.id].join('\n');
    try{await navigator.clipboard.writeText(message);notice('已複製排名和遊戲連結')}
    catch{dialog('複製排名',`<textarea aria-label="我的愛曲榜" readonly class="field" rows="10">${esc(message)}</textarea>`);dlg.querySelector('textarea').select()}
  }
  let votedAt=0;
  function vote(side){
    if(screen!=='duel'||performance.now()-votedAt<260)return;
    votedAt=performance.now();
    duel.votes.push(side);playDuel();
  }
  document.addEventListener('keydown',e=>{
    if(dlg.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!screen||!['1','2','3','4'].includes(e.key))return;
    if(screen==='quiz')answer(Number(e.key)-1);
    if(screen==='duel'&&Number(e.key)<=2)vote(Number(e.key)-1);
  });
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-gm]');
    if(!el||!screen)return;
    const {gm,id}=el.dataset;
    switch(gm){
      case 'artist':artistDialog();break;
      case 'select':changeArtist(id);break;
      case 'mode':if(mode!==id){mode=id;write('games.mode',mode);lobby()}break;
      case 'scope':personal=id==='local';drawBoard();break;
      case 'kind':kind=id;drawBoard();break;
      case 'retryBoard':loadBoard();break;
      case 'lobby':lobby();window.scrollTo(0,0);break;
      case 'quit':dialog('結束這局？',`<p>未完成的挑戰不會列入排行榜。</p><div class="gm-actions"><button class="outline" data-action="close">繼續玩</button>${btn('end','結束這局','primary')}</div>`);break;
      case 'end':dlg.close();lobby();break;
      case 'ranked':case 'practice':start(gm==='ranked');break;
      case 'listen':case 'replay':clipIndex=0;listen();break;
      case 'files':localFiles();break;
      case 'swap':replaceClip();break;
      case 'instead':mode='picture';write('games.mode',mode);start(false);break;
      case 'answer':answer(+id);break;
      case 'next':if(round?.phase==='review')prepare();break;
      case 'finish':finish();break;
      case 'size':newDraw(+id);setupDuel(true);break;
      case 'draw':newDraw(draft.length);setupDuel(true);break;
      case 'custom':customize();break;
      case 'begin':if(duel?.votes.length)dialog('開始新的對決？',`<p>新對決會取代這位歌手尚未完成的進度。</p><div class="gm-actions"><button class="outline" data-action="close">取消</button>${btn('replace','開始新對決','primary gm-coral')}</div>`);else beginDuel();break;
      case 'replace':dlg.close();beginDuel();break;
      case 'resume':playDuel();break;
      case 'vote':vote(+id);break;
      case 'undo':if(duel?.votes.length){duel.votes.pop();playDuel()}break;
      case 'pause':setupDuel();break;
      case 'saved':showOrder(read(orderKey(),[]));break;
      case 'preview':preview(id);break;
      case 'copy':copyOrder();break;
    }
  });
  document.addEventListener('error',e=>{
    if(e.target?.matches?.('.gm-artwork img'))e.target.remove();
  },true);
  window.OtohaGames={open,leave,home};
})();

