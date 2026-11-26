'use strict';

// The video ID always refers to the artist's published video for this title.
window.DISCOVERY_TRACKS = [
  {
    id: 'kitani-scar', title: 'スカー', artist: 'キタニタツヤ', album: 'ROUNDABOUT', video: 'pb_fwnVamdI',
    aliases: ['Scar', 'Kitani Tatsuya', 'Tatsuya Kitani', '木谷龍也', '木谷竜也'],
    theme: '從歌名的「傷痕」出發。聽完一段後，試著用自己的話描述這道痕跡對說話者的意義。',
    study: '把「スカー」拍成三拍：ス・カ・ー。末尾的長音占一拍。跟唱時聽聽看，旋律又把它延長了多久。'
  },
  {
    id: 'kitani-seija', title: '聖者の行進', artist: 'キタニタツヤ', album: 'BIPOLAR', video: 'e9RVh2bXA8M',
    aliases: ['When The Weak Go Marching In', 'Seija no Koushin', 'Kitani Tatsuya', 'Tatsuya Kitani', '木谷龍也'],
    theme: '日文歌名寫「聖者」，官方英文歌名卻選了 the weak。可以從這個落差，想想歌中隊伍代表哪些人。',
    study: '「聖者の行進」以「の」連接兩個名詞。試著換成「聖者が行進する」，觀察標題如何變成有主詞與動作的一句話。'
  },
  {
    id: 'natori-friday-night', title: 'フライデー・ナイト', artist: 'なとり', album: '劇場', video: '4Pls29qqg6Y',
    aliases: ['Friday Night', 'natori', '星期五晚上'],
    theme: '留意一個人怎麼在看似灑脫的口吻裡說出願望。唱到願望和邀約時，句尾的力道有什麼變化？',
    study: '把「～たい」和「～よう」分開聽。前者說出自己想做的事，後者放在對話裡可以是邀約，也可以是說話者的決心。'
  },
  {
    id: 'natori-sarushibai', title: '猿芝居', artist: 'なとり', album: '劇場', video: 'bjYG08Cdix4',
    aliases: ['Saru Shibai', 'Sarushibai', 'natori', 'さるしばい'],
    theme: '歌名可以讓人想到一場演技拙劣的戲。帶著這層意思重聽，留意自己在什麼地方開始懷疑歌中角色的真心。',
    study: '「芝居をする」可以指演戲，「猿芝居」還可比喻一眼就能看穿的把戲。試著替「裝作忘記朋友生日」的情境選一個說法。'
  },
  {
    id: 'otoda-yozora', title: '夜空', artist: '音田雅則', album: '', video: 'B3AIWEYJ2Z4',
    aliases: ['Yozora', 'よぞら', 'Masanori Otoda', 'Otoda Masanori'],
    theme: '夜空讓說話者想起一個人。聽一遍找出確實發生過的回憶，再聽一遍找出只能想像的重逢。',
    study: '比較「会う」（見面）、「会える」（能見面）和「会えたら」（如果能見面）。最後一句的「た」是條件形的一部分，不代表真的見到了。'
  },
  {
    id: 'otoda-wedding', title: 'ウエディング', artist: '音田雅則', album: '', video: 'OqD4TP3UVwk',
    aliases: ['Wedding', 'ウェディング', 'Masanori Otoda', 'Otoda Masanori'],
    theme: '音田雅則為姊姊的婚禮寫了這首歌。從家人的視角讀歌詞，回憶裡那些日常的小事會聽出不同的重量。',
    study: '聽「～てくれた」時，找出誰做了這件事，以及誰因此感受到照顧。「くれた」讓回憶裡多了一層感謝。'
  },
  {
    id: 'tuki-sakura-kimi-watashi', title: 'サクラキミワタシ', artist: 'tuki.', album: '15', video: 'rpVvPAFaoqM',
    aliases: ['SAKURA KIMI WATASHI', 'さくらきみわたし', 'tuki'],
    theme: '櫻花、你、我，三個詞在標題裡並排。先想像三者的距離，再聽歌裡的場景和你的想像有沒有不同。',
    study: '歌名沒有助詞。練習把「サクラ」「キミ」「ワタシ」放進自己寫的句子，用「と」表達陪伴，用「は」選出想談的人或事。'
  },
  {
    id: 'tuki-inferno-love-letter', title: '地獄恋文', artist: 'tuki.', album: '15', video: 'Tghdn998C8w',
    aliases: ['Inferno Love Letter', 'インフェルノラブレター', 'tuki'],
    theme: '「地獄」和「戀書」放在一起，帶出兩種相衝的情緒。聽完後，試著用不同的中文詞分別形容這兩種心情。',
    study: '「恋文」一般讀作「こいぶみ」。這首歌的標題另標「インフェルノラブレター」，可以比較漢字傳達的意象與指定讀音的節奏。'
  }
].map(song => ({...song, official: 'https://www.youtube.com/watch?v=' + song.video}));
