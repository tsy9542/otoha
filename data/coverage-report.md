# OTOHA 離線索引覆蓋率報告（原型）

產生時間：2026-12-16T15:24:06.434Z

- 目錄歌曲：237 首
- 已有逐句配對：100 首（42%）
- 本次批次探測未配對歌曲：137 首

## 探測結果分類

| 分類 | 首數 | 意義 |
| --- | ---: | --- |
| already-timed | 100 | 原本就有逐句配對 |
| new-verified-pair | 65 | 離線找到官方音源＋通過現行嚴格驗證的歌詞，可直接寫入配對表 |
| strict-pass-unpaired | 17 | 歌詞本身符合嚴格條件，但音源配對在上游失敗，值得人工看 |
| probable-sync-audio | 16 | 已找到官方音源，且同步歌詞長度差 ≤3 秒，評分制下可標「推定同步」 |
| audio-no-lyrics | 16 | 找到官方音源但 LRCLIB 無可用歌詞 |
| synced-lyrics-only | 6 | 有同步歌詞但與影片長度對不上或無參考長度 |
| nothing-found | 5 | 音源、歌詞、字幕都沒找到 |
| reading-lyrics-only | 5 | 只有閱讀歌詞（無時間軸） |
| probable-sync-offset | 4 | 有同步歌詞、長度差 3–8 秒，可能需 offset 微調 |
| probable-sync-no-audio | 3 | 同步歌詞長度與 Apple 錄音相符（≤3 秒），但還沒找到官方音源影片 |

若把 new-verified-pair、probable-sync（含 no-audio 需再補音源或 MV offset 檢查）、caption-sync-possible 都上線，逐句可用率約 184/237（78%）。

## 各歌手覆蓋

| 歌手 | 目錄歌曲 | 已配對 | 新驗證 | 推定同步 | 字幕可對齊 | 僅閱讀 | 找不到 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| YOASOBI | 9 | 7 | 1 | 1 | 0 | 0 | 0 |
| 米津玄師 | 12 | 6 | 5 | 1 | 0 | 0 | 0 |
| 藤井風 | 27 | 12 | 3 | 2 | 0 | 0 | 7 |
| キタニタツヤ | 19 | 4 | 13 | 0 | 0 | 1 | 0 |
| なとり | 36 | 20 | 2 | 5 | 0 | 0 | 3 |
| 音田雅則 | 17 | 2 | 4 | 1 | 0 | 3 | 6 |
| tuki. | 14 | 7 | 2 | 1 | 0 | 3 | 1 |
| ヨルシカ | 20 | 9 | 6 | 3 | 0 | 1 | 0 |
| ずっと真夜中でいいのに。 | 8 | 4 | 3 | 0 | 0 | 0 | 1 |
| Eve | 21 | 5 | 9 | 1 | 0 | 1 | 3 |
| Mrs. GREEN APPLE | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| RADWIMPS | 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| Ado | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| BUMP OF CHICKEN | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| スピッツ | 1 | 0 | 0 | 1 | 0 | 0 | 0 |
| Aimer | 12 | 10 | 0 | 0 | 0 | 1 | 0 |
| Official髭男dism | 6 | 2 | 1 | 2 | 0 | 0 | 0 |
| Vaundy | 11 | 6 | 5 | 0 | 0 | 0 | 0 |
| King Gnu | 19 | 5 | 10 | 3 | 0 | 1 | 0 |
| あいみょん | 1 | 1 | 0 | 0 | 0 | 0 | 0 |

## 新找到的已驗證配對（可寫入配對表）

