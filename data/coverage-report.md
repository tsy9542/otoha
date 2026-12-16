# OTOHA 離線索引覆蓋率報告（原型）

產生時間：2026-12-16T15:35:15.061Z

- 目錄歌曲：237 首
- 已有逐句配對：188 首（79%）
- 本次批次探測未配對歌曲：49 首

## 探測結果分類

| 分類 | 首數 | 意義 |
| --- | ---: | --- |
| already-timed | 188 | 原本就有逐句配對 |
| caption-sync-possible | 12 | MV 有日文字幕軌，可走字幕對齊 |
| new-verified-pair | 7 | 離線找到官方音源＋通過現行嚴格驗證的歌詞，可直接寫入配對表 |
| probable-sync-no-audio | 6 | 同步歌詞長度與 Apple 錄音相符（≤3 秒），但還沒找到官方音源影片 |
| audio-no-lyrics | 6 | 找到官方音源但 LRCLIB 無可用歌詞 |
| probable-sync-offset | 5 | 有同步歌詞、長度差 3–8 秒，可能需 offset 微調 |
| strict-pass-unpaired | 4 | 歌詞本身符合嚴格條件，但音源配對在上游失敗，值得人工看 |
| reading-lyrics-only | 4 | 只有閱讀歌詞（無時間軸） |
| probable-sync-audio | 2 | 已找到官方音源，且同步歌詞長度差 ≤3 秒，評分制下可標「推定同步」 |
| nothing-found | 2 | 音源、歌詞、字幕都沒找到 |
| mv-only | 1 | 只有 MV，音源與歌詞都沒找到 |

若把 new-verified-pair、probable-sync（含 no-audio 需再補音源或 MV offset 檢查）、caption-sync-possible 都上線，逐句可用率約 215/237（91%）。

## 各歌手覆蓋

| 歌手 | 目錄歌曲 | 已配對 | 新驗證 | 推定同步 | 字幕可對齊 | 僅閱讀 | 找不到 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| YOASOBI | 9 | 8 | 0 | 1 | 0 | 0 | 0 |
| 米津玄師 | 12 | 12 | 0 | 0 | 0 | 0 | 0 |
| 藤井風 | 27 | 18 | 1 | 0 | 6 | 0 | 1 |
| キタニタツヤ | 19 | 18 | 0 | 1 | 0 | 0 | 0 |
| なとり | 36 | 27 | 3 | 2 | 1 | 0 | 2 |
| 音田雅則 | 17 | 6 | 1 | 0 | 4 | 3 | 2 |
| tuki. | 14 | 10 | 0 | 2 | 1 | 0 | 1 |
| ヨルシカ | 20 | 18 | 0 | 1 | 0 | 1 | 0 |
| ずっと真夜中でいいのに。 | 8 | 7 | 1 | 0 | 0 | 0 | 0 |
| Eve | 21 | 15 | 0 | 2 | 0 | 0 | 3 |
| Mrs. GREEN APPLE | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| RADWIMPS | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| Ado | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| BUMP OF CHICKEN | 1 | 1 | 0 | 0 | 0 | 0 | 0 |
| スピッツ | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| Aimer | 12 | 11 | 0 | 1 | 0 | 0 | 0 |
| Official髭男dism | 6 | 5 | 0 | 1 | 0 | 0 | 0 |
| Vaundy | 11 | 11 | 0 | 0 | 0 | 0 | 0 |
| King Gnu | 19 | 17 | 1 | 1 | 0 | 0 | 0 |
| あいみょん | 1 | 1 | 0 | 0 | 0 | 0 | 0 |

## 新找到的已驗證配對（可寫入配對表）

- なとり〈DRESSING ROOM〉MV `6ehlre47fsg` → 音源 `8q1Zth5TGe8`，LRCLIB record 32335734
- なとり〈メーベル〉MV `null` → 音源 `gBz1gvr7xEw`，LRCLIB record 23388650
- なとり〈夜の歯車〉MV `null` → 音源 `SVNpP4ZJIbc`，LRCLIB record 5904063
- 音田雅則〈back shot〉MV `XMkQggvVFsE` → 音源 `6e7VipWSoQc`，LRCLIB record 40861151
- ずっと真夜中でいいのに。〈メディアノーチェ〉MV `sBpITQ7oXxM` → 音源 `kiyL9uN0VVU`，LRCLIB record 40557151
- 藤井風〈damn〉MV `yP7K2lXr6GA` → 音源 `b-ll2MY1YsY`，LRCLIB record 1899424
- King Gnu〈TWILIGHT!!!〉MV `qIcIpSyHcyM` → 音源 `bPGvr6G4ddU`，LRCLIB record 38943307

## 推定同步候選（評分制下可上線，附 offset）

- スピッツ〈ロビンソン〉LRCLIB 8144057，長度差 0s，專輯不符，文字一致
- なとり〈金木犀〉LRCLIB 31906221，長度差 0s，專輯相符，文字一致
- なとり〈SPEED〉LRCLIB 35755906，長度差 0s，專輯不符，文字一致
- なとり〈pupa〉LRCLIB 39441183，長度差 0s，專輯不符，文字一致
- キタニタツヤ〈君と生きて君と死にたい！〉LRCLIB 40873067，長度差 4s，專輯不符，文字一致
- 音田雅則〈孔雀〉LRCLIB 38211215，長度差 0s，專輯相符，文字一致
- Aimer〈太陽が昇らない世界〉LRCLIB 30532621，長度差 4s，專輯不符，文字一致
- Eve〈風のアンセム feat. suis from ヨルシカ〉LRCLIB 37303234，長度差 0s，專輯不符，文字一致
- Eve〈さよならエンドロール〉LRCLIB 15778521，長度差 0s，專輯相符，文字一致
- Eve〈Glorious Day feat. 初音ミク〉LRCLIB 31591567，長度差 0s，專輯不符，文字一致
- Official髭男dism〈Sanitizer〉LRCLIB 26727538，長度差 0s，專輯相符，文字不一致
- ヨルシカ〈八月、某、月明かり〉LRCLIB 6515953，長度差 0s，專輯不符，文字一致
- tuki.〈バブル〉LRCLIB 39674914，長度差 0s，專輯不符，文字一致
- tuki.〈騙シ愛〉LRCLIB 39574825，長度差 0s，專輯不符，文字一致
- 藤井風〈青春病〉LRCLIB 15218039，長度差 0s，專輯相符，文字一致
- King Gnu〈SO BAD〉LRCLIB 24035952，長度差 0s，專輯相符，文字不一致
- YOASOBI〈オリオン〉LRCLIB 38685469，長度差 0s，專輯不符，文字不一致

## 備註

- 探測重用 worker/song.mjs 的 findRecording / recordingRecord / inspectVideo，與網站即時路徑同一套嚴格標準。
- LRCLIB 分類只查 2 種查詢（歌名＋歌手、英文歌名），即時路徑最多查 6 種，數字是下限。
- 結果快取在 data/.cache/，重跑只補未完成的；--refresh 強制重查。
