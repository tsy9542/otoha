# strict-pass-unpaired 25 首診斷

`scripts/diagnose-unpaired.mjs` 重播 `findRecording` 的 YouTube Music 搜尋
（逐項列拒絕原因）與 `recordingRecord` 的 LRCLIB 驗證（逐步列淘汰原因）。
25 首分成三類，沒有一類是「歌詞或音源不存在」。

## A. 音源找到了，歌詞驗證被拒（9 首）

### A1. 專輯名語言不一致（4 首）

YouTube Music 回傳英文專輯名，LRCLIB 是日文專輯名，
`recordingRecord` 要求正規化後完全相等：

- なとり〈エウレカ〉〈ターミナル〉〈夜の歯車〉：`Theater` vs `劇場`
- なとり〈金木犀〉：`Theater` vs `金木犀 - Single`（長度也差 2 秒）

修法：專輯名改成加分項而非必要條件，或維護專輯別名對照
（Apple 目錄同時有日文專輯名，可當橋樑）。

### A2. 多個 LRCLIB 候選互相衝突，整批拒絕（5 首）

候選都通過逐項過濾、時間軸也合法，但彼此 cue 差異 >350ms，
`recordingRecord` 直接回傳 null：

- BUMP OF CHICKEN〈天体観測〉：2 個 valid，互相衝突
- Official髭男dism〈スターダスト〉：2 個 valid，互相衝突
- ヨルシカ〈都落ち〉：2 個 valid，互相衝突（另有 `幻燈` vs `Magic Lantern` 的專輯語言問題）
- 藤井風〈燃えよ〉：3 個 valid，互相衝突
- 藤井風〈青春病〉：5 個 valid，互相衝突

修法：取多數群集或長度最接近者，衝突只降級為「推定同步」而非全拒。

## B. 音源沒找到：搜尋查詢語言問題（13/16 首）

`findRecording` 只用 `titles[0] + artists[0]`（日文歌名＋日文歌手）查
YouTube Music，正確的官方音源不在前 20 筆結果裡（回傳的是同歌手其他歌
或無關結果）。改用英文歌名查詢後 11 首立刻找到，改用拉丁歌手名再找到
2 首（キタニタツヤ〈F.A.C.E.〉、音田雅則〈back shot〉，前者搜尋結果不穩定）。

網站即時路徑（`songLookup`）其實已經有英文歌名第二次嘗試，
是離線管線原型漏了複製；但 ASCII 歌名（F.A.C.E.、back shot、
DRESSING ROOM）即時路徑也不會做拉丁歌手嘗試，這是網站本身可補的。

找到音源的 13 首裡，10 首直接通過現行嚴格驗證
（LRCLIB 有專輯名為英文／單曲名的對應 record）；
なとり〈セレナーデ〉（`The Abyss` vs `深海`）與音田雅則〈back shot〉
（專輯名相同仍被拒，疑似候選衝突）落在 A 類。

管線已修正為三段查詢（日文→英文歌名→拉丁歌手），重跑結果見
`coverage-report.md`。

## C. 搜尋仍找不到（3 首）

- なとり〈DRESSING ROOM〉、Aimer〈あてもなく〉、Eve〈さよならエンドロール〉

三首的官方音源都存在（Aimer 那首在某次搜尋曾出現並通過全部檢查），
純粹是 YouTube Music 搜尋排序不穩定、正確結果不在前 20 筆。
Eve 那首音源標題是英文 `Sayonara End Roll`，但站內目錄沒有這個英文別名，
補別名後英文查詢應該就能找到。

修法方向：不要只靠搜尋。離線管線可改走歌手頻道的 uploads 播放清單
或專輯頁列舉，一次拿到全部官方音源再比對，避開搜尋排序。

## 修正後重跑（2026-12-16）

管線改三段查詢後全量重跑：new-verified-pair 51 → **65 首**，
strict-pass-unpaired 25 → 17 首（キタニタツヤ 13 首新驗證，
該歌手覆蓋從 4/19 變 17/19）。剩下的 17 首幾乎全是 A 類
（專輯語言不一致＋候選衝突），只有 F.A.C.E.、あてもなく、
さよならエンドロール 三首仍是搜尋找不到音源。
逐句可用率（已配對＋新驗證＋推定同步）約 184/237（78%）。