- なとり〈フライデー・ナイト〉MV `4Pls29qqg6Y` → 音源 `_HOvT1l-5xw`，LRCLIB record 33852775
- 音田雅則〈ウエディング〉MV `OqD4TP3UVwk` → 音源 `BEdA5R4pymQ`，LRCLIB record 23276804
- tuki.〈サクラキミワタシ〉MV `rpVvPAFaoqM` → 音源 `UgG0P2sHoU4`，LRCLIB record 38684386
- ヨルシカ〈晴る〉MV `CkvWJNt77mU` → 音源 `PXkHAlskFAM`，LRCLIB record 30932000
- RADWIMPS〈前前前世〉MV `PDSkFeMVNFs` → 音源 `qp0AktOIAag`，LRCLIB record 33053578
- なとり〈食卓〉MV `Ph5xcTn_I1I` → 音源 `rz9AHdaZ9UI`，LRCLIB record 37840131
- キタニタツヤ〈エメラルド〉MV `58TbfRY2R8Y` → 音源 `mg2s-720sZ4`，LRCLIB record 39490946
- キタニタツヤ〈遺書〉MV `Cb-i3Ixhjt8` → 音源 `nFugdpPMxKc`，LRCLIB record 37628758
- キタニタツヤ〈れびてーしょん〉MV `l7hbIgnyhe0` → 音源 `8wCTO8yTZZM`，LRCLIB record 40310699
- キタニタツヤ〈火種〉MV `hA_9r-3jkSg` → 音源 `m5ZAA8gxAU8`，LRCLIB record 40612973
- キタニタツヤ〈かすかなはな〉MV `t1gkIY4XvJ0` → 音源 `9Wl1d_RZ0o4`，LRCLIB record 40624900
- キタニタツヤ〈カルチャー〉MV `nWoDxPNHSlE` → 音源 `ywTX2FhLIK8`，LRCLIB record 40295853
- キタニタツヤ〈まなざしは光〉MV `fvrS1KjmG-g` → 音源 `fJWHx4ymnhI`，LRCLIB record 41518093
- キタニタツヤ〈なくしもの〉MV `AcgVdNFT73k` → 音源 `vi9qAV4sloA`，LRCLIB record 41516955
- キタニタツヤ〈あなたのことをおしえて〉MV `MQhd0ne_uYo` → 音源 `rxgxUHz7n_g`，LRCLIB record 42422317
- キタニタツヤ〈ユーモア〉MV `ZoS3f9fSXM4` → 音源 `eEOjJdlCokM`，LRCLIB record 34761389
- キタニタツヤ〈次回予告〉MV `O3ZYjfMqAsc` → 音源 `ugkaRDSVxzI`，LRCLIB record 42269567
- キタニタツヤ〈大人になっても〉MV `Kk4AGOaGptQ` → 音源 `7aQvhuK4eAw`，LRCLIB record 32149440
- キタニタツヤ〈旅にでも出よっか〉MV `linIKi5fpIU` → 音源 `icXV-DmTJkc`，LRCLIB record 27647950
- 音田雅則〈バーゲンセール〉MV `cKSBtQoLgU4` → 音源 `VxA38FZD71w`，LRCLIB record 38696360
- 音田雅則〈ペアリング〉MV `I-5oFpRt71A` → 音源 `tikPQpPPJlQ`，LRCLIB record 12125132
- 音田雅則〈聖なるクリスマス〉MV `ptIw4bPuZRY` → 音源 `oohiWV6BP5E`，LRCLIB record 35735788
- 米津玄師〈夜鷹〉MV `l2jvIuTp534` → 音源 `dgN0JbJfzFA`，LRCLIB record 39999505
- 米津玄師〈烏〉MV `YjPMupS1Lg4` → 音源 `YBMVdtDeK18`，LRCLIB record 36458367
- 米津玄師〈1991〉MV `1cnndBdzCAk` → 音源 `EcgekHwsBgA`，LRCLIB record 24879963
- 米津玄師〈BOW AND ARROW〉MV `M-Eyhjkepy0` → 音源 `tpnu2s-Agjg`，LRCLIB record 16888889
- 米津玄師〈Plazma〉MV `fp3F6TqBsAU` → 音源 `02Ap3uMNiw8`，LRCLIB record 16717326
- Eve〈あびすいんざわーるど〉MV `8T_1lis5pFo` → 音源 `LAGDDUyrvYY`，LRCLIB record 36912058
- Eve〈Underdog〉MV `UfTpKaKXbG4` → 音源 `vV4zUFFnhms`，LRCLIB record 25115122
- Eve〈アイオライト〉MV `l96CCKCktOU` → 音源 `y4GgYi-bBq8`，LRCLIB record 24452776
- Eve〈lazy cat〉MV `I0jHbsidh1g` → 音源 `aqJAikjjJsM`，LRCLIB record 15902643
- Eve〈ティーンエイジブルー〉MV `eYqSJhpNIYY` → 音源 `PjuFk62s1N4`，LRCLIB record 13192517
- Eve〈アヴァン〉MV `m6CFrfKw60w` → 音源 `IMXCx1judaA`，LRCLIB record 2698193
- Eve〈虎狼来〉MV `Gw96jPDtoDQ` → 音源 `T09cJRSCqvw`，LRCLIB record 15612260
- Eve〈ぼくらの〉MV `exOi_zsOHwM` → 音源 `D-bImpgOgZQ`，LRCLIB record 18792859
- Eve〈ファイトソング〉MV `2eOg5DoYuwU` → 音源 `Pm_q0ACjP_k`，LRCLIB record 18817404
- Official髭男dism〈Make Me Wonder〉MV `LU7xD_yx43c` → 音源 `v6y7Z0F1h5g`，LRCLIB record 36595353
- ヨルシカ〈あぶく〉MV `OHAjc-ayhus` → 音源 `n9GWKPu9Fh8`，LRCLIB record 33258880
- ヨルシカ〈茜〉MV `VD_ztcqWBAY` → 音源 `wyz1uyeRvBg`，LRCLIB record 27671389
- ヨルシカ〈櫂〉MV `SIwfXPESJ8k` → 音源 `dwNhKoDnhSA`，LRCLIB record 30533211
- ヨルシカ〈千鳥〉MV `t75qlQPXJGw` → 音源 `YLG1yiWkZM0`，LRCLIB record 30358322
- ヨルシカ〈忘れてください〉MV `J_DE2d1F9wU` → 音源 `OkLfH_Itndk`，LRCLIB record 31060463
- ずっと真夜中でいいのに。〈ultra魂〉MV `lpg5nhWapjU` → 音源 `kkBOoVdwZak`，LRCLIB record 33483381
- ずっと真夜中でいいのに。〈よもすがら〉MV `rsjaFk0Z5es` → 音源 `OBV-HCXoB_s`，LRCLIB record 33993502
- ずっと真夜中でいいのに。〈形〉MV `6eFajRiOrpY` → 音源 `5X3hC6qBuEc`，LRCLIB record 31939297
- tuki.〈零-zero-〉MV `iWeRglrNu6E` → 音源 `lb8ykprY3gE`，LRCLIB record 32596481
- Vaundy〈かげろう〉MV `gY-7i-T76o0` → 音源 `_vEM0ebafeU`，LRCLIB record 38108562
- Vaundy〈イデアが溢れて眠れない〉MV `0u_zA8BJG6A` → 音源 `hurYJCgf-7Y`，LRCLIB record 36625189
- Vaundy〈The SILENCE〉MV `trfICAvffBs` → 音源 `4FBGVoKBj84`，LRCLIB record 33167611
- Vaundy〈ずっとラブソング〉MV `wriTi0J_-1A` → 音源 `TRN2XtOi8IE`，LRCLIB record 37202092
- Vaundy〈偉生人〉MV `aDaWuvpB_Kw` → 音源 `JPZo1PJIArQ`，LRCLIB record 34699275
- 藤井風〈It’s Alright〉MV `HA3WzXw8vM8` → 音源 `UE3xC7W7u9I`，LRCLIB record 33079783
- 藤井風〈Feelin’ Go(o)d〉MV `iyU1t8G0LZw` → 音源 `3IiBXtkdb1c`，LRCLIB record 32220959
- 藤井風〈キリがないから〉MV `9f-tksBZ1Wk` → 音源 `rH1DXeUH_Ng`，LRCLIB record 4046548
- King Gnu〈GO GHOST〉MV `PmkN1iH4Ci4` → 音源 `KcDvGQXYSyI`，LRCLIB record 38283316
- King Gnu〈ねっこ〉MV `jz8O2t2r8Gs` → 音源 `eYGUboWTtDw`，LRCLIB record 14028459
- King Gnu〈硝子窓〉MV `DAzN019hKhc` → 音源 `2BWZN71ahNI`，LRCLIB record 34257455
- King Gnu〈SPECIALZ〉MV `fhzKLBZJC3w` → 音源 `5RaU8K8sLTM`，LRCLIB record 3382115
- King Gnu〈Stardom〉MV `k7rHDHJG1jA` → 音源 `enOueGJxOO8`，LRCLIB record 3382128
- King Gnu〈雨燦々〉MV `C47K1TX9PAA` → 音源 `XOaSFj7Q6HY`，LRCLIB record 15619606
- King Gnu〈泡〉MV `jSf6S6ny6-A` → 音源 `e4Qj8c7epFY`，LRCLIB record 18179093
- King Gnu〈三文小説〉MV `Y8HeOA95UzQ` → 音源 `gLHMcV4oV3I`，LRCLIB record 12935494
- King Gnu〈どろん〉MV `gc0_Acq8dV4` → 音源 `FEo4PRgcpF0`，LRCLIB record 12249801
- King Gnu〈Teenager Forever〉MV `XPUN-w543bc` → 音源 `xw7N86d41VA`，LRCLIB record 66397
- YOASOBI〈咲き誇れ〉MV `qwYhKlY4Tx0` → 音源 `XoxFd8Z3DUg`，LRCLIB record 39245303

