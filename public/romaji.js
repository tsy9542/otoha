/* 音葉的跟唱讀音。自編短歌優先採用逐句校讀稿；其他內容使用本機形態分析。 */
(() => {
  'use strict';
  const curatedLines = [
    ['春のホームに風が吹く', 'はる の ホーム に かぜ が ふく'],
    ['白い切符を握ったまま', 'しろい きっぷ を にぎった まま'],
    ['君に言えなかった言葉を', 'きみ に いえなかった ことば を'],
    ['次の駅まで連れていく', 'つぎ の えき まで つれて いく'],
    ['となりの席は空けておく', 'となり の せき わ あけて おく'],

    ['閉店間際の喫茶店', 'へいてん まぎわ の きっさてん'],
    ['冷めたコーヒーに月が揺れる', 'さめた コーヒー に つき が ゆれる'],
    ['向かいの椅子を戻せずに', 'むかい の いす を もどせずに'],
    ['君の返事を待っている', 'きみ の へんじ を まって いる'],
    ['時計ばかりが話してる', 'とけい ばかり が はなしてる'],

    ['海のそばのバス停で', 'うみ の そば の バスてい で'],
    ['砂に君の顔を描いた', 'すな に きみ の かお を かいた'],
    ['波が少しずつ消していく', 'なみ が すこし ずつ けして いく'],
    ['最後のバスを見送って', 'さいご の バス を みおくって'],
    ['ひとり、海沿いの道を行く', 'ひとり、 うみぞい の みち を ゆく'],

    ['午前零時、音量を下げる', 'ごぜん れいじ、 おんりょう を さげる'],
    ['雑音の向こうから流れてくる', 'ざつおん の むこう から ながれて くる'],
    ['知らない町の天気予報', 'しらない まち の てんき よほう'],
    ['誰かの明日が聞こえてくる', 'だれか の あした が きこえて くる'],
    ['ラジオを消しかけて、手を止める', 'ラジオ を けしかけて、 て を とめる'],

    ['濡れた歩道に灯りがにじむ', 'ぬれた ほどう に あかり が にじむ'],
    ['信号が青に変わるまで', 'しんごう が あお に かわる まで'],
    ['傘の中で息をつく', 'かさ の なか で いき を つく'],
    ['向こう岸みたいな歩道から', 'むこうぎし みたいな ほどう から'],
    ['透明な傘が渡ってくる', 'とうめいな かさ が わたって くる'],

    ['便箋の隅に海を描く', 'びんせん の すみ に うみ を かく'],
    ['「ご無沙汰しています」と書いたけど', '「ごぶさた して います」と かいた けど'],
    ['よそよそしくて、線を引く', 'よそよそしくて、 せん を ひく'],
    ['「元気？」の二文字から始めよう', '「げんき？」の ふたもじ から はじめよう'],
    ['封をするころ、蝉が鳴く', 'ふう を する ころ、 せみ が なく']
  ];
  const sounds = new Map();
  const addSounds = (kana, latin) => kana.split(' ').forEach((k, i) => sounds.set(k, latin.split(' ')[i]));
  addSounds('あ い う え お', 'a i u e o');
  addSounds('か き く け こ が ぎ ぐ げ ご', 'ka ki ku ke ko ga gi gu ge go');
  addSounds('さ し す せ そ ざ じ ず ぜ ぞ', 'sa shi su se so za ji zu ze zo');
  addSounds('た ち つ て と だ ぢ づ で ど', 'ta chi tsu te to da ji zu de do');
  addSounds('な に ぬ ね の は ひ ふ へ ほ', 'na ni nu ne no ha hi fu he ho');
  addSounds('ば び ぶ べ ぼ ぱ ぴ ぷ ぺ ぽ', 'ba bi bu be bo pa pi pu pe po');
  addSounds('ま み む め も や ゆ よ ら り る れ ろ', 'ma mi mu me mo ya yu yo ra ri ru re ro');
  addSounds('わ ゐ ゑ を ゔ ゃ ゅ ょ ゎ ぁ ぃ ぅ ぇ ぉ ゕ ゖ', 'wa i e o vu ya yu yo wa a i u e o ka ke');
  const palatal = {き:'ky',ぎ:'gy',し:'sh',じ:'j',ち:'ch',ぢ:'j',に:'ny',ひ:'hy',び:'by',ぴ:'py',み:'my',り:'ry'};
  for (const [k,start] of Object.entries(palatal)) {
    for (const [letter,end] of [['ゃ','a'],['ゅ','u'],['ょ','o'],['ぇ','e']]) sounds.set(k+letter,start+end);
  }
  addSounds('ふぁ ふぃ ふぇ ふぉ ふゅ てぃ でぃ てゅ でゅ とぅ どぅ',
    'fa fi fe fo fyu ti di tyu dyu tu du');
  addSounds('うぃ うぇ うぉ いぇ すぃ ずぃ ゔぁ ゔぃ ゔぇ ゔぉ ゔゅ',
    'wi we wo ye si zi va vi ve vo vyu');
  addSounds('つぁ つぃ つぇ つぉ くぁ くぃ くぇ くぉ ぐぁ ぐぃ ぐぇ ぐぉ くゎ ぐゎ',
    'tsa tsi tse tso kwa kwi kwe kwo gwa gwi gwe gwo kwa gwa');
  const punctuation = new Map(Object.entries({'、':',','。':'.','！':'!','？':'?','（':'(','）':')','　':' '}));
  const hiragana = text => text.normalize('NFKC').replace(/[ァ-ヶ]/g, c=>String.fromCharCode(c.charCodeAt(0)-0x60));
  const kanji = /[\p{Script=Han}々〆]/u;
  const hasKana = /[\p{Script=Hiragana}\p{Script=Katakana}ー]/u;
  function romanizeKana(input) {
    const text = hiragana(input);
    let result = '', geminate = false;
    for (let i=0;i<text.length;i++) {
      const c = text[i];
      if (c==='っ') { geminate=true; continue; }
      if (c==='ん') {
        const next = sounds.get(text.slice(i+1,i+3)) || sounds.get(text[i+1]) || '';
        result += /^[aeiouy]/.test(next) ? "n'" : 'n';
        continue;
      }
      if (c==='ー') { result += /([aeiou])$/.exec(result)?.[1] || 'ー'; continue; }
      const pair = sounds.get(text.slice(i,i+2));
      let latin = pair || sounds.get(c);
      if (pair) i++;
      if (latin && geminate) {
        latin = (latin.startsWith('ch') ? 't' : /^[bcdfghjklmnpqrstvwxyz]/.test(latin) ? latin[0] : '’') + latin;
      }
      if (!latin) {
        if (geminate) result += '’';
        latin=punctuation.get(c) || c;
      }
      geminate=false;
      result+=latin;
    }
    return result+(geminate?'’':'');
  }
  const curated = new Map(curatedLines.map(([surface,reading])=>[surface.normalize('NFKC').replace(/\s/g,''),romanizeKana(reading)]));
  const sourceKey = text => text.normalize('NFKC').replace(/\s/g,'');
  const localReadings = new Map();
  const knownPhrases = new Map([
    ['こんにちは','こんにちわ'], ['こんばんは','こんばんわ'],
    ['では','でわ'], ['これでは','これ でわ'], ['それでは','それ でわ']
  ]);
  const scriptLoc=(typeof document!=='undefined' && document.currentScript?.src) || (typeof location!=='undefined' ? location.href : 'http://localhost/');
  const workerURL = new URL('romaji-data/worker.js', scriptLoc).href;
  const cache = new Map();
  let sharedWorker, requestSerial=0, retryAfter=0;
  const waits=new Map();

  // The worker loads a pinned, same-origin dictionary only when an uncurated line needs it.
  // Any unavailable dictionary, unknown kanji, or unusual artist reading falls back to
  // known readings + visible Japanese; it never invents readings for unknown characters.
  function stopWorker() {
    if (sharedWorker) sharedWorker.terminate();
    sharedWorker=undefined; retryAfter=Date.now()+4000;
    for (const {resolve,timer} of waits.values()) {clearTimeout(timer);resolve(null);}
    waits.clear();
  }
  function dictionaryLines(lines) {
    if (Date.now()<retryAfter || typeof Worker!=='function') return Promise.resolve(null);
    try {
      if (!sharedWorker) {
        sharedWorker=new Worker(workerURL);
        sharedWorker.onmessage=({data})=>{
          if(data.error){stopWorker();return;}
          const waiter=waits.get(data.id);
          if (!waiter) return;
          waits.delete(data.id);clearTimeout(waiter.timer);waiter.resolve(data.tokens);
        };
        sharedWorker.onerror=stopWorker;
        sharedWorker.onmessageerror=stopWorker;
      }
      return new Promise(resolve=>{
        const id=++requestSerial;
        waits.set(id,{resolve,timer:setTimeout(stopWorker,35000)});
        try {sharedWorker.postMessage({id,lines});}catch {stopWorker();}
      });
    } catch {stopWorker();return Promise.resolve(null);}
  }
  function fallbackReadings() {
    if(localReadings.size) return localReadings;
    const lessonWords=window.STUDY_WORDS||[];
    for(const w of [...lessonWords,...(window.LEXICON||[])] ){
      if(!w.base||!w.kana)continue;
      localReadings.set(w.base,w.kana);
      // With an unchanged kanji stem, the visible kana ending determines each inflection.
      const root = /^(.+?[\p{Script=Han}々])([ぁ-ゖ]*)$/u.exec(w.base);
      if(!root || w.base==='来る' || !w.kana.endsWith(root[2])) continue;
      const onset = root[2] ? w.kana.slice(0,-root[2].length) : w.kana;
      for(const form of w.forms||[]){
        if(!form.startsWith(root[1]))continue;
        const suffix=form.slice(root[1].length);
        if(/^[ぁ-ゖ]*$/.test(suffix))localReadings.set(form,onset+suffix);
      }
    }
    // These verbs change their kanji reading by inflection.
    for(const [s,r] of Object.entries({吹く:'ふく',吹いた:'ふいた',吹いて:'ふいて',響く:'ひびく',歌声:'うたごえ',心臓:'しんぞう',交差点:'こうさてん',東京:'とうきょう',新宿:'しんじゅく',日本:'にほん',学校:'がっこう',深夜:'しんや',明日は:'あしたわ',来る:'くる',来た:'きた',来て:'きて',来ない:'こない',来ます:'きます',来れば:'くれば',来い:'こい',来よう:'こよう',来られる:'こられる'}))localReadings.set(s,r);
    return localReadings;
  }
  function spaceTokens(parts) {
    return parts.join(' ').replace(/\s+/g,' ').replace(/\s+([,.!?;:、。！？…」』）)])/g,'$1')
      .replace(/([「『（(])\s+/g,'$1').trim();
  }
  const particle = {は:'wa',へ:'e',を:'o'};
  function fallback(text) {
    const dict=fallbackReadings();
    if(knownPhrases.has(text))return romanizeKana(knownPhrases.get(text));
    if(!kanji.test(text)&&!/[はへ]/.test(text))return romanizeKana(text);
    const seg=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'word'}):null;
    const tokens=seg?[...seg.segment(text)].map(t=>t.segment):text.split(/(\s+|[、。！？「」])/);
    return spaceTokens(tokens.map((t,i)=>i>0 && Object.hasOwn(particle,t) && tokens.slice(0,i).some(p=>p.trim()) ? particle[t] : romanizeKana(dict.get(t)||t)).filter(Boolean));
  }
  function renderTokens(tokens){
    const groups=[];
    for(const [surface,reading,pos] of tokens){
      let kana;
      if(!kanji.test(surface)&&!hasKana.test(surface))kana=surface;
      else if(knownPhrases.has(surface))kana=knownPhrases.get(surface);
      else if(pos==='助詞' && surface==='は')kana='わ';
      else if(pos==='助詞' && surface==='へ')kana='え';
      else kana=reading || (kanji.test(surface)?fallback(surface):surface);
      if(!kana.trim()){groups.push({kana:' ',pos:'記号'});continue;}
      const prev=groups.at(-1);
      // Inflectional endings are separate analyzer tokens. Joining them before
      // transliteration preserves the gemination in e.g. 買っ＋た → katta.
      if(prev && (pos==='助動詞' || (pos==='助詞' && ['て','で'].includes(surface) && prev.pos==='動詞') || /[ッっ]$/.test(prev.kana))){
        prev.kana+=kana;
        prev.pos=pos;
      }else{
        groups.push({kana,pos});
      }
    }
    return spaceTokens(groups.map(g=>romanizeKana(g.kana)));
  }
  function cacheLine(key,value) {
    if(cache.size>=2500) cache.delete(cache.keys().next().value);
    cache.set(key,value);return value;
  }
  window.otohaTokenizeLine=async jp=>(await dictionaryLines([jp]))?.[0]||[];
  window.otohaRomanizeLines=async lines=>{
    if (!Array.isArray(lines))return [];
    const input=lines.map(line=>String(line??''));
    const missing=new Map();
    const out=input.map((line,i)=>{
      const key=sourceKey(line);
      if(curated.has(key))return curated.get(key);
      if(cache.has(line))return cache.get(line);
      if(!hasKana.test(line)&&!kanji.test(line))return line;
      if(!missing.has(line))missing.set(line,[]);
      missing.get(line).push(i);return '';
    });
    if(!missing.size)return out;
    const unique=[...missing.keys()];
    const results=await dictionaryLines(unique);
    unique.forEach((line,i)=>{
      const complete=Array.isArray(results?.[i]) && results[i].length;
      const value=complete?cacheLine(line,renderTokens(results[i])):fallback(line);
      missing.get(line).forEach(j=>{out[j]=value;});
    });
    return out;
  };
})();
