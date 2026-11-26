'use strict';
(() => {
  const lex = window.LEXICON;
  const byBase = new Map(lex.map(w => [w.base,w]));
  const extras = {空ける:'i',冷める:'i',戻す:'g',消す:'g',濡れる:'i',透明:'na',よそよそしい:'a',始める:'i',連れていく:'g',下げる:'i',止める:'i',にじむ:'g',引く:'g',鳴く:'g',気がする:'s'};
  const na = '好き 元気 大切 確か 自由 大事 大丈夫 特別 静か 不思議 必死 勇敢 孤独 幸せ 不安 素直 微か 慎重'.split(' ');
  na.forEach(w => extras[w]='na');
  const lessonWords=window.STUDY_WORDS||[];
  for (const w of [...lessonWords,...(window.TRACKS||[]).flatMap(s=>s.vocab||[])]) {
    if (!byBase.has(w.base)&&extras[w.base]) {
      const entry={...w,type:extras[w.base],forms:[w.base]};
      byBase.set(w.base,entry);lex.push(entry);
    }
  }
  const types={g:'五段動詞',i:'一段動詞',s:'サ行變格動詞',k:'カ行變格動詞',a:'い形容詞',na:'な形容詞'};
  const godan={う:['わ','い','って','った','え','お'],く:['か','き','いて','いた','け','こ'],ぐ:['が','ぎ','いで','いだ','げ','ご'],す:['さ','し','して','した','せ','そ'],つ:['た','ち','って','った','て','と'],ぬ:['な','に','んで','んだ','ね','の'],ぶ:['ば','び','んで','んだ','べ','ぼ'],む:['ま','み','んで','んだ','め','も'],る:['ら','り','って','った','れ','ろ']};
  const past=['た形・過去／完成','回顧已發生的動作。放在名詞前時，也能描述動作留下的結果。'];
  const negative=['ない形・非過去否定','表示不做、沒有這個習慣，或接下來不打算做。'];
  const negPast=['過去否定','把「ない」改成「なかった」，表示當時沒做這件事。'];
  const link=['て形・連接','把動作接到後面的敘述。前後關係可以是先後、伴隨或原因，時間要連同句尾一起讀。'];
  const ongoing=['て形＋いる','依動詞可表示正在做、反覆做，或動作完成後狀態持續。'];
  const potential=['可能形','表示有能力做到，或外在條件允許。'];
  const passive=['られる形','依上下文可表示「能夠做」、被動或尊敬。注意誰做動作，以及句中的助詞。'];
  const conditional=['ば形・條件','設定「如果……」的條件，再看後半句會發生什麼。'];
  const entries=new Map();
  function build(w,base,type) {
    const m=entries.get(w.base)||new Map();entries.set(w.base,m);
    const record=(surface,chain,label,usage)=>m.set(surface,{surface,base:w.base,pos:types[type],chain,label,usage});
    if(!types[type])return;
    const root=base.slice(0,-1);
    if(type==='na'){
      record(base,base,'詞幹','形容人或事物的性質。修飾名詞時通常接「な」。');
      for(const [end,title,use] of [['な','連體修飾','用「な」把性質接到後面的名詞。'],['に','副詞用法','用「に」說明動作的方式或變化後的狀態。'],['だった','過去肯定','形容過去某個時候的狀態。'],['ではない','非過去否定','表示不具備這種性質。'],['ではなかった','過去否定','表示當時不具備這種性質。']])record(base+end,[base,end].join(' ＋ '),title,use);
      return;
    }
    if(type==='a'){
      record(base,base,'基本形・非過去','可直接修飾名詞，也能在句尾描述性質。');
      for(const [end,title,use] of [['かった','過去肯定','回顧當時的心情或狀態。'],['くない','非過去否定','說明某種性質不成立。'],['くなかった','過去否定','否定的是過去的狀態。'],['くて','て形・連接','連接另一種特徵或接續說明原因。'],['く','連用形','修飾動作，也可以接「なる」表示變化。'],['くなる','連用形＋なる','表示逐漸變成這種狀態。'],['ければ',...conditional]]) record(root+end,[root,end].join(' ＋ '),title,use);
      return;
    }
    let neg=root,pol=root,te=root+'て',ta=root+'た',cond=root+'れ',vol=root+'よう',pot=root+'られ';
    if(type==='g'){
      const row=godan[base.at(-1)];if(!row)return;
      [neg,pol,te,ta,cond,vol]=row.map(x=>root+x);
      if(base==='行く'||base==='いく'||base.endsWith('ていく')){te=root+'って';ta=root+'った';}
      pot=cond;vol+='う';
    }else if(type==='s'){
      const stem=base.slice(0,-2);neg=pol=stem+'し';te=pol+'て';ta=pol+'た';cond=stem+'すれ';vol=pol+'よう';pot=stem+'でき';
    }
    record(base,base,'辭書形・非過去','可說習慣、一般情形或將來的動作。也可以放在名詞前修飾它。');
    const add=(surface,parts,details)=>record(surface,parts.join(' ＋ '),...details);
    add(ta,[ta.slice(0,-1),ta.at(-1)],past);add(te,[te.slice(0,-1),te.at(-1)],link);
    add(ta+'ら',[ta,'ら'],['たら形・條件','把這件事當成條件或時間起點，可譯為「如果……」或「等……之後」。']);
    add(neg+'なければ',[neg,'なければ'],['否定條件','表示「如果不……」。搭配「ならない」時，整組表示必須做。']);
    add(neg+'なかったら',[neg,'なかったら'],['否定條件','用否定情形作為假設，可譯為「如果沒有……」。']);
    if(type!=='s'){
      const passiveStem=type==='g'?neg+'れ':null;
      const causativeStem=neg+(type==='g'?'せ':'させ');
      for(const [stem,voice,body] of [[passiveStem,'被動形','視角轉向受到動作影響的人。部分語境也用同形表尊敬。'],[causativeStem,'使役形','表示讓、叫或准許另一個人做這個動作。']]){
        if(!stem)continue;
        for(const [end,tense] of [['る','非過去'],['た','過去'],['ない','非過去否定'],['なかった','過去否定'],['て','接續']])add(stem+end,[stem,end],[voice+'・'+tense,body+' 句尾表示'+tense+'。']);
      }
    }
    for(const [end,details] of [['ない',negative],['なかった',negPast],['なくて',['否定的て形','表示「沒做……」再接後句，也可說明原因。']],['ず',['ず形・否定','書面或歌詞常用的否定接續，近似「ないで」。']],['ずに',['ずに・否定接續','表示「沒做前一件事就……」。']]]) {
      const n=type==='s'&&end.startsWith('ず')?base.slice(0,-2)+'せ':neg;add(n+end,[n,end],details);
    }
    for(const [ending,title,usage] of [['ます','禮貌體・非過去','以禮貌語氣描述習慣、現在或未來。'],['ました','禮貌體・過去','以禮貌語氣回顧已發生的事。'],['ません','禮貌體・否定','以禮貌語氣表示不做或不會做。'],['ませんでした','禮貌體・過去否定','以禮貌語氣說當時沒有做。'],['たい','希望・非過去','表達想做這個動作。'],['たくて','希望的て形','把想做的心情接到下一句。'],['たかった','過去的希望','回顧當時很想做的事。'],['たくない','希望的否定','表示不想做。'],['たくなかった','希望的過去否定','表示當時不想做。']])add(pol+ending,[pol,ending],[title,usage]);
    add(vol,[vol],['意向形','表示自己的打算，也可以邀對方一起行動。']);
    add(cond+'ば',[cond,'ば'],conditional);
    for(const [end,label,use] of [['いる',...ongoing],['る','ている的口語縮約','省去「い」，保留動作或狀態持續的意思。'],['いた','ていた・過去持續','從過去某一刻來看正在進行的動作，或當時持續的狀態。'],['ない','ていない的口語縮約','省去「い」，表示沒在做、尚未做，或缺少某種結果狀態。'],['いない','ている的否定','依動詞可表示沒在做、尚未做，或某種狀態沒有持續。']])add(te+end,[te,end],[label,use]);
    if(type==='s'&&base!=='する')return; // 複合する動詞的可能表現取決於詞義，避免一律附加できる。
    const voice=type==='i'||type==='k'?passive:potential;
    for(const [end,meaning] of [['る',''],['た','過去肯定'],['て','て形'],['ない','非過去否定'],['なくて','否定接續'],['なかった','過去否定'],['ずに','否定接續'],['ます','禮貌體'],['ました','禮貌體過去']]){
      const use=type==='g'&&end==='なかった'?'「'+pot+'る」表示能做到，「なかった」把它改成過去否定，意思是當時沒能做到。':voice[1]+(meaning?' 句尾是'+meaning+'。':'');
      add(pot+end,[pot,end],[voice[0]+(meaning?'・'+meaning:''),use]);
    }
  }
  for(const w of lex){
    const type=w.type||extras[w.base];if(!type)continue;
    for(const base of [w.base,...w.variants||[]])build(w,base,type);
  }
  // 以下詞形來自原創教材或歌曲明確使用的方言，可保留一般分析器不認得的結構。
  function special(base,surface,pos,chain,label,usage){
    if(!entries.has(base))entries.set(base,new Map());
    entries.get(base).set(surface,{base,surface,pos,chain,label,usage});
  }
  special('言う','言うた',types.g,'言う ＋ た','方言的た形・過去','對應共通語「言った」。西日本常見的ウ音便在這裡保留了「う」的音，表示已經說過。');
  special('消す','消し',types.g,'消す → 消し','連用形','用連用形連接下一個動作。歌詞中常出現這種省略連接詞的寫法。');
  special('待つ','待っている',types.g,'待って ＋ いる','て形＋いる・持續','把「等」放在一段時間裡，表示仍然在等待。');
  special('戻す','戻せずに',types.g,'戻せる → 戻せ ＋ ずに','可能形＋否定接續','「戻せる」是能放回去。「ずに」把它否定並接到後句，表示沒能放回去，就接著做別的事。');
  special('隣','となり','名詞','隣（となり）','假名寫法','「となり」是「隣」的平假名寫法，指緊鄰的位置。名詞本身沒有時態。');
  special('一人','ひとり','名詞','一人（ひとり）','假名寫法','指一個人。本身沒有時態，可以用「ひとりで」表示獨自做某件事。');
  const allHeads=new Set(lex.map(w=>w.base));
  for(const w of lex){
    const forms=entries.get(w.base);
    if(forms)w.forms=[...new Set([...(w.forms||[]),...[...forms.keys()].filter(f=>f===w.base||!allHeads.has(f))])];
  }
  function describe(word){
    const obj=entries.get(word.base)?.get(word.surface||word.base);
    if(obj)return obj;
    const pos=types[word.type||extras[word.base]]||'';
    return {base:word.base,surface:word.surface||word.base,pos,chain:'',label:'',usage:''};
  }
  async function enrich(word,note){
    if(note.label)return note;
    const surface=note.surface;
    const tokens=await window.otohaTokenizeLine?.(word.line||surface);
    const at=Number.isInteger(word.at)?word.at:0;
    let offset=0;
    const tok=tokens?.find(t=>{const start=offset;offset+=t[0].length;return start===at;});
    if(!tok)return note;
    const [, ,part,,form,group,detail]=tok;
    let pos={'名詞':detail==='代名詞'?'代名詞':'名詞','副詞':'副詞','動詞':'動詞','形容詞':'い形容詞','連体詞':'連體詞','感動詞':'感嘆詞','接続詞':'連接詞','助詞':'助詞'}[part]||'';
    if(group?.startsWith('五段'))pos=types.g;
    if(group?.startsWith('一段'))pos=types.i;
    if(part==='名詞'&&detail==='形容動詞語幹')pos='な形容詞詞幹';
    const single=tok[0]===surface;
    const labels={'基本形':'基本形','連用形':'連用形','未然形':'未然形','仮定形':'假定形','命令形':'命令形','連用タ接続':'接た／て的連用形'};
    if(single)return {...note,pos:pos||note.pos,label:labels[form]||(['名詞','副詞','感動詞','連体詞','接続詞'].includes(part)?'無動詞活用':''),usage:part==='名詞'?'名詞本身沒有時態；看後面接的「だ／だった」或整句的述語，就能判斷時間。':part==='副詞'?'修飾後面的用詞，本身沒有時態變化。':''};
    return note;
  }
  window.otohaWordForms={describe,enrich};
})();