## 推定同步候選（評分制下可上線，附 offset）

- tuki.〈地獄恋文〉LRCLIB 29631161，長度差 1s，專輯不符，文字一致
- Mrs. GREEN APPLE〈インフェルノ〉LRCLIB 5395416，長度差 0s，專輯不符，文字一致
- Ado〈うっせぇわ〉LRCLIB 3910169，長度差 0s，專輯不符，文字一致
- BUMP OF CHICKEN〈天体観測〉LRCLIB 2626958，長度差 0s，專輯相符，文字一致
- スピッツ〈ロビンソン〉LRCLIB 8144057，長度差 0s，專輯不符，文字一致
- なとり〈糸電話〉LRCLIB 36236347，長度差 0s，專輯不符，文字一致
- なとり〈エウレカ〉LRCLIB 5903962，長度差 0s，專輯相符，文字一致
- なとり〈金木犀〉LRCLIB 31906221，長度差 0s，專輯相符，文字一致
- なとり〈SPEED〉LRCLIB 35755906，長度差 0s，專輯不符，文字一致
- なとり〈セレナーデ〉LRCLIB 30155172，長度差 0s，專輯相符，文字一致
- なとり〈絶対零度〉LRCLIB 22747174，長度差 0s，專輯不符，文字一致
- なとり〈ターミナル〉LRCLIB 5903999，長度差 0s，專輯相符，文字一致
- なとり〈DRESSING ROOM〉LRCLIB 32335734，長度差 0s，專輯相符，文字一致
- なとり〈pupa〉LRCLIB 39441183，長度差 0s，專輯不符，文字一致
- なとり〈メーベル〉LRCLIB 23388650，長度差 0s，專輯不符，文字一致
- なとり〈夜の歯車〉LRCLIB 5904063，長度差 0s，專輯相符，文字一致
- キタニタツヤ〈F.A.C.E.〉LRCLIB 39989379，長度差 0s，專輯相符，文字一致
- 音田雅則〈孔雀〉LRCLIB 38211215，長度差 2s，專輯相符，文字一致
- 音田雅則〈back shot〉LRCLIB 40861151，長度差 0s，專輯相符，文字一致
- 米津玄師〈IRIS OUT〉LRCLIB 30754808，長度差 0s，專輯不符，文字一致
- Aimer〈あてもなく〉LRCLIB 5871759，長度差 0s，專輯相符，文字一致
- Eve〈風のアンセム feat. suis from ヨルシカ〉LRCLIB 37303234，長度差 0s，專輯不符，文字一致
- Eve〈feel like〉LRCLIB 21911657，長度差 0.82s，專輯相符，文字一致
- Eve〈さよならエンドロール〉LRCLIB 15778521，長度差 0s，專輯相符，文字一致
- Official髭男dism〈スターダスト〉LRCLIB 33774884，長度差 0s，專輯相符，文字一致
- Official髭男dism〈Sanitizer〉LRCLIB 26727538，長度差 0s，專輯相符，文字不一致
- Official髭男dism〈らしさ〉LRCLIB 24444438，長度差 0s，專輯不符，文字一致
- ヨルシカ〈八月、某、月明かり〉LRCLIB 6515953，長度差 0s，專輯不符，文字一致
- ヨルシカ〈第一夜〉LRCLIB 31976797，長度差 0s，專輯不符，文字一致
- ヨルシカ〈斜陽〉LRCLIB 29369100，長度差 0s，專輯不符，文字一致
- ヨルシカ〈都落ち〉LRCLIB 3429596，長度差 0s，專輯相符，文字一致
- 藤井風〈Hachikō〉LRCLIB 33242940，長度差 0s，專輯不符，文字一致
- 藤井風〈damn〉LRCLIB 24709444，長度差 0s，專輯相符，文字一致
- 藤井風〈燃えよ〉LRCLIB 35475082，長度差 0s，專輯相符，文字一致
- 藤井風〈青春病〉LRCLIB 19197137，長度差 0.81s，專輯相符，文字一致
- 藤井風〈もうええわ〉LRCLIB 31933786，長度差 0s，專輯不符，文字一致
- King Gnu〈AIZO〉LRCLIB 30253574，長度差 0s，專輯不符，文字不一致
- King Gnu〈SO BAD〉LRCLIB 24035952，長度差 0s，專輯相符，文字不一致
- King Gnu〈TWILIGHT!!!〉LRCLIB 34245954，長度差 0s，專輯不符，文字一致
- YOASOBI〈オリオン〉LRCLIB 38685469，長度差 0s，專輯不符，文字不一致

## 備註

- 探測重用 worker/song.mjs 的 findRecording / recordingRecord / inspectVideo，與網站即時路徑同一套嚴格標準。
- LRCLIB 分類只查 2 種查詢（歌名＋歌手、英文歌名），即時路徑最多查 6 種，數字是下限。
- 結果快取在 data/.cache/，重跑只補未完成的；--refresh 強制重查。
