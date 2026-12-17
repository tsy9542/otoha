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
    <div class="gm-promo">${['guess','duel'].map((tag,i)=>`<a class="gm-banner ${i?'rose':''}" href="#games/${tag}"><div><h3>${i?'愛曲對決':'猜歌挑戰'}</h3><p>${i?'兩首選一首，排出你的愛曲榜。':'聽 5 秒，挑戰你的猜歌速度。'}</p></div>${cardArt(i)}</a>`).join('')}</div></section>`;

  const trio=['kitani','yonezu','natori'],mode='clip';
  let artist,tracks,playable,screen,round,duel,draft,history,top,personal=false,kind='total';
  let series=0,timer,sound,advance,activeNode;
  const validVideo=v=>typeof v==='string'&&/^[\w-]{11}$/.test(v);
  const videos=t=>[...new Set([t.video,verifiedAudio(t)].filter(validVideo))];
  const sec=n=>Number.isFinite(n)?(n/1000).toFixed(2)+' 秒':'—';
  const media=t=>videos(t)[0];
  const art=v=>'https://i.ytimg.com/vi/'+encodeURIComponent(v)+'/hqdefault.jpg';
  const title=id=>esc(getSong(id)?.title||'未收錄曲目');
  const tag=()=>artist.id+'.'+mode;
  const btn=(action,label,cls='outline',attrs='')=>`<button type="button" class="${cls}" data-gm="${action}" ${attrs}>${label}</button>`;
  const link=(page,label,cls='outline')=>`<a class="${cls}" href="#games/${page}/${page==='guess'&&!trio.includes(artist.id)?'natori':artist.id}">${label}</a>`;
  const busy=msg=>`<p class="gm-busy" role="status">${msg}</p>`;
  const pickArtist=()=>btn('artist',`${ic('headphones',18)} <span>${esc(artist.name)}</span> ${ic('more',17)}`,'gm-artist','aria-label="選擇歌手，目前是'+esc(artist.name)+'"');
  const thumb=t=>`<span class="gm-artwork">${ic('disc',42)}${media(t)?`<img alt="" src="${art(media(t))}" loading="lazy">`:''}</span>`;
  const topBar=(label,back='')=>`<div class="gm-bar"><h1>${label}</h1>${back?btn(back,'結束這局','text-btn'):pickArtist()}</div>`;
  function render(body,scroll=false){
    main.innerHTML=`<div class="wrap page gm">${crumb('#home','探索音樂')}${body}</div>`;
    if(scroll)window.scrollTo(0,0);
  }
  function stopMedia(){
    clearTimeout(advance);
    if(activeNode){
      activeNode.onended=null;
      try{activeNode.stop();activeNode.disconnect()}catch{}
      activeNode=null;
    }
  }
  function leave(){
    series++;clearInterval(timer);stopMedia();
    if(sound){sound.onstatechange=null;sound.close().catch(()=>{});sound=null}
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
    const seen=new Set(),originals=new Set();
    playable=tracks.filter(t=>{
      const v=media(t);
      if(!v||seen.has(v)||/\b(live|remix|acoustic)\b/i.test(t.title))return false;
      const base=norm(t.title.replace(/\s*[(（](?:feat\.|.*?edit|.*?ver\.?|acapella|ballad|demo|.*?version).*$/i,''));
      if(originals.has(base))return false;
      originals.add(base);seen.add(v);return true;
    });
  }
  function open(path){
    leave();
    const [page,id]=path.split('/');
    const isDuel=page==='duel',key=isDuel?'games.artist':'games.guess.artist';
    const selected=id||read(key,'natori');
    artist=artistData.find(a=>a.id===selected&&(isDuel||trio.includes(a.id)))||artistData.find(a=>a.id==='natori');
    write(key,artist.id);selectTracks();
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
    const url='#games/duel/'+id;
    if(location.hash!==url)location.hash=url;
  }
  function getHistory(){
    const list=read('games.scores.'+tag(),[]);
    return Array.isArray(list)?list.filter(x=>x&&Number.isFinite(x.total)&&Number.isInteger(x.hits)&&getSong(x.song)).slice(0,50):[];
  }
  function lobby(){
    leave();screen='lobby';personal=false;history=getHistory();top=null;
    deck=new Map();pack=new Map();
    const other=artistData.find(a=>a.id===read('games.artist',''))||artist;
    render(`<div class="gm-bar"><h1>音樂遊戲</h1></div><div class="gm-grid">
      <section class="gm-panel"><div class="gm-banner"><div><span>GUESS THE SONG</span><h2>猜歌挑戰</h2><p>聽 5 秒，猜猜是哪一首？</p></div>${cardArt()}</div>
        <div class="gm-pad"><div class="gm-choices gm-trio" role="group" aria-label="猜歌歌手">${trio.map(id=>btn('pick',esc(artistData.find(a=>a.id===id).name),'',`data-id="${id}" aria-pressed="${artist.id===id}"`)).join('')}</div>
        <p>連猜 5 題，播完片段再四選一。每題有 15 秒作答。</p>
        <div id="gm-deck" aria-live="polite">${busy('讀取片段中…')}</div></div>
      </section>
      <section class="gm-panel"><div class="gm-banner rose"><div><span>SONG SORTER</span><h2>愛曲對決</h2><p>每回合兩首，選你更愛的那首</p></div>${cardArt(true)}</div>
        <div class="gm-pad"><p>選一位喜歡的歌手，挑出 2 到 32 首歌。兩兩比完，就能分享你的專屬愛曲榜。</p>
        <div class="gm-actions">${btn('artist',ic('headphones',18)+' 選擇對決歌手','primary gm-coral')}
        <a class="outline" href="#games/duel/${esc(other.id)}">${esc(other.name)} 的對決</a></div>
        <small>所有站內歌手都能參加。進度儲存在這台裝置，隨時可以繼續。</small></div>
      </section></div><section class="gm-panel gm-board" id="gm-board"></section>`);
    loadDeck(series);loadBoard();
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
    box.innerHTML=`<div class="gm-bar"><h2>${ic('trophy',24)} ${esc(artist.name)} <span>· 5 秒猜歌</span></h2>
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
      const clean=base.replace(/\s*[(（\[](?:Official |Music |Audio|MV|Lyric).*$/i,'');
      const names=[raw,base,clean,...clean.split(/\s*[-–—]\s*|[「」]/u)];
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
  // Decode only inside the browser. Save a five-second mono waveform, never the
  // original file, tags, cover or filename. Use a fresh index for each artist.
  const RATE=24000,SAMPLES=5*RATE,memory=new Map();
  let deck,pack,dbTask,volatile=false;
  function cutClip(audio,random=Math.random){
    const rate=audio.sampleRate,spare=audio.length-5*rate;
    if(spare<0||!audio.numberOfChannels)throw Error('short');
    const left=audio.getChannelData(0),right=audio.numberOfChannels>1?audio.getChannelData(1):left;
    const mono=i=>(left[i]+right[i])*.5;
    const windows=[];
    for(let n=0;n<=24;n++){
      const start=Math.round(spare*n/24);
      let active=0,power=0;
      for(let part=0;part<10;part++){
        let sum=0;
        for(let j=0;j<240;j++){
          const i=start+Math.floor((240*part+j)*rate/480);
          sum+=mono(i)**2;
        }
        if(sum>.001)active++;
        power+=sum;
      }
      if(active>=7&&power>.05)windows.push({start,score:active*Math.sqrt(power)*(n>=4&&n<=18?1:.6)});
    }
    if(!windows.length)throw Error('silent');
    const threshold=Math.max(...windows.map(x=>x.score))*.68;
    const choices=windows.filter(w=>w.score>=threshold);
    const offset=choices[Math.floor(random()*choices.length)].start;
    let peak=0,energy=0;
    for(let i=offset;i<offset+5*rate;i++){
      const x=mono(i);
      peak=Math.max(peak,Math.abs(x));energy+=x*x;
    }
    if(!(peak>.001&&energy/(5*rate)>1e-6))throw Error('silent');
    const gain=32767*Math.min(.91/peak,.135/Math.sqrt(energy/(rate*5)),12);
    const out=new Int16Array(SAMPLES);
    for(let i=0;i<SAMPLES;i++){
      const k=offset+Math.floor(i*rate/RATE);
      out[i]=Math.round(mono(k)*gain*Math.min(1,i/(RATE*.035),(SAMPLES-1-i)/(RATE*.1)));
    }
    return out;
  }
  async function storage(mode,fn){
    if(!dbTask)dbTask=new Promise((ok,fail)=>{
      const r=indexedDB.open('otoha-audio-quiz',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('clips');
      r.onblocked=r.onerror=()=>fail(Error('storage'));
      r.onsuccess=()=>{r.result.onversionchange=()=>{r.result.close();dbTask=null};ok(r.result)};
    });
    const db=await dbTask;
    return new Promise((ok,fail)=>{
      const tx=db.transaction('clips',mode);
      const r=fn(tx.objectStore('clips'));
      tx.oncomplete=()=>ok(r.result);
      tx.onerror=tx.onabort=()=>fail(Error('storage'));
    });
  }
  const range=a=>IDBKeyRange.bound(a+'/',a+'/\uffff');
  async function loadDeck(ticket){
    const a=artist.id;
    const manifest=fetchJSON('/quiz-clips.json',3200).catch(()=>null);
    let keys=[];
    try{keys=await storage('readonly',s=>s.getAllKeys(range(a)))}catch{volatile=true}
    if(ticket!==series)return;
    for(const {id} of tracks){
      const key=a+'/'+id;
      if(memory.has(key)||keys.includes(key))deck.set(id,key);
    }
    paintDeck();
    const names=(await manifest)?.[a];
    if(ticket!==series||!names)return;
    for(const {id} of tracks){
      if(typeof names[id]==='string'&&/^[a-f0-9]{32}\.mp3$/.test(names[id])){
        pack.set(id,names[id]);
        if(!deck.has(id))deck.set(id,null);
      }
    }
    paintDeck();
  }
  async function readClip(id,ctx){
    const key=deck.get(id);
    if(key){
      const x=memory.get(key)||await storage('readonly',s=>s.get(key)).catch(()=>null);
      if(x instanceof Int16Array&&x.length===SAMPLES&&x.some(v=>v!==0))return x;
    }
    if(!pack.has(id))throw Error('missing');
    const result=await fetch('/quiz-clips/'+pack.get(id),{credentials:'omit',signal:AbortSignal.timeout(6000)});
    if(!result.ok)throw Error('missing');
    const bytes=await result.arrayBuffer();
    if(bytes.byteLength>512000)throw Error('size');
    return cutClip(await ctx.decodeAudioData(bytes));
  }
  function paintDeck(){
    const box=$('#gm-deck');if(!box||screen!=='lobby')return;
    const n=deck.size,ready=n>=5,own=[...deck.values()].some(Boolean);
    box.innerHTML=`<div class="gm-bar"><b>${ready?'已備妥 '+n+' 首':n?'再加 '+(5-n)+' 首就能開局':'建立你的 5 秒曲庫'}</b>${own?btn('clear','清除本機片段','text-btn'):''}</div>
      ${ready?'':`<p>一次選取同一位歌手的${n?'':'至少 5 首'}音檔，自動剪成片段。${volatile?'關閉分頁後需重新加入。':'片段只存在這個瀏覽器，下次可直接玩。'}</p>`}
      <div class="gm-actions">${ready?btn('practice','開始猜歌','primary')+btn('ranked','挑戰匿名榜'):''}${btn('files',ready?'加入更多音檔':'選擇音檔',ready?'text-btn':'primary')}</div>
      <small>${ready?(volatile?'部分片段只在此分頁有效。':'')+'匿名挑戰會送出五首曲目代碼與作答，公開代號、成績和最快猜中的歌名。':'音檔和檔名都不會上傳。'}</small>`;
  }
  function localFiles(){
    const ticket=series,a=artist.id;
    dialog('加入猜歌曲庫',`<p>選取 ${esc(artist.name)} 的音檔，可一次選多首。用曲名作檔名即可，也能在下一步手動配對。</p>
      <div class="gm-drop"><input aria-label="選擇音檔" id="gm-files" type="file" accept="audio/*,.mp3,.m4a,.flac,.ogg,.wav,.opus,.aac,.webm" multiple>
      <small>MP3、M4A、WAV 等，每首至少 5 秒，單檔上限 100 MB。請使用有權使用的音檔。</small></div>
      <div id="gm-import" role="status"></div>`);
    const input=$('#gm-files'),box=$('#gm-import');
    input.onchange=()=>{
      const files=Array.from(input.files);
      if(!files.length)return;
      if(files.length>120){box.textContent='一次最多 120 首，請分批加入。';input.value='';return}
      const matched=matchFiles(tracks,files);
      const guessed=new Map([...matched].map(([id,f])=>[f,id]));
      const choices=tracks.map(t=>`<option value="${esc(t.id)}">${title(t.id)}</option>`).join('');
      box.innerHTML=`<p>配對到 ${matched.size} / ${files.length} 首。可修正曲名或略過檔案。</p>
        <div class="gm-pairings">${files.map(f=>`<label><span>${esc(f.name)}</span><select><option value="">略過</option>${choices}</select></label>`).join('')}</div>
        <div class="gm-actions"><button class="primary" id="gm-cut">擷取 5 秒片段</button><button data-action="close" class="text-btn">取消</button></div>`;
      const selectors=[...box.querySelectorAll('select')];
      selectors.forEach((s,i)=>s.value=guessed.get(files[i])||'');
      $('#gm-cut').onclick=async()=>{
        const jobs=selectors.map((s,i)=>[s.value,files[i]]).filter(([id])=>id);
        if(!jobs.length)return notice('請配對至少一首歌。');
        if(new Set(jobs.map(([id])=>id)).size!==jobs.length)return notice('每首歌只能配對一個音檔。');
        let ctx;
        try{ctx=new (window.AudioContext||window.webkitAudioContext)({sampleRate:RATE})}
        catch{return notice('這個瀏覽器無法處理音訊，請改用新版瀏覽器。')}
        input.disabled=true;
        const errors=[];
        let count=0;
        const stopped=()=>ticket!==series||!dlg.open||!box.isConnected;
        try{
          for(const [id,file] of jobs){
            if(stopped())return;
            box.textContent=`剪輯中　${count+errors.length+1} / ${jobs.length}`;
            try{
              if(file.size>100*1024*1024)throw Error('size');
              const pcm=cutClip(await ctx.decodeAudioData(await file.arrayBuffer()));
              if(stopped())return;
              const key=a+'/'+id;
              try{await storage('readwrite',s=>s.put(pcm,key));memory.delete(key)}
              catch{memory.set(key,pcm);volatile=true}
              if(ticket!==series)return;
              deck.set(id,key);count++;paintDeck();
            }catch(e){
              errors.push(title(id)+' · '+({silent:'音量太低',short:'不足 5 秒',size:'超過 100 MB'}[e.message]||'格式不支援或檔案損壞'));
            }
          }
        }finally{ctx.close().catch(()=>{})}
        if(stopped())return;
        if(!errors.length){dlg.close();notice(`已加入 ${count} 首猜歌片段。`);return}
        box.innerHTML=`<p>已加入 ${count} 首，下列音檔未加入。</p><div class="gm-pairings">${errors.join('<br>')}</div><button class="outline" data-action="close">完成</button>`;
        input.value='';input.disabled=false;
      };
    };
  }
  function clearClips(){
    const ticket=series,a=artist.id;
    dialog('清除本機片段？',`<p>只清除這台裝置上 ${esc(artist.name)} 的猜歌片段，保留成績和原始檔案。</p><div class="gm-actions"><button class="outline" data-action="close">取消</button><button class="primary" id="gm-delete">清除片段</button></div>`);
    $('#gm-delete').onclick=async()=>{
      let failed=false;
      try{await storage('readwrite',s=>s.delete(range(a)))}catch{failed=true}
      for(const key of memory.keys())if(key.startsWith(a+'/'))memory.delete(key);
      if(ticket===series){dlg.close();lobby();if(failed)notice('已清除暫存，無法確認瀏覽器的儲存狀態。')}
    };
  }
  async function start(ranked){
    if(deck.size<5)return lobby();
    leave();screen='quiz';
    const ticket=series;
    try{
      sound=new (window.AudioContext||window.webkitAudioContext)();
      sound.onstatechange=interruptClip;
      await sound.resume();
    }catch{if(ticket===series){lobby();notice('請允許瀏覽器播放音訊後重試。')}return}
    if(ticket!==series)return;
    render(busy('正在準備五首歌…'),true);
    const buffers=new Map();
    for(const id of mixed([...deck.keys()])){
      try{
        const pcm=await readClip(id,sound);
        if(ticket!==series)return;
        const buffer=sound.createBuffer(1,SAMPLES,RATE);
        const channel=buffer.getChannelData(0);
        for(let j=0;j<pcm.length;j++)channel[j]=pcm[j]/32768;
        buffers.set(id,buffer);
        if(buffers.size===5)break;
      }catch{if(ticket!==series)return}
    }
    if(buffers.size<5){
      render(`<div class="gm-panel gm-pad"><h2>可播放的片段不足五首</h2><p>只有 ${buffers.size} 首成功載入。可以重試或重新加入音檔。</p><div class="gm-actions">${btn(ranked?'ranked':'practice','重試','primary')}${btn('lobby','返回遊戲')}</div></div>`);
      return;
    }
    const ids=[...buffers.keys()];
    round={ranked,buffers,rows:[],group:ids.map(getSong)};
    if(ranked){
      try{
        let playerKey=read('games.key','');
        if(!/^[a-f0-9-]{36}$/.test(playerKey)){playerKey=crypto.randomUUID();write('games.key',playerKey)}
        const x=await request({action:'start',player:playerKey,ids});
        if(ticket!==series)return;
        if(!x.token||!buffers.has(x.song))throw Error();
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
  function prepare(){
    clearTimeout(advance);
    const ticket=++series;
    round.phase='loading';round.options=[];
    const used=new Set(round.rows.map(r=>r.song));
    if(round.ranked&&(!round.buffers.has(round.next)||used.has(round.next)))offline();
    round.song=round.ranked?getSong(round.next):mixed(round.group.filter(t=>!used.has(t.id)))[0];
    playClip(ticket);
  }
  function playClip(ticket){
    if(ticket!==series)return;
    if(sound.state!=='running'||document.hidden){
      round.phase='paused';
      gameFrame(`<div class="gm-listen">${cardArt()}<h2>播放已暫停</h2>${btn('resumeClip','繼續聽歌','primary')}</div>`);
      return;
    }
    round.phase='listening';
    gameFrame(`<div class="gm-listen">${cardArt()}<h2>仔細聽這段旋律</h2><div class="gm-sound" aria-hidden="true">${Array.from({length:31},(_,i)=>`<i style="--i:${(i*7)%13}"></i>`).join('')}</div><p role="status">播完 5 秒就能作答</p></div>`);
    const node=sound.createBufferSource();
    activeNode=node;
    node.buffer=round.buffers.get(round.song.id);
    node.connect(sound.destination);
    node.onended=()=>{
      node.disconnect();
      if(ticket!==series||activeNode!==node)return;
      activeNode=null;
      round.phase='revealing';
      $('.gm-listen p').textContent='準備選項中…';
      reveal(ticket);
    };
    node.start();
  }
  function interruptClip(){
    if(round?.phase!=='listening'||!activeNode||(!document.hidden&&sound.state==='running'))return;
    stopMedia();playClip(series);
  }
  document.addEventListener('visibilitychange',interruptClip);
  async function post(action,extra={}){
    return request({action,token:round.token,round:round.rows.length,...extra});
  }
  async function reveal(ticket){
    const t=round.song;
    if(round.ranked){
      try{
        const res=await post('reveal');if(ticket!==series)return;
        if(!Array.isArray(res.options)||new Set(res.options).size!==4||res.options.length!==4||!res.options.includes(t.id)||!res.options.every(getSong))throw Error();
        round.options=res.options;
      }catch{if(ticket!==series)return;offline()}
    }
    if(!round.ranked)round.options=mixed([t,...mixed(round.group.filter(s=>s.id!==t.id)).slice(0,3)]).map(s=>s.id);
    gameFrame(`<div class="gm-bar"><h2>剛才聽到哪首歌？</h2><b id="gm-clock">15.00 秒</b></div>
      <div class="gm-tick"><i></i></div>
      <p class="gm-hint" id="gm-hint">點選歌名，或按數字鍵 1 至 4</p>
      <div class="gm-options">${round.options.map((id,i)=>btn('answer',`<b>${i+1}</b><span lang="ja">${title(id)}</span>`,'gm-option',`data-id="${i}"`)).join('')}</div>
      <div id="gm-feedback" role="status"></div>`);
    chime();
    if(window.innerHeight<$('#gm-feedback').getBoundingClientRect().bottom){
      $('.gm-question').scrollIntoView({block:'start',behavior:'instant'});
    }
    round.began=performance.now();round.phase='playing';
    timer=setInterval(()=>{
      const elapsed=performance.now()-round.began;
      if(elapsed>=15000){answer(-1);return}
      $('#gm-clock').textContent=sec(15000-elapsed);
      $('.gm-tick i').style.width=(100-elapsed/150)+'%';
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
    else advance=setTimeout(()=>{
      if(ticket===series&&round?.phase==='review'&&!dlg.open)prepare();
    },2200);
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
    render(`<div class="gm-stage"><section class="gm-panel gm-pad"><span class="eyebrow">${esc(artist.name)}　/　5 秒猜歌</span>
      <h1>答對 ${r.hits} / 5 題</h1><p>最快 ${sec(r.fastest)}　·　總耗時 ${sec(r.total)}</p><small>${ranked?r.hits?'本局已送交匿名榜，代號 #'+esc(code)+'。各榜取最佳成績。':'本局未答對，不列入匿名榜。':reason||'本機練習，不列入匿名榜。'}</small>
      <div class="gm-results gm-no-cover">${rows.map(x=>`<a href="${songHref(x.song)}"><strong>${title(x.song)}</strong><small>${x.hit?sec(x.ms):'未答對'}　跟唱</small></a>`).join('')}</div>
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
      case 'pick':if(trio.includes(id)&&id!==artist.id)location.hash='#games/guess/'+id;break;
      case 'scope':personal=id==='local';drawBoard();break;
      case 'kind':kind=id;drawBoard();break;
      case 'retryBoard':loadBoard();break;
      case 'lobby':lobby();window.scrollTo(0,0);break;
      case 'quit':dialog('結束這局？',`<p>未完成的挑戰不會列入排行榜。</p><div class="gm-actions"><button class="outline" data-action="close">繼續玩</button>${btn('end','結束這局','primary')}</div>`);break;
      case 'end':dlg.close();lobby();break;
      case 'ranked':case 'practice':start(gm==='ranked');break;
      case 'resumeClip':if(round?.phase==='paused'){
        const ticket=series;round.phase='loading';
        sound.resume().then(()=>playClip(ticket)).catch(()=>{if(ticket===series)playClip(ticket)});
      }break;
      case 'files':localFiles();break;
      case 'clear':clearClips();break;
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
  window.OtohaGames={open,leave,home,canGuess:id=>trio.includes(id)};
})();

