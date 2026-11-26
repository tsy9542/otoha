'use strict';

(() => {
  const chapters = {
    hokkaido: {
      title: '漁港和內陸，為什麼聽起來不一樣？',
      story: '沿著道南海岸往回看，松前藩時代就有青森、秋田等地的漁民定居，東北的說法也隨漁業往來傳到其他港口。到了明治以後，日本各地的移民在內陸相遇，下一代從不同家庭的說法裡，逐漸形成彼此聽得懂的日語。兩段移居歷史，留下了沿海和內陸不同的語言面貌。',
      focus: '先看說話地點。這段歷史談的是北海道的日語方言；北海道也有原住民族的愛努語，兩者的語言背景不同。',
      scene: '雪天，在車站和朋友分別', jp: '今日はしばれるね。したっけね。', zh: '今天冷得發凍呢。那就下次見囉。',
      why: '前一句用「しばれる」說體感，後一句放在告別時。「したっけね」在這裡可以整塊記成一句道別語。',
      q: '聽到這句話時，朋友正拉起外套準備離開。最後一句是什麼意思？', choices: ['那就再見囉。','冷到結冰了。','明天會下雪。'], answer: 0,
      feedback: '「しばれる」說的是冷；道別的線索在「したっけね」。',
      ref: ['北海道立圖書館・北海道方言如何形成','https://crd.ndl.go.jp/reference/entry/index.php?id=1000197813&page=ref_view']
    },
    tohoku: {
      title: '米澤人把「謝謝」寫上了地方伴手禮',
      story: '山形縣米澤的「おしょうしな」曾被印在地方商品上。研究地方語言的田中宣廣把它追溯到「お・笑止・な」。現代讀者看到「笑」字容易誤會，實際在米澤收到照顧時，這是一句表達謝意的話。從商品上的短短幾個字，就能看見地方口語如何成為城市的識別。',
      focus: '米澤屬山形縣置賜地方。把「おしょうしな」連同地名一起記，往後碰到其他縣不同的道謝方式，就能分得更清楚。',
      scene: '散場後，朋友撿到你的圍巾', jp: 'おしょうしな。', zh: '謝謝你。',
      why: '要理解整句在做什麼，可以先問「剛才誰幫了誰？」。這裡受幫助的人是在致謝。',
      q: '朋友幫你保管了寄物櫃鑰匙，拿回來時最適合用哪句？', choices: ['あいべ','おしょうしな','しばれる'], answer: 1,
      feedback: '「おしょうしな」是道謝。「あいべ」則是邀人一起走。',
      ref: ['三省堂・米澤方言與地方商品','https://dictionary.sanseido-publ.co.jp/column/chiikigo071']
    },
    kanto: {
      title: '群馬的孩子怎麼把故鄉記進耳朵裡？',
      story: '1947 年，群馬人在戰後為孩子設計一套《上毛かるた》。讀札的題材向民間徵集，再由編纂委員整理。遊戲裡有人念、有人搶牌，地名和風土就這樣一遍遍被聽見。想像自己也做一張高崎的語詞牌：一面寫「おっくべ」，翻過來畫一個跪坐的人。',
      focus: '歌牌是了解當地文化的入口。這裡練習的兩個用詞另取自高崎市的地方資料，適合用動作和情境分別記憶。',
      scene: '看到有人在雨裡找走失的狗', jp: 'おやげねえ。', zh: '真讓人心疼。',
      why: '這句在評價眼前的遭遇。與它容易一起背混的「おっくべ」指具體坐姿，可以用照片或動作記。',
      q: '如果要為「おっくべ」做一張圖卡，該畫什麼？', choices: ['淋雨的人','彎腰鞠躬的人','跪坐在腳跟上的人'], answer: 2,
      feedback: '「おっくべ」對應共通語「正座」。描述可憐、令人心疼時才用「おやげねえ」。',
      ref: ['群馬縣・上毛歌牌的誕生','https://www.pref.gunma.jp/page/3793.html']
    },
    chubu: {
      title: '同一張餐桌，尾張與三河怎麼勸你吃？',
      story: '愛知縣給新居民的生活指南，特地附上方言對照表。名古屋周邊的尾張，有人用「食べやぁ」招呼人吃；到了豐田、岡崎、豐橋一帶的三河，則可以聽到「食べりん」。兩句留住了「食べ」，把邀請的口氣交給不同的句尾。行政區相同，日常對話仍留有區域差異。',
      focus: '也有跨區共用的詞。尾張和三河都可能用「机をつる」表示搬桌子，用「鍵をかう」表示上鎖。聽到熟悉的音，先觀察當時正在做的動作。',
      scene: '到三河朋友家作客，點心剛端上桌', jp: '食べりん。', zh: '吃吧！',
      why: '「食べ」是「食べる」的詞幹，後面的「りん」在這個情境表示招呼。對照尾張的「食べやぁ」，可以聽見兩地的差別。',
      q: '愛知的朋友在搬家時請你幫忙「机をつる」，他希望你做什麼？', choices: ['幫忙搬桌子','把桌子吊在天花板上','把抽屜鎖起來'], answer: 0,
      feedback: '在愛知的生活指南裡，「机をつる」對應「机を運ぶ」。',
      ref: ['愛知縣・新居民生活指南方言附錄，第 46 頁','https://www.pref.aichi.jp/uploaded/attachment/319503.pdf']
    },
    kinki: {
      title: '從御所走進西陣，京都話也會換一種面貌',
      story: '京都府的教育教材把人們常說的「京ことば」放回生活場所來看。御所有宮廷用語，室町有商人用語，西陣的職人和祇園花街也有自己的說話圈。若把地圖再拉遠，京都府內還能分成丹後、丹波、山城。要認識京都話，可以先選一組具體的說話者來聽。',
      focus: '本站收錄的 1964 年錄音，記下的是京都市兩位朋友的日常對話。聽她們怎麼一來一往，比模仿一個籠統的「京都腔」更容易抓到語氣。',
      scene: '約好見面卻錯過，試著說出疑惑', jp: 'なんでやろ。', zh: '怎麼會這樣呢？',
      why: '「なんで」問原因，「やろ」在這裡帶著推測。「ほんま」則對應「真的」。試著先聽完錄音，再回到約 15 秒處尋找「なんでやろ」。',
      q: '朋友回想兩人為什麼沒碰到，自問「なんでやろ」。共通語怎麼說？', choices: ['本当だ','どうしてだろう','どうぞよろしく'], answer: 1,
      feedback: '「どうしてだろう」保留了「怎麼會這樣呢」的自問語氣。',
      ref: ['京都府綜合教育中心・京都的語言與文學','https://www.kyoto-be.ne.jp/ed-center/kensyukoza/pdf/R06/dento.pdf']
    },
    chugoku: {
      title: '從廣島往福山走，方言地圖也分東西',
      story: '今天的廣島縣，西部以安藝方言為主，東部以備後方言為主。這條大致的分界呼應歷史上的安藝國與備後國。地方文化資料還保留了各地特色說法，提醒我們連說「廣島腔」時，都值得追問一句：是在廣島市、尾道，還是更東邊？',
      focus: '「じゃけえ」和「じゃけん」都能帶出理由或結論。聽歌時，先接回前一句找原因，再看後一句發生什麼，語氣就比較容易掌握。',
      scene: '雨天和朋友商量怎麼回家', jp: '雨じゃけえ、バスで帰ろう。', zh: '因為下雨，我們搭公車回去吧。',
      why: '「雨」是原因，「バスで帰ろう」是提議。這句的「じゃけえ」對應共通語「だから」。',
      q: '若將示範句換成共通語，哪個詞能保留前後的關係？', choices: ['なのに','それとも','だから'], answer: 2,
      feedback: '下雨解釋了搭車的原因，所以是「だから」。「なのに」會變成轉折。',
      ref: ['廣島縣・文化財保存活用大綱審議資料','https://www.pref.hiroshima.lg.jp/uploaded/attachment/421483.pdf']
    },
    shikoku: {
      title: '地上有水窪時，高知人怎麼說「下雨」？',
      story: '一位在高知生活的方言研究者，曾用街上的雨說明土佐話的細膩區別。站在屋簷下看見雨絲，說「降りゆう」；過一陣子走出去，看見雨停後的水窪，則可以說「降っちゅう」。動詞說的都是下雨，句尾卻指出說話者看到的是哪個階段。',
      focus: '語言學把動作的進行與結果等觀察角度稱為「體」（aspect）。時態關心事情在什麼時間發生；這裡還要看動作仍在進行，還是結果留在眼前。',
      scene: '人還在室內，窗外的雨滴正在往下落', jp: '雨が降りゆう。', zh: '雨正在下。',
      why: '「降りゆう」把鏡頭對準正在發生的動作。把同一幕往後推到雨停地濕，再試著換用「降っちゅう」。',
      q: '一陣雨已經停了，街口留下水窪。哪種說法對應這個畫面？', choices: ['降っちゅう','降りゆう','ざんじ'], answer: 0,
      feedback: '「降っちゅう」可以從留下的結果描述剛才下過雨。「ざんじ」表示立刻。',
      ref: ['放送大學高知學習中心・研究者談土佐方言（頁 1）','https://www.sc.ouj.ac.jp/center/kochi/upload/%E3%81%8F%E3%81%98%E3%82%89101%E5%8F%B7_2.pdf']
    },
    kyushu: {
      title: '渡過那珂川，從博多商人街走到福岡城下町',
      story: '福岡市中心的那珂川，流經兩個發展背景不同的城區。東岸博多因貿易而聚集商人，西岸福岡隨城郭發展，聚集武士。圖書館整理的地方文獻記錄了兩地過去不同的待客與敬語說法。用「博多」「福岡」這一對地名去看今日同一座城市，就能讀出稱呼裡的歷史。',
      focus: '旅行時遇到的朋友可能來自縣內不同地方。這裡選福岡市手冊收的說法，先從熟人之間的口語練起。',
      scene: '演出前傳訊息給熟朋友', jp: 'なんしようと？', zh: '你現在在做什麼呀？',
      why: '「なん」問的是事情。把問句當成完整的一段聲音記下來，再和共通語「何をしているの？」對照。',
      q: '朋友只傳來「なんしようと？」。哪個答覆最切題？', choices: ['明年也請多指教。','我正在排入場隊伍。','我的名字是小林。'], answer: 1,
      feedback: '對方問的是現在正在做什麼，回答當下的行動就很自然。',
      ref: ['福岡縣立圖書館・博多話與福岡話的地方文獻','https://crd.ndl.go.jp/reference/entry/index.php?id=1000363358&page=ref_view']
    },
    okinawa: {
      title: '為什麼沖繩把 9 月 18 日留給在地語言？',
      story: '沖繩縣在 2006 年把每年 9 月 18 日訂為「しまくとぅばの日」，希望讓各地代代相傳的話繼續有人聽、有人說。這些話也活在組踊、琉球舞踊和沖繩戲劇裡。從節慶演出回到家裡的招呼語，學的其實是同一個地方如何把聲音交給下一代。',
      focus: '「しまくとぅば」涵蓋不同地方的語言。沖繩縣列出的瀕危語言包括國頭語、沖繩語、宮古語、八重山語和與那國語。本站這一站標的是首里說法，查其他島的用法時要另看當地資料。',
      scene: '門口迎來朋友；台下替上台的人打氣', jp: 'めんそーれ。 ／ ちばりよー！', zh: '歡迎！／ 加油！',
      why: '第一句用在迎接對方，第二句用在鼓勵對方。打開沖繩縣提供的首里錄影，留意拉長的母音，再分兩個情境跟讀。',
      q: '學校表演快開始了。你要替上台的同學加油，選哪一句？', choices: ['めんそーれ','おしょうしな','ちばりよー'], answer: 2,
      feedback: '「ちばりよー」是鼓勵。若你站在入口迎接來賓，可以用「めんそーれ」。',
      ref: ['沖繩縣・各地語言的保存與傳承計畫','https://www.pref.okinawa.lg.jp/shigoto/kankotokusan/1011671/1011741/1011777/1011778.html']
    }
  };

  window.dialectExtra = function dialectExtra(key) {
    const c = chapters[key];
    if (!c) return '';
    const region = window.DIALECTS[key];
    return `<section class="atlas-chapter" aria-label="方言文化與練習">
      <section class="atlas-story"><h3>${esc(c.title)}</h3><p>${esc(c.story)}</p><p>${esc(c.focus)}</p><div class="attribution">${external(c.ref[1], c.ref[0])}</div></section>
      <section class="atlas-scene"><h3>情境跟讀</h3><p>${esc(c.scene)}</p><p class="atlas-quote" lang="ja">${esc(c.jp)}</p><p>${esc(c.zh)}</p><p>${esc(c.why)}</p><div class="attribution">用語出處　${external(region.source.url, region.source.label)}</div></section>
      <fieldset class="atlas-quiz" data-atlas-quiz="${key}"><legend>換你判斷</legend><p>${esc(c.q)}</p><div class="atlas-choices">${c.choices.map((v,i)=>`<button type="button" class="chip" data-atlas-answer="${i}" aria-pressed="false">${esc(v)}</button>`).join('')}</div><p class="atlas-feedback" role="status"></p></fieldset>
    </section>`;
  };

  document.addEventListener('click', e => {
    const answer = e.target.closest('[data-atlas-answer]');
    if (!answer) return;
    const quiz = answer.closest('[data-atlas-quiz]');
    const c = chapters[quiz.dataset.atlasQuiz];
    quiz.querySelectorAll('[data-atlas-answer]').forEach(b => b.setAttribute('aria-pressed',String(b===answer)));
    const ok = Number(answer.dataset.atlasAnswer) === c.answer;
    quiz.querySelector('.atlas-feedback').textContent = (ok ? '答對了。' : '再想想。') + c.feedback;
  });
})();
