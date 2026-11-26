'use strict';

// Follow the artist or label's own links. A mailing list, a ticket account and
// a paid fan club are distinct products; retain the service name in the label.
window.ARTISTS_DATA = [
  {
    id:'kitani',name:'キタニタツヤ',latin:'Tatsuya Kitani',
    aliases:['Kitani Tatsuya','木谷龍也','木谷竜也','きたにたつや'],
    bio:'從網路投稿、彈貝斯到替其他歌手寫歌，キタニタツヤ的創作橫跨樂團和動畫音樂。〈青のすみか〉為《咒術迴戰》「懷玉・玉折」的片頭曲。聽副歌時，可以留意明亮的旋律怎麼襯出回望青春的距離感。',
    song:{title:'青のすみか',video:'zuoVd2QNxJo',album:'ROUNDABOUT'},
    links:[
      ['官方網站','https://tatsuyakitani.com/'],['官方周邊','https://shop.tatsuyakitani.jp/'],['歌迷會員・CLUB UNREALITY','https://clubunreality.com/'],
      ['X','https://x.com/TatsuyaKitani'],['X・工作團隊','https://x.com/TatsuyaKitani2'],['Instagram','https://www.instagram.com/inunohone/'],['Instagram・工作團隊','https://www.instagram.com/tatsuyakitani2/'],
      ['YouTube','https://www.youtube.com/channel/UCgP3GbgbuVzAhlctGU5yuPA'],['TikTok','https://www.tiktok.com/@inunohone']
    ],
    sources:[['Echoes 廠牌介紹','https://echoes-label.com/news/detail/?id=575243'],['官方 MV 公告','https://tatsuyakitani.com/news/1269/']]
  },
  {
    id:'natori',name:'なとり',latin:'natori',aliases:['Natori','なとり / natori'],
    bio:'なとり受 2000 年代流行樂與網路音樂文化影響，從社群平台發表創作。談到不公開正臉時，他提過希望留給聽者想像歌曲的空間。聽〈Overdose〉可以跟著低聲、貼近說話的唱法，練習日文和英語詞彙交替時的節奏。',
    song:{title:'Overdose',video:'H08YWE4CIFQ',album:'劇場'},
    links:[
      ['官方網站','https://natori-official.com/'],['官方周邊・NATORIUM','https://natorium-store.jp/'],['官方電子報','https://www.sonymusic.co.jp/event/103756'],
      ['X','https://x.com/Siritoriyowai_'],['X・工作團隊','https://x.com/natori_office'],['Instagram','https://www.instagram.com/Siritoriyowai_/'],['YouTube','https://www.youtube.com/@Siritoriyowai_'],['TikTok','https://www.tiktok.com/@siritoriyowai_']
    ],
    sources:[['歌手官方網站','https://natori-official.com/'],['OTOTOY 本人對談','https://ototoy.jp/feature/2025112603/3']]
  },
  {
    id:'otoda',name:'音田雅則',latin:'Masanori Otoda',aliases:['Otoda Masanori','音田 雅則','おとだまさのり'],
    bio:'京都出身的音田雅則，曾為姊姊的婚禮寫下〈ウエディング〉。〈fake face dance music〉呈現另一面：舞曲節拍碰上帶著苦味的戀愛敘事。喜歡覆面系作品的聽眾，可以從這支以視覺故事帶出情緒的 MV 認識他的聲音。',
    song:{title:'fake face dance music',video:'QGe4-PEdu_4',album:'fake face dance music'},
    links:[
      ['官方網站','https://otodamasanori.com/'],['官方周邊','https://www.official-store.jp/otodamasanori/'],['歌迷會員・FC OTODA','https://fcotoda.com/'],
      ['X','https://x.com/masanori_otoda'],['Instagram','https://www.instagram.com/otodaaaa_/'],['YouTube','https://www.youtube.com/@otodamasanori6557'],['TikTok','https://www.tiktok.com/@__masa00']
    ],
    sources:[['Sony Music 歌手介紹','https://www.sonymusic.co.jp/artist/MasanoriOtoda/profile/'],['MV 製作團隊 Basedon','https://basedon.jp/work/work-1645/']]
  },
  {
    id:'kaze',name:'藤井風',latin:'Fujii Kaze',aliases:['藤井 風','藤井风','ふじいかぜ','Kaze Fujii'],
    bio:'從岡山長大、受父親影響而學鋼琴，藤井風早期在 YouTube 上傳翻奏。到了自己的作品裡，家鄉的說話方式也進入旋律。〈何なんw〉的「ワシ」是自稱，「言うた」可對照共通語「言った」；邊唱邊比較，能聽見方言本身的節奏。',
    song:{title:'何なんw',video:'Nt6ZwuVzOS4',album:'HELP EVER HURT NEVER'},
    links:[
      ['官方網站','https://fujiikaze.com/'],['官方周邊','https://fujiikaze.store.hehnrecords.com/'],['官方電子報','https://fujiikaze.com/newsletter/'],
      ['Instagram','https://www.instagram.com/fujiikaze/'],['X・工作團隊','https://x.com/fujiikazestaff'],['YouTube','https://www.youtube.com/@FujiiKaze'],['TikTok','https://www.tiktok.com/@fujiikaze1997'],['Facebook','https://www.facebook.com/FujiiKazeofficial/'],['微博','https://m.weibo.cn/u/7742488183'],['bilibili','https://space.bilibili.com/3494373476010253'],['官方連結總覽','https://linktr.ee/fujiikaze.official']
    ],
    sources:[['歌手官方介紹','https://fujiikaze.com/profile/'],['RKB 每日放送・歌裡的岡山腔','https://rkb.jp/article/102503/']]
  },
  {
    id:'yonezu',name:'米津玄師',latin:'Kenshi Yonezu',aliases:['Yonezu Kenshi','よねづけんし','米津玄师','ハチ','Hachi'],
    bio:'米津玄師曾以「ハチ」名義發表使用歌聲合成軟體的作品，之後以本名演唱，也親手繪製唱片封面。聽〈Lemon〉時，可以留意敘事如何在當下和回憶之間移動，再回頭比較動詞的時態。',
    song:{title:'Lemon',video:'SX_ViT4Ra7k',album:'STRAY SHEEP'},
    links:[
      ['官方網站','https://reissuerecords.net/'],['官方周邊','https://reissuerecords.net/goods/'],['票務與商店共用會員','https://account.kenshiyonezu.jp/'],
      ['X','https://x.com/hachi_08'],['X・工作團隊','https://x.com/reissuerecords'],['Instagram','https://www.instagram.com/hachi_08/'],['Instagram・工作團隊','https://www.instagram.com/reissue_records/'],
      ['YouTube','https://www.youtube.com/@KenshiYonezu'],['TikTok','https://www.tiktok.com/@kenshiyonezu_08'],['微博','https://www.weibo.com/u/6888753808'],['Niconico','https://www.nicovideo.jp/user/380847/mylist/'],['LINE・官方加入說明','https://reissuerecords.net/2016/06/02/米津玄師-line-公式アカウント開設/']
    ],
    sources:[['REISSUE RECORDS 歌手介紹','https://reissuerecords.net/profile/'],['〈Lemon〉官方唱片資料','https://reissuerecords.net/discography/lemon/']]
  },
  {
    id:'tuki',name:'tuki.',latin:'tuki.',aliases:['tuki','つき','ツキ'],
    bio:'tuki. 從吉他自彈自唱起步，以〈晩餐歌〉出道。她以不公開正臉的方式演出，曾在台灣場用圍著薄幕的月亮舞台呈現歌曲。跟著〈晩餐歌〉唱時，可以先抓住吉他的拍點，再聽主歌裡像在說話的停頓。',
    song:{title:'晩餐歌',video:'oZpYEEcvu5I',album:'15'},
    links:[
      ['官方網站','https://tuki-official.net/'],['官方周邊','https://official-goods-store.jp/tuki/'],['歌迷會員・月人','https://tuki-official.net/about/membership'],
      ['X','https://x.com/tuki_music_'],['Instagram','https://www.instagram.com/tuki.music.official/'],['YouTube','https://www.youtube.com/@tuki.music_official'],['TikTok','https://www.tiktok.com/@tuki.music'],['LINE','https://lin.ee/LOFTEuf']
    ],
    sources:[['官方 MV 頁','https://tuki-official.net/movies/95869'],['日刊體育・台灣演出報導','https://www.nikkansports.com/entertainment/news/202604060000427.html']]
  }
];
