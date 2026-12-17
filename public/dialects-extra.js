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
      scene: '在門口迎接朋友，或在台下替朋友打氣', jp: 'めんそーれ。 ／ ちばりよー！', zh: '歡迎！／ 加油！',
      why: '第一句用在迎接對方，第二句用在鼓勵對方。打開沖繩縣提供的首里錄影，留意拉長的母音，再分兩個情境跟讀。',
      q: '學校表演快開始了。你要替上台的同學加油，選哪一句？', choices: ['めんそーれ','おしょうしな','ちばりよー'], answer: 2,
      feedback: '「ちばりよー」是鼓勵。若你站在入口迎接來賓，可以用「めんそーれ」。',
      ref: ['沖繩縣・各地語言的保存與傳承計畫','https://www.pref.okinawa.lg.jp/shigoto/kankotokusan/1011671/1011741/1011777/1011778.html']
    }
  };

  // The first two terms in each stop come from dialects.js. The scenes are teaching examples.
  // [local form, common Japanese, meaning, romanization, prompt, example, translation, usage]
  const lessons = {
    hokkaido: [
      ['','','','shibareru','在札幌等開場，手指凍到拉不開包包。怎麼形容這種冷？','今夜はしばれるね。','今晚冷得人都要凍僵了。','比單說「寒い」更能讓人感到刺骨的冷。'],
      ['','','','shitakke ne','朋友要搭末班電車回家，揮揮手，約好下次見。','したっけね、また明日！','那就先走啦，明天見！','放在道別時，接「また明日」就能聽出要結束對話了。'],
      ['なまら','とても','超級、非常','namara','想在「好聽」前面加上「超級」，用哪個詞？','この曲、なまらいい！','這首歌超好聽！','先聽後面的形容詞。好不好、冷不冷由後半句決定。'],
      ['めんこい','かわいい','可愛、討人喜歡','menkoi','剛買了小小的吉祥物吊飾，想誇它好可愛。','この子、めんこいね。','這小傢伙好可愛啊。','可以形容孩子或小動物，也能用來誇眼前的小玩偶。'],
      ['こわい','疲れた','累了、身體很疲憊','kowai','站了三個小時，想跟朋友說累了、需要坐一下。','足がこわい。少し座ろう。','腿好痠累，坐一下吧。','共通語同音的「怖い」是害怕。聽到身體部位和休息的提議，就有另一種解讀。'],
      ['ゴミをなげる','ゴミを捨てる','丟垃圾','gomi o nageru','散場後整理座位，朋友指向垃圾桶。該怎麼說「丟垃圾」？','ゴミをなげてくるね。','我去丟個垃圾就回來。','「なげる」在這裡指丟棄。後面的「てくる」表示去做完再回來。']
    ],
    tohoku: [
      ['','','','oshōshina','米澤的朋友特地幫你留了一張票，該怎麼道謝？','チケット、おしょうしな。','謝謝你幫我留票。','先點出收到的幫助，再說謝謝。不要從漢字「笑」推測語氣。'],
      ['','','','aibe','入口開放了，想招呼整群朋友一起走。','みんな、あいべ！','大家走吧！','重點在邀對方一起行動。對照「行こう」練習。'],
      ['かんしょな','ごめんなさい','對不起','kansho na','約在車站卻遲到了，見面第一句要道歉。','遅くなって、かんしょな。','我來晚了，對不起。','前面用「て」交代為什麼要道歉，後半段表達歉意。'],
      ['あんびん','大福餅','包餡的大福麻糬','anbin','在和菓子店指著包餡的麻糬，想買一顆大福。','あんびん、一つください。','請給我一顆大福。','點心名稱接數量「一つ」，點餐時可以整句使用。'],
      ['えまに','またあとで','待會兒見','emani','朋友要先去寄物，約好待會兒碰面。怎麼暫時道別？','えまに。駅でね。','等一下車站見。','米澤也有「いまに」的說法。聽地點和揮手的動作判斷。'],
      ['おあえなえ','お食べください','請用、請吃','oaenae','剛把點心端上桌，想招呼客人享用。','どうぞ、おあえなえ。','來，請吃。','說這句的是招待客人的一方。跟自己動筷前的「いただきます」分開記。']
    ],
    kanto: [
      ['','','','okkube','在榻榻米上雙膝著地，坐在腳跟上。這種坐姿叫什麼？','おっくべはちょっと苦手。','我不太擅長正坐。','這是姿勢的名稱。「は苦手」把不習慣的事當作話題。'],
      ['','','','oyagenee','小朋友弄丟了玩偶，在路邊掉眼淚。怎麼表達心疼？','あの子、おやげねえなあ。','那孩子真讓人心疼啊。','「なあ」把當下的感受說出口，常像是喃喃自語。'],
      ['こっつぁみー','寒い','好冷啊','kottsamī','一走出高崎車站就迎面吹來冷風。忍不住說出哪一句？','外はこっつぁみーなあ。','外頭好冷啊。','高崎市記錄了「こっ」和「さみー」連在一起的讀法。注意小促音「っ」。'],
      ['きんな','昨日','昨天','kinna','今天星期天，想說星期六去看了表演，用哪個時間詞？','きんな、ライブに行ったよ。','我昨天去看演唱會了。','「行った」讓人知道事情已發生，「きんな」再把時間縮小到昨天。'],
      ['とくせえ','たくさん','很多','tokusee','看到場外排了滿滿的人，想強調人數多。','人がとくせえいるね。','好多人喔。','這裡在說數量。共通語的「特製」讀音接近，放進整句就容易區分。'],
      ['おっかく','折る','折斷、掰開','okkaku','想把一根玉米掰成兩半分給朋友。哪個動詞適合？','半分におっかいて。','幫我掰成兩半。','原形是「おっかく」，提出請求時改成「おっかいて」，和「書く→書いて」同樣變化。']
    ],
    chubu: [
      ['','','','dera','在名古屋稱讚吉他手，想把「厲害」的程度再加強。','ギター、でらうまいね！','吉他彈得超好！','尾張用語。這裡的「うまい」形容技術，換到餐桌上也能指好吃。'],
      ['','','','karada ga erai','連跑了兩場活動，想說身體吃不消。','今日は体がえらい。','今天身體好累。','「偉い」常讓人想到很了不起。主詞換成身體時，留意對方是不是需要休息。'],
      ['食べやぁ','食べなさい','吃吧（尾張）','tabeyā','名古屋的朋友端出味噌豬排，想用尾張的說法勸你吃。','温かいうちに食べやぁ。','趁熱吃吧。','尾張的「やぁ」接在「食べ」後面。與三河的「りん」放在一起讀。'],
      ['食べりん','食べなさい','吃吧（三河）','taberin','在岡崎作客，主人用三河的說法招呼你吃點心。','これも食べりん。','這個也吃吃看。','三河的「りん」接在動詞詞幹後。在家人朋友間可以帶著招呼的語氣。'],
      ['机をつる','机を運ぶ','搬桌子','tsukue o tsuru','社團要布置場地，兩個人合力把桌子移到走廊。','一緒に机をつろう。','一起搬桌子吧。','「つる」的意向形是「つろう」。這裡是邀人一起搬，尾張、三河都能聽到。'],
      ['鍵をかう','鍵をかける','上鎖','kagi o kau','最後一個離開練團室，朋友提醒你把門鎖好。','鍵をかってね。','記得上鎖喔。','從「かう」變成「かって」。離開房間的情境能排除「買う」的意思。']
    ],
    kinki: [
      ['','','','nande yaro','明明兩個人都到了，卻怎樣也找不到彼此。怎麼自問原因？','同じ駅にいたのに、なんでやろ。','明明就在同一站，怎麼會這樣呢？','「のに」留下反差，句尾的「やろ」帶出自問的語氣。'],
      ['','','','honma','安可曲竟然是最喜歡的冷門歌。想向朋友確認「真的嗎？」','えっ、ほんま？','咦，真的嗎？','一句短問句就能表示驚訝。加上「に」的「ほんまに」也能放在形容詞前。'],
      ['おいでやす','いらっしゃい','歡迎光臨','oideyasu','客人推門進入京都小店，店主會怎麼迎接？','おいでやす。どうぞこちらへ。','歡迎光臨，這邊請。','這句常見於迎客場合。先辨認說話人是店家還是客人。'],
      ['おきばりやす','頑張ってください','請加油','okibariyasu','朋友即將上台演奏，你想用京都話替他打氣。','本番、おきばりやす。','正式上場要加油喔。','「きばる」有努力的意思。跟迎客用語「おいでやす」只差中間幾拍。'],
      ['ぎょうさん','たくさん','很多、好多','gyōsan','看到一整箱歌迷寄來的信，想強調數量很多。','手紙がぎょうさん届いた。','收到了好多信。','「届いた」是送到了。「ぎょうさん」告訴你有多少東西送來。'],
      ['おまっとさん','お待ちどうさま','久等了','omattosan','客人等了一會兒，終於把茶端到桌上。','おまっとさん、ほうじ茶です。','讓你久等了，這是焙茶。','話是讓人等待的一方說的。跟到店時聽到的招呼分開記。']
    ],
    chugoku: [
      ['','','','jakē','想說「因為明天是假日，所以今晚可以晚點回去」。如何串起理由？','明日は休みじゃけえ、ゆっくりできる。','明天放假，可以慢慢來。','「休み」是名詞，接「じゃけえ」引出後面的結果。'],
      ['','','','taigii','一想到又要轉三趟車，就懶得出門了。這種心情怎麼說？','出かけるのがたいぎい。','懶得出門。','「出かける」加「の」把出門這件事當成感受的對象。'],
      ['いぬる','帰る','回去、回家','inuru','朋友問你散場後要去哪，你想說要回家了。','もういぬるね。','我要先回家囉。','把它當成一個完整動詞，前面的「もう」表示準備要走了。'],
      ['いらう','触る','碰、觸摸','irau','工作人員提醒你別碰混音台，哪個動詞表示碰觸？','そこ、いらわんでね。','那裡不要碰喔。','「いらう」變成「いらわん」，接「で」表示請對方別做。'],
      ['えっと','たくさん','很多','etto','朋友提著滿滿的紙袋，說買了很多周邊。哪個詞在說數量？','グッズをえっと買った。','買了好多周邊。','放在動詞前可以表示數量。若停頓後才往下說，也可能只是共通語的「呃」。'],
      ['いたしい','難しい','難、費勁','itashii','試唱新歌時，覺得副歌的節奏很難掌握。','このリズムはいたしいね。','這段節奏好難喔。','這裡是形容事情的難度，和「痛い」表示疼痛的用法分開記。']
    ],
    shikoku: [
      ['','','','shitchū','朋友問你聽過這個樂團嗎，你早就知道了。','そのバンド、知っちゅうよ。','那個樂團我知道啊。','「知る」之後，知道的狀態一直持續到現在。'],
      ['','','','zanji','開演只剩五分鐘，想傳訊息說「馬上去」。','ざんじ行く！','我馬上過去！','放在動詞前，表示這件事現在就會做。'],
      ['降りゆう','降っている','正在下雨','furiyū','從雨棚往外看，雨滴還在不斷落下。','まだ雨が降りゆう。','雨還在下。','「降り」接「ゆう」聚焦正在進行的動作。「まだ」也是線索。'],
      ['降っちゅう','降った跡がある','下過雨，還看得出痕跡','futchū','走出場館已經放晴，看到水窪才發現剛下過雨。','雨が降っちゅう。','看來下過雨了。','在這個情境中，說話人從濕地面看到下雨的結果。'],
      ['ぼっちり','ちょうど','恰好、剛剛好','botchiri','票價是三千日圓，拿出來的錢剛好一分不差。','ぼっちり三千円。','剛好三千日圓。','數量、時間都可以剛剛好。注意中間「っ」停一拍。'],
      ['ちくちく','少しずつ','一點一點地','chikuchiku','決定把長長的歌詞分段，每天慢慢背一點。','毎日ちくちく覚える。','每天一點一點記起來。','在土佐的這個用法裡，重複音節配上每天練習的節奏。']
    ],
    kyushu: [
      ['','','','nan shiyō to','想傳訊息問朋友現在在做什麼。','今、なんしようと？','你現在在忙什麼呀？','聽句首「なん」和結尾上揚的「と」。可以回答「並んでるよ」。'],
      ['','','','yoka yo','有人問你可不可以坐旁邊，你想爽快答應。','よかよ、どうぞ。','可以啊，請坐。','「よか」相當於「いい」。這裡接「どうぞ」表示同意。'],
      ['～やけん','～だから','因為……','yaken','你想跟朋友解釋，今天因為是最後一天，才會有這麼多人。','最終日やけん、人が多いね。','因為是最後一天，人好多啊。','接在名詞後面。「最終日」給出理由，「人が多い」說出結果。'],
      ['どげんしたと？','どうしたの？','怎麼了？','dogen shita to','朋友忽然不說話，想關心他是不是遇到什麼事。','顔色が悪いよ。どげんしたと？','你臉色不太好，怎麼了？','「した」指向已發生的事。與詢問當下行動的「なんしようと」對照。'],
      ['すいとー','好きだ','喜歡','suitō','想用一句博多話告訴朋友你喜歡這首歌。','この曲、すいとー。','我喜歡這首歌。','把喜歡的對象放在前面。可以說喜歡一首歌，也能向人表達好感。'],
      ['バリ','とても','非常、超級','bari','想在「很開心」前再加強語氣，表達超級開心。','今日、バリ楽しかった！','今天超開心！','強調程度的是「バリ」，「楽しかった」才是表示過去的部分。']
    ],
    okinawa: [
      ['','','','mensōre','在首里迎接遠道而來的客人，門口會用哪句招呼？','めんそーれ！','歡迎你來！','「そー」的母音拉長。試著在縣政府的首里錄音裡找出這一拍。'],
      ['','','','chibariyō','看見朋友跑向終點，想用首里的說法幫他加油。','ちばりよー！','加油啊！','結尾拉長的是「よー」。把喊聲放在場邊加油的畫面裡記。'],
      ['てぃーだ','太陽','太陽','tīda','海報上畫著一輪太陽。首里的說法是哪個？','てぃーだ','太陽','先跟讀「てぃー」，再接「だ」。和身體部位「てぃー」（手）只差最後一拍。'],
      ['まじゅん','一緒に','一起','majun','學習「一起」這個詞，想邀朋友一起唱歌。','まじゅん','一起','留意中間的「じゅ」連在一起讀，最後還有一拍「ん」。'],
      ['くわっちーさびら','いただきます','我要開動了','kwatchī sabira','剛坐上餐桌，動筷子以前向大家說哪一句？','くわっちーさびら。','我要開動了。','和餐後的致意共用前半段。記下開飯前結尾是「ら」。'],
      ['くわっちーさびたん','ごちそうさま','謝謝招待','kwatchī sabitan','吃完沖繩麵，準備離開餐桌時要向主人致意。','くわっちーさびたん。','謝謝招待。','先聽最後的「たん」，再辨認這句是在用餐前還是用餐後。']
    ]
  };

  const extras = {
    kanto:['高崎市・おらほうの言葉','https://www.city.takasaki.gunma.jp/page/6056.html'],
    kinki:['大文字交通・京ことば','https://www.daimonji.info/kyokotoba/index.html'],
    shikoku:chapters.shikoku.ref
  };
  const places = window.DIALECTS;
  const stops = window.DIALECT_STOPS;
  const keys = Object.keys(stops);
  const areas = Object.keys(places);
  const localKeys=area=>keys.filter(k=>stops[k].area===area);
  const url=k=>'#map/'+stops[k].area+'/'+stops[k].slug;
  for(const k of keys){
    const stop=stops[k];
    lessons[k]=[...(lessons[k]||[]),...stop.terms];
    if(!chapters[k]){
      const [, , , , ,jp,zh,why]=stop.terms[0];
      chapters[k]={...stop,jp,zh,why};
    }
  }
  const bank = keys.flatMap(k => lessons[k].map(([jp,std,zh,roma,q,line,tr,note],i)=>{
    const base=places[k]?.examples[i];
    return {k,id:k+i,jp:base?.dialect||jp,std:base?.standard||std,zh:base?.zh||zh,roma,q,line,tr,note};
  }));
  window.dialectCount=bank.length;
  const comparisons=[
    ['謝謝','osaka0 kinki6 tohoku0 sendai0 kanazawa0 fukui0 izumo0 kagoshima0 okinawa6 miyako0','大阪和京都都能聽到「おおきに」。在出雲，聽到「だんだん」也可能是對方在道謝。點開任一個詞，看看誰在向誰說謝謝。'],
    ['累了','hokkaido4 chubu1 tohoku7 sendai3 nagasaki3','演唱會站了三小時。聽到「こわい」和「えらい」，先看對方是不是在揉腿、找椅子。'],
    ['超級','hokkaido2 chubu0 kyushu5','把三個詞輪流放到「楽しい」前面，試試看用三種說法表達同樣的興奮。'],
    ['很多','kanto4 kinki4 chugoku4','想像舞台下揮動的螢光棒。這三個詞都能讓你聽出數量多。'],
    ['加油','kinki3 okinawa1 sendai2 kagoshima2','從京都的客氣鼓勵，到鹿兒島場邊大聲喊的「チェスト」。試著讀出兩種距離感。'],
    ['因為','chugoku0 kyushu2 okayama5','把「雨」接到前面。「雨じゃけえ」和「雨やけん」都能帶出因為下雨而改變的行程。'],
    ['好冷','hokkaido0 kanto2','北海道的說法帶有凍僵的感覺，高崎的說法則能聽到短促的停頓。'],
    ['迎客','kinki2 okinawa0','站在店家的角度，分別想像在京都和首里迎接客人。'],
    ['請吃','tohoku5 chubu2 chubu3','一樣是把點心推到客人面前，光在愛知縣內就能聽到兩種不同的句尾。'],
    ['道別','hokkaido1 tohoku4 osaka17 sendai4 ehime0','在車站揮別時，用北海道的說法；若只是暫時分開，試試米澤的說法。'],
    ['晚上好','hokkaido6 sendai1 izumo1 ehime1','黃昏在街角相遇，有人問今天的事忙完了沒，有人用「晩」打招呼。聽聽時間藏在哪裡。'],
    ['沒辦法','osaka6 kinki9','大阪、京都的兩種寫法讀起來很接近。注意長音在假名和長音符號之間的變化。'],
    ['不行','osaka3 chubu10 okayama1','聽到禁止的語氣，再往前找是哪個動作不能做。'],
    ['好冰','hokkaido7 niigata4','伸手碰到冰水時，兩地的說法都從「しゃっ」起頭。'],
    ['多少錢','osaka1 chugoku6','同樣是問價格，廣島的例子把尾音拉長了。'],
    ['丟掉','hokkaido5 osaka9 chubu8','大阪的「ほかす」和愛知的「ほかる」意思相近。點開例句，比較它們的「て」形。'],
    ['昨天','kanto3 fukui3','高崎和福井的兩個時間詞，最後只差一個母音。'],
    ['好可愛','hokkaido3 tsugaru4','都在稱讚可愛，找找哪個詞中間多了一個鼻音。'],
    ['正坐','kanto0 fukui1','兩個詞都能形容跪坐在腳跟上的姿勢。想像走進和室，輪流唸一次。'],
    ['道歉','tohoku2 niigata0','忘了和朋友的約定，在米澤和新潟分別怎麼說抱歉？']
  ];
  const mission = {
    hokkaido:'第一遍專心聽一句話結束時的停頓，第二遍在停頓處試著接上道別語。',
    tohoku:'數一數說話人輪流接話幾次。想像朋友遞來熱茶，你會在哪個空檔道謝？',
    kanto:'找出一處短促的停頓，再跟著「こっつぁみー」試一次，留意小「っ」占的一拍。',
    chubu:'先跟著語調哼一句，再把「食べやぁ」和「食べりん」輪流接到句尾，比較收音。',
    kinki:'先聽兩人錯過彼此的對話，再跳到下方兩個時間點。哪一句在問原因？哪一句在確認？',
    chugoku:'找一句較長的話，聽說話人在哪裡換氣。回到例句，把「じゃけえ」前後的原因和結果分開讀。',
    shikoku:'找一個動詞的句尾。再想像同一場雨，分別用「ゆう」描述雨絲，用「ちゅう」描述水窪。',
    kyushu:'聽問句的最後一拍，再試著唸「なんしようと？」和「どげんしたと？」。兩句都以「と」結尾。',
    okinawa:'在首里錄音的「あいさつ」區找「くわっちーさびら」與「くわっちーさびたん」，遮住文字，試著只靠最後兩拍分辨用餐前後。'
  };
  const storageKey='otoha.atlas.v2';
  let prefs={}, persistent=true;
  try { prefs=JSON.parse(localStorage.getItem(storageKey))||{}; } catch { persistent=false; }
  const validList=name=>new Set(bank.filter(t=>Array.isArray(prefs[name])&&prefs[name].includes(t.id)).map(t=>t.id));
  const saved=validList('saved'), done=validList('done'), missed=validList('missed');
  let roman=!!prefs.roman;
  function persist(){
    try { localStorage.setItem(storageKey,JSON.stringify({saved:[...saved],done:[...done],missed:[...missed],roman})); }
    catch { persistent=false; }
  }
  const byId=id=>bank.find(t=>t.id===id);
  const local=k=>bank.filter(t=>t.k===k);
  const region=k=>stops[k].label;
  const areaLabel=k=>places[stops[k].area].name;
  const thanks=new Set(comparisons[0][1].split(' '));
  // Match kana, full-width text and common long-vowel keyboard spellings.
  const fold=value=>value.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
    .replace(/ō/g,'oo').replace(/ū/g,'uu').replace(/ē/g,'ee').replace(/ā/g,'aa').replace(/ī/g,'ii')
    .replace(/[\s~!?、。・（）()－-]/g,'');
  const latin=s=>fold(s).replace(/ou/g,'oo').replace(/([aiueo])\1/g,'$1');
  const indexTerms=bank.map(t=>{
    const forms=[t.jp,t.std,t.zh,region(t.k),areaLabel(t.k),places[stops[t.k].area].jp,stops[t.k].aliases,
      stops[t.k].locality||places[t.k].locality,thanks.has(t.id)?'謝謝 ありがとう 感謝 道謝 致謝 arigato':''];
    return {t, forms:forms.map(fold), roman:latin(t.roma)};
  });
  const themeAliases=new Map([['好累','累了'],['累了','累了'],['感謝','謝謝'],['ありがとう','謝謝'],['道謝','謝謝'],['謝謝','謝謝'],['再見','道別'],['多少錢','多少錢'],['鼓勵','加油']]);
  function lookup(query){
    const terms=query.trim().split(/\s+/).map(fold).filter(Boolean);
    if(!terms.length)return [];
    const topics=terms.map(term=>comparisons.find(([title])=>title===(themeAliases.get(term)||term))?.[1].split(' ')||[]);
    const matches=indexTerms.filter(({t,forms,roman})=>terms.every((term,i)=>topics[i].includes(t.id)||
      forms.some(x=>x.includes(term))||(/^[a-z]+$/.test(term)&&roman.includes(latin(term))))).map(r=>r.t);
    // Prioritize the requested meaning before related expressions.
    if(terms.length===1&&topics[0].length){
      const priority=topics[0].map(byId);
      return [...priority,...matches.filter(t=>!priority.includes(t))];
    }
    return matches;
  }
  const place=k=>stops[k].locality||(k==='chubu'?'愛知縣・尾張與三河':places[k].locality);
  const tally=k=>local(k).filter(t=>done.has(t.id)).length;
  const button=(action,label,cls='chip',extra='')=>`<button type="button" class="${cls}" data-walk="${action}" ${extra}>${label}</button>`;
  const active=b=>`aria-pressed="${b}"`;
  function bookmark(t){
    const marked=saved.has(t.id);
    return button('save:'+t.id,ic('bookmark',18),'walk-save',`aria-label="收藏 ${esc(t.jp)}" ${active(marked)}`);
  }
  const gloss=t=>`<strong lang="ja">${esc(t.jp)}</strong><small class="walk-roman" lang="ja-Latn">${esc(t.roma)}</small>`;
  function word(t,global=false){
    return `<div class="walk-word"><details><summary>
      <span>${global?`<small>${region(t.k)}</small>`:''}${gloss(t)}</span>
      <span><b lang="ja">${esc(t.std)}</b><span>${esc(t.zh)}</span></span>${ic('more',17)}
    </summary><div class="walk-ex">
      <p lang="ja">${esc(t.line)}</p><p>${esc(t.tr)}</p><p>${esc(t.note)}</p>
      ${global?`<a href="${url(t.k)}">${ic('pin',14)} ${place(t.k)}</a>`:''}
    </div></details>${bookmark(t)}</div>`;
  }
  const oldSources=k=>`<p class="attribution walk-refs">用語出處　${external(places[k].source.url,places[k].source.label)}
    ${extras[k]?external(extras[k][1],extras[k][0]):''}</p>`;
  function sources(k){
    const list=stops[k].refs||[];
    return (places[k]?oldSources(k):'') + (list.length?`<p class="attribution walk-refs">${places[k]?'延伸資料':'用語出處'}　${list.map(([label,href])=>external(href,label)).join('')}</p>`:'');
  }
  const tracks='https://mmsrv.ninjal.ac.jp/hogendanwa_db/cd/index.html';
  function story(k){
    const c=chapters[k],stop=stops[k],d=places[k]||{
      listen:'https://mmsrv.ninjal.ac.jp/hogendanwa_db/cdsound/'+stop.audio+'.MP3',
      listenLabel:'國立國語研究所・'+stop.recording+'田野錄音'
    };
    return `<div class="walk-story">
      <h3>${esc(c.title)}</h3><p>${esc(c.story)}</p><p>${esc(c.focus)}</p>
      ${c.ref?`<p class="attribution">${external(c.ref[1],c.ref[0])}</p>`:''}
      <section class="listen-box"><h3>${ic('headphones',19)} 聽在地聲音</h3>
      <p>${esc(mission[k]||stop.mission)}</p>
      ${d.audio?`<p class="small">${esc(d.audioTitle)}</p>
        <audio preload="none" controls src="${esc(d.audio)}" aria-label="${esc(d.audioTitle)}"></audio>
        <div class="walk-row walk-cues">${button('cue:15','0:15　なんでやろ') + button('cue:32','0:32　ほんま')}</div>
        <p class="small" role="status" data-sound></p>
        <p class="attribution">${esc(d.audioCredit)} ${external(d.audioLicense,'CC BY 4.0')}</p>`:
        k==='okinawa'?'<p class="small">沖繩縣提供首里詞彙錄音，點選原站的詞語可下載 MOV 檔。</p>':
        '<p class="small">田野錄音可練習在地語調，採錄地點和用詞可能與本課不同。</p>'}
      <div class="walk-links">${external(d.listen,d.listenLabel)}
      ${!d.audio&&k!=='okinawa'?external(tracks,'國立國語研究所・各地試聽目錄'):''}</div></section>
      ${sources(k)}</div>`;
  }
  const readings = {
    hokkaido:'Kyō wa shibareru ne. Shitakke ne.',tohoku:'Oshōshina.',kanto:'Oyagenee.',
    chubu:'Taberin.',kinki:'Nande yaro.',chugoku:'Ame jakē, basu de kaerō.',
    shikoku:'Ame ga furiyū.',kyushu:'Nan shiyō to?',okinawa:'Mensōre. / Chibariyō!'
  };
  function scene(k){
    const c=chapters[k];
    return `<section class="walk-scene"><div class="walk-label">${ic('music',16)} ${esc(c.scene)}</div>
      <p lang="ja">${esc(c.jp)}</p><small lang="ja-Latn" class="walk-roman">${esc(readings[k]||stops[k].reading)}</small><p>${esc(c.zh)}</p>
      <details><summary>這句怎麼用？</summary><p>${esc(c.why)}</p></details></section>`;
  }
  function passport(){
    return `<div class="walk-row"><b>${ic('trophy',18)} 方言練習進度</b><b>${done.size} / ${bank.length} 詞</b></div>
      <progress max="${bank.length}" value="${done.size}" aria-label="最近一次答對的詞數"></progress>
      <div class="walk-row">${button('mode:saved',ic('bookmark',16)+' 我的收藏 '+saved.size)}
      ${button('run:wrong','複習錯題 '+missed.size,'chip',missed.size?'':'disabled')}
      ${button('run:mix','全區挑戰 6 題')}</div>
      <small>${persistent?'每個詞以最近一次作答為準，進度保存在這台裝置。':'瀏覽器無法儲存，進度只保留到這次瀏覽結束。'}</small>`;
  }
  function shuffle(arr){
    const a=arr.slice();
    for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
    return a;
  }
  function question(t){
    const options=shuffle([t,...shuffle(local(t.k).filter(x=>x!==t)).slice(0,2)]);
    return {id:t.id,k:t.k,q:t.q,forms:options,options:options.map(x=>x.jp),answer:options.indexOf(t),feedback:t.line+'　'+t.tr+' '+t.note};
  }
  function compare(i){
    const [label,ids,note]=comparisons[i];
    return `<div class="walk-row">${comparisons.map(([s],j)=>button('pair:'+j,s,'chip',active(i===j))).join('')}</div>
      <p class="walk-hint">${note}</p><div class="walk-row walk-tools"><h3>各地的「${label}」</h3>${button('run:topic','練習這個主題','chip')}</div>${ids.split(' ').map(id=>word(byId(id),true)).join('')}`;
  }
  window.dialectWalk = function(root,path){
    const switching=!!root.querySelector('.walk-lesson');
    const [group,slug]=String(path||'').split('/');
    const groupKey=areas.includes(group)?group:'kinki';
    const nearby=localKeys(groupKey);
    const k=nearby.find(id=>stops[id].slug===slug)||nearby[0];
    const index=keys.indexOf(k), next=keys[(index+1)%keys.length];
    const labels={words:'在地用語',story:'故事與原音',compare:'各地怎麼說',test:'情境測驗'};
    const deck=local(k);
    let mode='words', rounds=[], step=0, errors=[], locked=false, pair=0, practice='region';
    root.innerHTML=`<div class="wrap page walk">${crumb()}
      <div class="page-head walk-top">
        <div><div class="eyebrow">DIALECT ATLAS</div><h1 class="page-title">日本方言地圖</h1>
          <p class="desc">走訪 ${areas.length} 個地區、${keys.length} 站，探索 ${bank.length} 筆在地用語。</p></div>
        <div class="walk-lookup">
          <form role="search" aria-label="方言辭典" class="walk-search">${ic('search',19)}
            <input type="search" aria-label="搜尋全部方言" placeholder="輸入方言、共通語、中文或地名" maxlength="70" autocomplete="off">
            <button type="submit" class="primary">查方言</button>
          </form>
          <div class="walk-suggest">試試看${['謝謝','おおきに','好累','大阪'].map(q=>button('find:'+q,q)).join('')}</div>
        </div>
      </div>
      <section class="walk-found panel" aria-label="方言查詢結果" hidden></section>
      <div class="atlas-layout">
        <div class="walk-side"><section class="panel atlas-card">${atlas(groupKey,true)}
        <nav class="regions" aria-label="選擇日本地區">${areas.map(key=>`<a class="chip ${key===groupKey?'chosen':''}" href="#map/${key}" ${key===groupKey?'aria-current="true"':''}>${places[key].name}</a>`).join('')}</nav>
        </section><section class="panel walk-progress"></section></div>
        <article class="panel walk-lesson" tabindex="-1">
          <div class="walk-row walk-head"><span class="walk-label">${ic('pin',16)} 第 ${String(index+1).padStart(2,'0')} 站　${place(k)}</span>
          <label><input type="checkbox" data-roman ${roman?'checked':''}> 羅馬拼音</label></div>
          <div class="walk-row walk-head"><h2>${areaLabel(k)}</h2><span data-score></span></div>
          ${nearby.length>1?`<nav class="walk-stations" aria-label="選擇在地課程">${nearby.map(id=>`<a class="chip" href="${url(id)}" ${id===k?'aria-current="page"':''}>${region(id)} <small>${local(id).length}</small></a>`).join('')}</nav>`:''}
          <div class="walk-tabs">${Object.entries(labels).map(([id,name])=>button('mode:'+id,name,'walk-tab',active(id===mode))).join('')}</div>
          <div class="walk-body"></div>
          <div class="walk-end"><a href="${url(next)}">下一站　${region(next)} ${ic('back',16)}</a></div>
        </article>
      </div></div>`;
    const host=root.querySelector('.walk'), area=host.querySelector('.walk-body'), lesson=host.querySelector('.walk-lesson');
    host.classList.toggle('walk-show',roman);
    const form=host.querySelector('.walk-search'), input=form.querySelector('input'), found=host.querySelector('.walk-found');
    let results=[];
    function find(shouldScroll=false){
      const q=input.value.trim();
      found.hidden=!q;
      if(!q){found.replaceChildren();results=[];return;}
      results=lookup(q);
      found.innerHTML=`<div class="walk-row walk-head">
          <h2 role="status">「${esc(q)}」<span class="walk-total">${results.length} 筆</span></h2>
          <div class="walk-row">${results.length?button('run:found','練習搜尋結果','primary'):''}
          ${button('clear',ic('x',15)+' 關閉')}</div>
        </div>
        ${results.length?`<div class="walk-matches">${results.map(t=>word(t,true)).join('')}</div>`:
        '<p>查不到這個詞。可以換成共通語、羅馬拼音，或只輸入地名。試試「ありがとう」或「ookini」。</p>'}`;
      if(shouldScroll) found.scrollIntoView({block:'nearest'});
    }
    function clearSearch(){
      input.value='';find();
    }
    form.addEventListener('submit',e=>{e.preventDefault();if(!input.value.trim()){input.focus();return;}find(true);});
    input.addEventListener('input',e=>{if(!e.isComposing)find();});
    input.addEventListener('compositionend',()=>find());
    function score(){
      host.querySelector('.walk-progress').innerHTML=passport();
      host.querySelector('[data-score]').textContent=`本站答對 ${tally(k)} / ${deck.length} 詞`;
    }
    function showLesson(){
      const r=lesson.getBoundingClientRect();
      if(r.top<0||r.top>window.innerHeight*.45) lesson.scrollIntoView({block:'start'});
    }
    function setMode(name){
      mode=name;
      host.querySelectorAll('.walk-tab').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.walk==='mode:'+mode)));
      if(name==='words'){
        area.innerHTML=scene(k)+`<div class="walk-row walk-tools"><h3>用語對照 <span class="walk-total">${deck.length} 筆</span></h3>${button('expand','展開全部例句')}</div>
          ${deck.map(t=>word(t)).join('')}${sources(k)}${button('run:region','練習這一站','primary')}`;
      }else if(name==='story'){
        area.innerHTML=story(k);
        const audio=area.querySelector('audio');
        if(audio) audio.addEventListener('error',()=>{
          if(!area.contains(audio))return;
          area.querySelector('[data-sound]').textContent='錄音暫時無法播放，請由下方連結開啟原始錄音與字幕。';
          area.querySelector('.walk-cues').remove(); audio.remove();
        },{once:true});
      }else if(name==='compare'){
        area.innerHTML=compare(pair);
      }else if(name==='saved'){
        area.innerHTML=`<div class="walk-row walk-tools"><h3>我的收藏</h3>${saved.size?button('run:saved','練習收藏','primary'):''}</div>`+
          (saved.size?bank.filter(t=>saved.has(t.id)).map(t=>word(t,true)).join(''):'<p>按用語旁的書籤，就能把不同地區的詞放在一起複習。</p>');
      }
    }

    function run(kind){
      const pool=kind==='topic'?comparisons[pair][1].split(' ').map(byId):kind==='found'?results:kind==='wrong'?bank.filter(t=>missed.has(t.id)):kind==='saved'?bank.filter(t=>saved.has(t.id)):
        kind==='mix'?shuffle(bank).sort((a,b)=>Number(done.has(a.id))-Number(done.has(b.id))).slice(0,6):deck;
      if(kind==='retry'){
        rounds=errors.map(t=>t.id?question(byId(t.id)):t);
      }else{
        rounds=shuffle(pool).map(question);
        if(kind==='region'&&chapters[k].choices) rounds.push({...chapters[k],k,options:chapters[k].choices});
      }
      if(!rounds.length)return;
      clearSearch();practice=kind; step=0; errors=[];
      setMode('test'); draw(); showLesson();
    }
    function draw(){
      locked=false;
      const item=rounds[step];
      const name={topic:'主題練習',found:'搜尋練習',region:'分站練習',wrong:'錯題複習',saved:'收藏練習',mix:'全區挑戰',retry:'再試一次'}[practice];
      if(!item){
        area.innerHTML=`<div class="walk-result">${ic('trophy',32)}<h3>${name}完成，答對 ${rounds.length-errors.length} / ${rounds.length} 題</h3>
        ${errors.length?errors.map(t=>`<p>${esc(t.q)}<br><b>${esc(t.options[t.answer])}</b></p>`).join('')+button('run:retry','重練這次錯題','primary'):'<p>全部答對！到下一站試試不同的說法吧。</p>'}
        <div class="walk-row">${button('run:mix','全區挑戰')+button('mode:words','回到用語')}</div></div>`;
        return;
      }
      area.innerHTML=`<section class="walk-quiz">
        <p class="walk-label">${name}　${step+1} / ${rounds.length}　·　${region(item.k)}${item.id?'':'・文化加分題'}</p>
        <h3>${esc(item.q)}</h3>
        ${item.options.map((v,i)=>button('answer:'+i,`<small>${String.fromCharCode(65+i)}</small> <span>${esc(v)}${item.forms?`<span class="walk-roman" lang="ja-Latn">${item.forms[i].roma}</span>`:''}</span>`,'walk-choice')).join('')}
        <div role="status" class="walk-answer"></div></section>`;
    }
    function answer(choice){
      if(locked)return;
      locked=true;
      const t=rounds[step], ok=choice===t.answer;
      if(!ok)errors.push(t);
      if(t.id){
        (ok?done:missed).add(t.id);(ok?missed:done).delete(t.id);
        persist(); score();
      }
      area.querySelectorAll('.walk-choice').forEach((b,i)=>{
        b.disabled=true;
        if(i===t.answer)b.classList.add('correct');
        else if(i===choice)b.classList.add('wrong');
      });
      area.querySelector('.walk-answer').innerHTML=`<strong>${ok?'答對了！':'正解是 '+esc(t.options[t.answer])}</strong>
        <p>${esc(t.feedback)}</p><div class="walk-row">${button('next',step+1<rounds.length?'下一題':'看結果','primary')}
        ${t.id?bookmark(byId(t.id)):''}</div>`;
      area.querySelector('[data-walk="next"]').focus({preventScroll:true});
    }
    host.addEventListener('change',e=>{
      if(!e.target.matches('[data-roman]'))return;
      roman=e.target.checked;host.classList.toggle('walk-show',roman);persist();score();
    });
    host.addEventListener('click',e=>{
      const link=e.target.closest('a');
      if(link && link.hash===location.hash && link.hash.startsWith('#map/')){
        clearSearch();
        e.preventDefault();setMode('words');showLesson();return;
      }
      const b=e.target.closest('[data-walk]');
      if(!b)return;
      const [op,arg]=b.dataset.walk.split(':');
      if(op==='find'){input.value=arg;find(true);return;}
      if(op==='clear'){clearSearch();input.focus();return;}
      if(op==='mode'){clearSearch();
        if(arg==='test')run('region');else setMode(arg);
        showLesson();
      }else if(op==='run')run(arg);
      else if(op==='answer')answer(Number(arg));
      else if(op==='next'){step++;draw();showLesson();area.querySelector('button')?.focus({preventScroll:true});}
      else if(op==='pair'){pair=Number(arg);area.innerHTML=compare(pair);area.querySelector('[aria-pressed=true]').focus({preventScroll:true});}
      else if(op==='save'){
        if(saved.has(arg))saved.delete(arg);else saved.add(arg);
        persist();score();
        host.querySelectorAll(`[data-walk="save:${arg}"]`).forEach(el=>el.setAttribute('aria-pressed',String(saved.has(arg))));
        if(mode==='saved')setMode(mode);
      }else if(op==='expand'){
        const open=b.getAttribute('aria-pressed')!=='true';
        area.querySelectorAll('.walk-word details').forEach(d=>d.open=open);
        b.setAttribute('aria-pressed',String(open));b.textContent=open?'收合全部例句':'展開全部例句';
      }else if(op==='cue'){
        const a=area.querySelector('audio');
        if(a){
          a.currentTime=Number(arg);
          a.play().catch(()=>{if(area.contains(a))area.querySelector('[data-sound]').textContent='請按播放器的播放鍵，或到原站聆聽。';});
        }
      }
    });
    score();setMode(mode);
    if(window.matchMedia('(max-width: 900px)').matches&&switching)showLesson();
    else if(lesson.getBoundingClientRect().top<0)showLesson();
  };
})();
