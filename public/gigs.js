'use strict';

// Each date is the performance date in the venue's local time.
// Reviewed against official artist, label and tour announcements on 2026-11-23.
window.OTOHA_LIVE_LINKS = {
  kitani: 'https://tatsuyakitani.com/live/',
  natori: 'https://natori-official.com/live/',
  otoda: 'https://otodamasanori.com/live/',
  kaze: 'https://fujiikaze.com/tour/',
  yonezu: 'https://reissuerecords.net/live/',
  tuki: 'https://tuki-official.net/contents/schedule'
};

window.OTOHA_GIGS = (() => {
  const shows = [];
  function add(artist, title, source, stops) {
    for (const [country, city, venue, dates] of stops) {
      for (const date of dates) shows.push({artist, date, title, venue, city, country, source});
    }
  }

  add('kitani', 'ONEMAN ARENA TOUR “DEKAI / PURE”', 'https://tatsuyakitani.com/news/2500/', [
    ['JP', '名古屋', 'クロコくんホール（日本ガイシホール）', ['2026-12-05']],
    ['JP', '橫濱', 'ぴあアリーナMM', ['2027-01-16', '2027-01-17']],
    ['JP', '神戶', 'GLION ARENA KOBE', ['2027-01-23', '2027-01-24']]
  ]);

  add('natori', 'ONE-MAN LIVE TOUR「行進」', 'https://www.sonymusic.co.jp/artist/natori/info/582325', [
    ['JP', '東京', '東京ガーデンシアター', ['2026-12-05', '2026-12-06']]
  ]);
  add('natori', 'FM802 RADIO CRAZY 2026', 'https://www.sonymusic.co.jp/artist/natori/live/', [
    ['JP', '大阪', 'INTEX Osaka', ['2026-12-27']]
  ]);
  add('natori', 'COUNTDOWN JAPAN 26/27', 'https://natori-official.com/live/?page=archive', [
    ['JP', '千葉', '幕張メッセ', ['2026-12-31']]
  ]);
  add('natori', 'なとり Zepp TOUR 2027', 'https://www.sonymusic.co.jp/artist/natori/info/587715', [
    ['JP', '橫濱', 'KT Zepp Yokohama', ['2027-04-06', '2027-04-07']],
    ['JP', '名古屋', 'Zepp Nagoya', ['2027-04-15', '2027-04-16']],
    ['JP', '大阪', 'Zepp Osaka Bayside', ['2027-04-23', '2027-04-24']],
    ['JP', '福岡', 'Zepp Fukuoka', ['2027-06-18', '2027-06-19']],
    ['JP', '札幌', 'Zepp Sapporo', ['2027-06-25', '2027-06-26']],
    ['JP', '東京', 'Zepp DiverCity (TOKYO)', ['2027-07-01', '2027-07-02']]
  ]);

  add('otoda', 'One Man Tour 2026 “Hiraeth”', 'https://otodamasanori.com/live/in.html?liveid=55197', [
    ['JP', '札幌', '札幌近松', ['2026-12-06']],
    ['JP', '東京', 'Zepp Haneda (TOKYO)', ['2026-12-11']]
  ]);

  add('kaze', 'Prema World Tour', 'https://hehn.fujiikaze.com/pwt/', [
    ['JP', '大阪', '京セラドーム大阪', ['2026-12-10', '2026-12-12', '2026-12-13']],
    ['JP', '東京', '東京ドーム', ['2026-12-19', '2026-12-20']],
    ['KR', '首爾', 'Gocheok Sky Dome', ['2027-01-09']]
  ]);

  add('yonezu', '米津玄師 2026 TOUR / GHOST', 'https://reissuerecords.net/2026/10/06/2026-tour-ghost/', [
    ['JP', '福岡', 'マリンメッセ福岡 A館', ['2026-11-27', '2026-11-28']],
    ['JP', '宮城・利府町', 'セキスイハイムスーパーアリーナ', ['2026-12-03', '2026-12-04']],
    ['JP', '名古屋', 'ポートメッセなごや 第1展示館', ['2026-12-08', '2026-12-09']],
    ['JP', '橫濱', 'K-Arena Yokohama', ['2026-12-16', '2026-12-17']]
  ]);
  add('yonezu', 'KENSHI YONEZU 2026–2027 WORLD TOUR / GHOST', 'https://reissuerecords.net/2026/10/22/kenshi-yonezu-2026-2027-world-tour-ghost/', [
    ['TW', '台北', '臺北大巨蛋', ['2026-12-26', '2026-12-27']],
    ['KR', '仁川（首爾站）', 'INSPIRE ARENA', ['2027-01-14', '2027-01-16', '2027-01-17']],
    ['SG', '新加坡', 'Singapore Indoor Stadium', ['2027-01-29', '2027-01-30']],
    ['US', '奧克蘭', 'Oakland Arena', ['2027-02-04']],
    ['US', '洛杉磯地區', 'Kia Forum', ['2027-02-06']],
    ['MX', '墨西哥城', 'Palacio de los Deportes', ['2027-02-09']],
    ['US', '紐華克', 'Prudential Center', ['2027-02-12']],
    ['CA', '多倫多', 'Scotiabank Arena', ['2027-02-14']],
    ['GB', '倫敦', 'The O2', ['2027-02-24']],
    ['FR', '巴黎', 'Accor Arena', ['2027-02-26']],
    ['NL', '阿姆斯特丹', 'Ziggo Dome', ['2027-02-28']]
  ]);

  add('tuki', '秋の修学旅行〜天体観測〜', 'https://tuki-official.net/contents/1094029', [
    ['JP', '大阪', 'フェスティバルホール', ['2026-11-26']],
    ['JP', '名古屋', 'Niterra 日本特殊陶業市民会館 フォレストホール', ['2026-12-02']]
  ]);
  add('tuki', '星降る晩餐会（與星街すいせい共演）', 'https://tuki-official.net/contents/1104832', [
    ['JP', '橫濱', 'Kアリーナ横浜', ['2026-12-20']]
  ]);
  add('tuki', 'FM802 RADIO CRAZY 2026', 'https://tuki-official.net/contents/1125640', [
    ['JP', '大阪', 'INTEX Osaka', ['2026-12-26']]
  ]);
  add('tuki', 'COUNTDOWN JAPAN 26/27', 'https://tuki-official.net/contents/1118769', [
    ['JP', '千葉', '幕張メッセ', ['2026-12-29']]
  ]);

  return shows.sort((a, b) => a.date.localeCompare(b.date));
})();
