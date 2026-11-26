window.DIALECTS = {
  hokkaido: {
    name: "北海道", jp: "北海道", locality: "北海道・札幌等地",
    intro: "「しばれる」形容冷到發凍。跟朋友分開時，則可以用「したっけね」輕輕道別。",
    examples: [
      { dialect: "しばれる", standard: "とても寒い", zh: "冷得要命、冷到發凍。" },
      { dialect: "したっけね", standard: "じゃあ、またね", zh: "那就下次見囉。" }
    ],
    source: { label: "北海道觀光振興機構・北海道の方言（第 21 頁）", url: "https://www.visit-hokkaido.jp/lsc/upfile/document/0000/0028/28_1_file.pdf" },
    audio: null, listen: "https://mmsrv.ninjal.ac.jp/hogendanwa_db/cdsound/01track01.MP3",
    listenLabel: "聽北海道的田野錄音（國立國語研究所）"
  },
  tohoku: {
    name: "東北", jp: "東北", locality: "山形縣・米澤市",
    intro: "想像朋友遞來一杯熱茶。在米澤可以回一句「おしょうしな」，接著用「あいべ」招呼大家一起走。",
    examples: [
      { dialect: "おしょうしな", standard: "ありがとう", zh: "謝謝你。" },
      { dialect: "あいべ", standard: "行きましょう", zh: "一起走吧。" }
    ],
    source: { label: "米澤觀光會議協會・米沢の方言", url: "https://samidare.jp/yonezawa/note.php?lid=422533&p=log" },
    audio: null, listen: "https://mmsrv.ninjal.ac.jp/hogendanwa_db/cdsound/03track12.MP3",
    listenLabel: "聽山形縣的田野錄音（國立國語研究所）"
  },
  kanto: {
    name: "關東", jp: "関東", locality: "群馬縣・高崎市",
    intro: "關東也有豐富的在地詞彙。高崎的地方文化資料收錄了形容跪坐的「おっくべ」，還有表達心疼的「おやげねえ」。",
    examples: [
      { dialect: "おっくべ", standard: "正座", zh: "跪坐，腳背貼地坐在腳跟上的姿勢。" },
      { dialect: "おやげねえ", standard: "かわいそう", zh: "好可憐，讓人心疼。" }
    ],
    source: { label: "高崎市・高崎地方文化問答（第 41 題）", url: "https://www.city.takasaki.gunma.jp/uploaded/attachment/5982.pdf" },
    audio: null, listen: "https://mmsrv.ninjal.ac.jp/hogendanwa_db/cdsound/07track01.MP3",
    listenLabel: "聽群馬縣的田野錄音（國立國語研究所）"
  },
  chubu: {
    name: "中部", jp: "中部", locality: "愛知縣・名古屋周邊（尾張）",
    intro: "尾張的「でら」可以加重語氣。聽到「えらい」時要留意語境，說身體「えらい」是在喊累。",
    examples: [
      { dialect: "でら", standard: "とても", zh: "非常、超級。放在想強調的詞前面。" },
      { dialect: "体がえらい", standard: "体が疲れた", zh: "身體好累。" }
    ],
    source: { label: "愛知縣・生活支援指南（第 46 頁）", url: "https://www.pref.aichi.jp/uploaded/attachment/319503.pdf" },
    audio: null, listen: "https://mmsrv.ninjal.ac.jp/hogendanwa_db/cdsound/09track08.MP3",
    listenLabel: "聽愛知縣的田野錄音（國立國語研究所）"
  },
  kinki: {
    name: "近畿（關西）", jp: "近畿", locality: "京都府・京都市",
    intro: "兩位京都朋友約見面卻錯過了彼此。聽這段 1964 年的真實對話，先抓 15 秒附近的「なんでやろ」，再留意 32 秒附近的「ほんま」。",
    examples: [
      { dialect: "なんでやろ", standard: "どうしてだろう", zh: "怎麼會這樣呢？帶著疑惑自問。" },
      { dialect: "ほんま", standard: "本当", zh: "真的、當真。" }
    ],
    source: { label: "京都市方言・對話逐字稿", url: "https://commons.wikimedia.org/wiki/TimedText:Kyoto_women_conversation_in_1964.ogg.ja.srt" },
    audio: "https://upload.wikimedia.org/wikipedia/commons/e/e6/Kyoto_women_conversation_in_1964.ogg",
    audioTitle: "京都市・兩位朋友的對話（1964 年，35 秒）",
    audioCredit: "日本國立國語研究所・上村幸雄、德川宗賢錄音。《方言録音資料シリーズ 11 京都市方言》選段，沿用原檔。",
    audioLicense: "https://creativecommons.org/licenses/by/4.0/",
    audioSource: "https://commons.wikimedia.org/wiki/File:Kyoto_women_conversation_in_1964.ogg",
    listen: "https://commons.wikimedia.org/wiki/File:Kyoto_women_conversation_in_1964.ogg",
    listenLabel: "開啟原始錄音與字幕"
  },
  chugoku: {
    name: "中國地方", jp: "中国", locality: "廣島縣・廣島方言",
    intro: "「じゃけえ」可以接在前面的敘述後，引出理由或結論。遇上嫌麻煩、懶得出門的日子，廣島也有「たいぎい」這個詞。",
    examples: [
      { dialect: "じゃけえ", standard: "だから", zh: "所以、就是因為這樣。" },
      { dialect: "たいぎい", standard: "おっくうだ", zh: "提不起勁，想到要做就覺得麻煩。" }
    ],
    source: { label: "廣島縣・広島県の方言", url: "https://www.pref.hiroshima.lg.jp/soshiki/19/1178070843217.html" },
    audio: null, listen: "https://mmsrv.ninjal.ac.jp/hogendanwa_db/cdsound/15track01.MP3",
    listenLabel: "聽廣島縣的田野錄音（國立國語研究所）"
  },
  shikoku: {
    name: "四國", jp: "四国", locality: "高知縣・高知市（土佐方言）",
    intro: "「知っちゅう」裡的「ちゅう」表示狀態持續，這裡指「已經知道」。若朋友告訴你「ざんじ」，聽懂它就知道時間很緊。",
    examples: [
      { dialect: "知っちゅう", standard: "知っている", zh: "我知道、我曉得。" },
      { dialect: "ざんじ", standard: "すぐに", zh: "馬上、立刻。" }
    ],
    source: { label: "高知市大橋通商店街振興組合・土佐弁", url: "https://kochikc.co.jp/ohashidori/tosaben/tosaben.html" },
    audio: null, listen: "https://www.kochi-u.ac.jp/cersi/news/2025040200034/",
    listenLabel: "收聽高知大學與 FM 高知的土佐方言節目"
  },
  kyushu: {
    name: "九州", jp: "九州", locality: "福岡縣・福岡市（博多方言）",
    intro: "福岡朋友傳來「なんしようと？」是在問你現在做什麼。把句尾連起來聽，再用「よかよ」練習回應邀約。",
    examples: [
      { dialect: "なんしようと？", standard: "何をしているの？", zh: "你在做什麼呀？" },
      { dialect: "よかよ", standard: "いいよ", zh: "好呀、可以喔。" }
    ],
    source: { label: "福岡市南區・多元文化交流手冊（第 10 頁）", url: "https://www.city.fukuoka.lg.jp/minamiku/k-shinko/shisei/gaikokujintochikijuminnokoryujigyo/documents/tabunkakyosei_guidebook.pdf" },
    audio: null, listen: "https://mmsrv.ninjal.ac.jp/hogendanwa_db/cdsound/18track01.MP3",
    listenLabel: "聽福岡縣的田野錄音（國立國語研究所）"
  },
  okinawa: {
    name: "沖繩", jp: "沖縄", locality: "沖繩縣・那霸市首里",
    intro: "琉球諸語在各島之間有各自的說法。這裡選用首里的沖繩語（うちなーぐち），可以從歡迎來客與幫人加油的兩句話開始。",
    examples: [
      { dialect: "めんそーれ", standard: "いらっしゃい", zh: "歡迎，快請進。" },
      { dialect: "ちばりよー", standard: "がんばれよ", zh: "加油喔！" }
    ],
    source: { label: "沖繩縣・しまくとぅば教室", url: "https://www.pref.okinawa.jp/kyoiku/kodomo/1002688/1002689/1002690.html" },
    audio: null, listen: "https://www.pref.okinawa.jp/kyoiku/kodomo/1002688/1002689/1002690.html",
    listenLabel: "到沖繩縣網站聽這兩個首里詞語（MOV）"
  }
};
