# 音葉 OTOHA ｜ J-POP 日文學習室

從喜歡的歌開始學日文。搜尋歌手、專輯或歌曲，或貼上 YouTube 連結，就能在同一頁播放音樂、逐句跟唱、查詞形與文法，並保存自己的學習筆記。

**[開啟音葉](https://otoha-jpop-studio.tsy9542.workers.dev/)** · [試唱〈リビングデッド〉](https://otoha-jpop-studio.tsy9542.workers.dev/#sing/work-387282) · [系統架構](#系統架構) · [逐句同步](#逐句同步) · [背景修復](#背景修復) · [本機開發](#本機開發)

## 核心功能

| 使用情境 | 可以做什麼 |
| --- | --- |
| 找歌 | 搜尋日文原名、英文別名或專輯，從歌曲連到歌手專頁和官方資源 |
| 練唱 | 觀看 MV 或聆聽官方音源，點選歌詞跳轉、單句循環、自動捲動 |
| 精讀 | 切換羅馬拼音與繁中翻譯，依 JLPT 等級辨識詞彙，查看原形、活用及文法 |
| 複習 | 收藏歌曲、寫下句意、匯入並更新公開 YouTube 歌單 |
| 音樂遊戲 | 用 5 秒片段挑戰猜歌匿名榜，兩兩比較排出自己的愛曲榜 |
| 認識日本 | 從地圖探索地方方言、文化背景與用法 |

## 系統架構

音葉採用原生 JavaScript 單頁應用程式（Single-page application，SPA）。瀏覽器管理學習進度和播放器，Cloudflare Workers 負責跨來源查詢、版本比對與背景維護。兩者透過同源的 HTTP API 交換資料。

```mermaid
flowchart TB
    UI["瀏覽器 · 搜尋與跟唱介面"]
    UI --- Local["本機詞典與學習紀錄"]
    UI -->|"播放"| Player["YouTube 嵌入播放器"]
    UI -->|"載入"| Assets["Cloudflare 靜態資源"]
    UI -->|"查詢"| API["Worker · HTTP API"]
    Cron["Cron Trigger"] --> Job["Worker · 來源檢查"]
    API -->|"匿名猜歌"| Games[("Durable Objects · 分榜與比賽進度")]
    API --> Catalog["Apple 曲庫與歌ネット"]
    API --> Music["YouTube 與 LRCLIB"]
    Job --> Music
    API -->|"讀取更新"| KV[("Workers KV")]
    Job -->|"保存配對"| KV
```

圖中列出主要路徑。播放器直接向 YouTube 取得影音，網站不轉送影音串流。瀏覽器也會直接查詢 LRCLIB，並在需要時改用站內 API 取得指定歌詞。

| 模組 | 程式入口 | 責任 |
| --- | --- | --- |
| 介面與路由 | [app.js](public/app.js) · [services.js](public/services.js) | 解析網址、合併曲庫、查詢別名、管理瀏覽器儲存空間 |
| 播放與對齊 | [sing.js](public/sing.js) · [auto-sync.js](public/auto-sync.js) · [timing.js](public/timing.js) | 確認播放版本、解析時間標記、追蹤播放位置 |
| 日文學習 | [morphology.js](public/morphology.js) · [romaji.js](public/romaji.js) · [auto-translation.js](public/auto-translation.js) | 分析詞形、產生讀音、選擇翻譯來源 |
| 後端入口 | [index.mjs](worker/index.mjs) · [api.mjs](worker/api.mjs) | 區分 HTTP 與排程事件，執行參數驗證、限流及快取 |
| 來源比對 | [song.mjs](worker/song.mjs) · [music-sources.mjs](worker/music-sources.mjs) | 查找發行音軌、影片、日文字幕、同步歌詞與原站連結 |
| 曲庫維護 | [build-repair-plan.mjs](scripts/build-repair-plan.mjs) · [repair.mjs](worker/repair.mjs) | 建立待檢清單、檢查來源、安排重試及發布新配對 |

## 從搜尋到播放

開啟曲庫時，瀏覽器並行載入隨版本發布的曲目清單與背景修復結果。搜尋時先顯示站內命中項目，再以日本區 iTunes Search API 補齊歌曲、歌手和專輯資料。下圖以文字搜尋為例。

```mermaid
sequenceDiagram
    participant U as 使用者
    participant B as 瀏覽器
    participant W as Worker
    participant S as 外部資料源
    par 載入內建曲庫
        B->>W: GET /search-backup.json
        W-->>B: 曲目、專輯與別名
    and 取得修復結果
        B->>W: GET /api/repairs
        W-->>B: 有效的音源與歌詞配對
    end
    B->>B: 去重並依曲目 ID 更新
    U->>B: 輸入歌手、曲名或專輯
    B-->>U: 先顯示本機搜尋結果
    B->>W: GET /api/apple
    W->>S: 搜尋或查詢日本區目錄
    S-->>W: 歌曲、歌手或專輯資料
    W-->>B: 候選曲目
    B-->>U: 去重並補充結果
    U->>B: 選擇歌曲
    B->>B: 檢查已有配對
    opt 需要確認版本或補齊資料
        B->>W: 查詢歌曲或來源 API
        W->>S: 比對版本與歌詞
        S-->>W: 影音資訊、字幕或歌詞候選
        W-->>B: 回傳可用資料
    end
    B-->>U: 顯示跟唱或閱讀介面
```

- **貼上 YouTube 網址**時，先以影片 ID 查找既有 MV 和官方音源。未命中才查詢影片資訊。
- **外部曲庫逾時**時，前端保留已找到的本機結果。後端只在符合條件的歌曲請求使用內建快照，避免將歌曲誤當成專輯或歌手。
- **快速切換搜尋或歌曲**時，前端檢查請求序號與目前頁面，避免較晚回來的舊結果覆蓋新畫面。

## 逐句同步

### 同一首歌為什麼需要多個識別碼？

MV 可能多了劇情前奏，現場版也可能改了速度。即使曲名相同，套用另一個版本的時間軸仍會讓整段副歌錯位。因此音葉保留穩定的站內曲目 ID，另外記錄每個可播放版本及其對應歌詞。

以なとり的〈リビングデッド〉為例，以下是[內建配對](public/recording-pairs.js)與[後端索引](worker/recording-index.json)中的一組實例。

| 資料 | 範例值 | 用途 |
| --- | --- | --- |
| 站內曲目 ID | [`work-387282`](https://otoha-jpop-studio.tsy9542.workers.dev/#sing/work-387282) | 歌曲頁、收藏與筆記使用的識別碼 |
| 曲名別名 | `リビングデッド`、`LIVING DEAD` | 以不同語言搜尋同一作品 |
| YouTube 影片 ID | [`Yir-3mlhchU`](https://www.youtube.com/watch?v=Yir-3mlhchU) | 指定這次使用的官方音源，索引片長為 150 秒 |
| LRCLIB 紀錄 ID | [`34257694`](https://lrclib.net/tracks/34257694) | 取得與此音源配對的日文歌詞及時間標記 |

### 跟唱模式如何啟用？

```mermaid
flowchart TD
    A["開啟歌曲"] --> B["準備影音與參考歌詞"]
    B --> C{"播放器就緒？"}
    C -->|否| D{"還有其他可試的版本？"}
    D -->|有| E["換版本並重新核對"]
    E --> C
    C -->|是| F["比對快取、LRC 或日文字幕"]
    F --> G{"文字與時間軸通過驗證？"}
    G -->|是| H["逐句跟唱、跳轉與循環"]
    G -->|否| D
    D -->|沒有| I{"有可讀歌詞？"}
    I -->|有| J["歌詞對照與精讀"]
    I -->|沒有| K["顯示原站搜尋或匯入入口"]
```

**影片沒有字幕也可能跟唱。** 只要有符合該錄音的同步歌詞檔（LRC），就能使用逐句時間。字幕路徑則使用原影片的日文字幕，英文字幕無法直接提供日文逐句對應。播放已開始時，介面可提供切換音源的選項，避免中斷聆聽。

| 檢查階段 | 判斷方式 |
| --- | --- |
| 辨識發行版本 | 以曲名、歌手別名、版本標示與片長篩選，排除不相符的現場版、翻唱與混音版。 |
| 比對候選歌詞 | 後端搜尋錄音室版本時，要求歌詞紀錄與音軌片長相差不超過 1.5 秒。至少要有三句，正規化後的全文須一致，每句起點須遞增且在片長內。 |
| 處理多筆時間軸 | 歌詞分行與文字相同、每句起點相差不超過 0.35 秒的候選可歸為同一組。優先採用支持筆數較多的一組，再看專輯吻合數。仍然平手就不自動選取。 |
| 實際播放 | 播放器就緒、對應版本驗證通過、時間軸有效，三項條件都成立才啟用逐句操作。 |

播放期間，[播放器](public/sing.js)約每 180 毫秒讀取一次播放位置。[時間定位函式](public/timing.js)以二分搜尋（Binary search）找出目前時間之前最近的歌詞起點。點擊某句則反向查表，讓播放器跳到該句的秒數。同步跟著播放器的時間走，暫停或拖曳後仍能重新定位。

上述檢查可排除多種錯配，但無法證明每句標記都與人聲起點完全一致。實際播放也受地區、嵌入權限和裝置影響。

## 背景修復

Cloudflare 的定期觸發器（Cron Trigger）每三分鐘呼叫一次 `scheduled()`，即使沒有人開啟網站也會執行。每次處理一首歌，每天最多 480 次。遇到重試或冷卻，完整輪巡所需的時間會延長。

```mermaid
flowchart TD
    A["排程觸發"] --> B{"重複事件或冷卻中？"}
    B -->|是| C["略過本次"]
    B -->|否| D["依游標或重試佇列選一首"]
    D --> E{"檢查來源"}
    E -->|已有有效配對| F["保留目前配對"]
    E -->|缺少或失效| G["查找發行音軌與歌詞"]
    G --> H{"找到可信替代版本？"}
    H -->|是| I["保存音源與歌詞編號"]
    H -->|否| F
    E -->|暫時錯誤| J["安排重試或冷卻"]
    G -->|暫時錯誤| J
    F --> K["將進度與結果寫入 KV"]
    I --> K
    J --> K
```

- **避免誤換版本**。排程檢查 YouTube 嵌入資訊（oEmbed）和 LRCLIB 紀錄。需要替代來源時，從 YouTube Music 臺灣區找發行音軌，核對頻道、歌手、曲名、片長和時間軸。模糊候選或暫時失敗不會覆寫有效配對。
- **控制重試成本**。每四次執行最多一次處理到期重試，佇列最多 96 筆。暫時錯誤依序等候 15、75、360 分鐘再取得重試資格，最多三次。排程遇到 HTTP 429 時整體冷卻 30 分鐘。
- **避免舊更新套到新曲目**。建置清單時，程式為每筆任務計算版本摘要 `base`。讀取更新時只回傳摘要仍然相符的配對。下次載入曲庫，瀏覽器依曲目 ID 套用更新，保留原本的 MV 和書籤。

### 如何判讀排程狀態

[查看正式站狀態](https://otoha-jpop-studio.tsy9542.workers.dev/api/repairs) · [排程程式](worker/repair.mjs) · [排程設定](wrangler.toml)

| 欄位 | 判讀方式 |
| --- | --- |
| `enabled`、`lastRun` | 是否有 KV 綁定、最近一次完成檢查的時間（Unix 毫秒）。確認排程運作時，觀察時間是否前進。 |
| `total`、`cursor`、`cycles` | 計畫曲數、目前輪巡位置、已完成輪數。 |
| `attempts`、`counts` | 累計檢查及各結果的次數，包含重試。同一曲目可能出現多次，不能直接換算全站配對率。 |
| `queued`、`cooldownUntil` | 等待重試筆數與冷卻期限。若時間長期沒有前進，先比對期限，再檢查 Cloudflare 觸發器、KV 綁定及執行紀錄。 |
| `updates` | 可套用的動態配對。原有來源都健康時，這個陣列可以是空的。 |

## 音樂遊戲

[猜歌挑戰](https://otoha-jpop-studio.tsy9542.workers.dev/#games)支援キタニタツヤ、米津玄師、なとり。選擇一位歌手，第一次加入至少五首自己有權使用的音檔。依檔名與歌曲別名自動配對，也可以手動調整。每題自動播放五秒，播完才出現四個選項。播放中切換分頁會中斷片段，回來可從該題開頭繼續。

- 瀏覽器透過 Web Audio API 解碼，在不同位置篩選持續有聲的區段，調整音量並淡入淡出。只把五秒單聲道取樣存入本機資料庫（IndexedDB），不傳送檔案或檔名。可依歌手清除。若瀏覽器無法儲存，片段只在目前分頁有效。
- 一般練習只在裝置上計分。挑戰匿名榜會送出當局五首曲目代碼、隨機識別碼及作答。後端檢查歌手和曲目、隨機排序，等待播放時間後才接受揭題。每題限作答一次，伺服器計時。匿名榜適合休閒遊玩，無法驗證玩家的本機音檔內容，網路延遲也會影響秒數。
- 每題 15 秒，另留 1.5 秒網路緩衝，錯誤或逾時以 16.5 秒計。五題總榜先比答對題數，再比總耗時。單曲最快榜只計算答對的單題。各歌手獨立排行，顯示前十名的代號、成績與最快曲目。舊版看圖與影片成績不混入新榜。
- 維護者若有可公開剪輯、散布且可用於猜歌的授權音檔，可在專案外以 `<曲目代碼>.wav` 等格式備妥來源，安裝 FFmpeg 後執行 `node scripts/build-quiz-clips.mjs --licensed-dir /path/to/audio`。確認 `public/quiz-clips.json` 及 `public/quiz-clips/` 中的成品後再部署。同一歌手有五段可用片段時，訪客可直接開局。專案預設不附商業錄音。
- [愛曲對決](https://otoha-jpop-studio.tsy9542.workers.dev/#games/duel/natori)採合併排序（Merge Sort）。每次選擇決定兩個有序歌單中哪一首優先，直到全部歌曲排好。選 2 至 32 首，可以撤銷、接續或複製結果。偏好、對決進度與榜單留在同一台裝置。

本機執行 `npm start` 可用練習與對決功能。要開啟本機匿名榜，使用 `npx wrangler dev --local`。更新曲庫後，於專案根目錄執行 `node scripts/build-game-pool.mjs`，核對並提交 `worker/game-pool.json`。題庫只包含歌曲識別碼。

## 個人歌單與學習資料

**個人歌單的更新由瀏覽器觸發。** 開啟已匯入的歌單時，若距離上次檢查超過 10 分鐘，頁面會嘗試同步。也可以手動按「立即同步」。全站曲庫排程不會巡查個人歌單。

1. [歌單介面](public/playlists.js)取出公開歌單 ID，向 [Worker](worker/playlist.mjs) 逐頁請求影片，沿用回傳的分頁游標（Cursor）。
2. 單頁失敗會重試一次。若已取得部分曲目就先保留，若完全讀不到則嘗試由嵌入播放器取得影片 ID。
3. 同步不完整時，依影片 ID 合併新結果與尚未讀到的舊項目。個別影片辨識失敗時保留既有資料或標記為待確認。

### 資料儲存與隱私

| 位置 | 儲存內容與用途 |
| --- | --- |
| GitHub 與靜態資源 | 內建曲庫、別名、詞典及來源對照，隨程式版本發布。 |
| 瀏覽器本機儲存（localStorage） | 收藏、筆記、歌單、翻譯快取與部分已驗證的逐句文字和時間。逐句快取最多 24 個版本，有效期七天。清除網站資料會移除本機學習紀錄。 |
| Worker 共用快取 | 公開曲庫及影片搜尋結果最多保留兩分鐘。歌詞內容、歌單和筆記不進入這層快取。 |
| Durable Objects | `GAME_BOARDS` 依歌手與模式保存匿名榜及短期挑戰進度。 |
| Workers KV | `REPAIR_STATE` 保存輪巡進度、重試佇列、計數、音源和歌詞識別資料。這裡不保存歌詞全文或個人學習資料。 |

羅馬拼音由瀏覽器在本機分析。翻譯先使用已知譯文和快取，再嘗試相容瀏覽器的裝置翻譯（On-device translation）。若使用 MyMemory 線上備援，待翻譯文字會送往該服務，並受其額度限制。專案不需要付費大型語言模型（LLM）金鑰。

## API 對照表

所有站內端點由 [worker/api.mjs](worker/api.mjs) 分派。下表列出主要輸入，完整欄位與限制可由各列連結查看。

| 方法與路徑 | 主要輸入 | 回傳資料 |
| --- | --- | --- |
| `GET /api/games/board` | 歌手與玩法 | 五題總榜、單曲最快榜 |
| `POST /api/games/play` | 開局、顯示選項、提交選項 | [伺服器核算結果](worker/game.mjs) |
| [`GET /api/apple`](worker/apple.mjs) | `operation=search` 搭配 `term`，或 `operation=lookup` 搭配 `id` | 日本區歌曲、專輯、歌手或音樂影片資料 |
| [`GET /api/music-sources`](worker/music-sources.mjs) | `mode=video` 或 `lyrics`，附上 `title`、`artist` | 候選影片，或 LRCLIB 紀錄與歌ネット原站連結 |
| [`GET /api/song`](worker/song.mjs) | `mode=video` 搭配影片 `id`，或 `mode=recording` 搭配 `title`、`artist` | 播放版本、相符歌詞與可用字幕時間 |
| [`GET /api/lyric-record`](worker/song.mjs) | LRCLIB 數字 `id` | 指定的歌詞紀錄，供直接查詢失敗時備援 |
| [`POST /api/playlist`](worker/playlist.mjs) | JSON 內含歌單 `id` 和續頁資訊 | 當頁影片、略過數量與下一頁游標 |
| [`GET /api/repairs`](worker/repair.mjs) | 不接受查詢參數 | 排程狀態與有效更新。此端點僅供讀取，無法觸發修復。 |

[API 入口](worker/api.mjs) 檢查方法、來源、參數與請求大小，分別限制用戶端、歌單和上游查詢頻率。[外部請求模組](worker/upstream.mjs) 限制 HTTPS 目的主機、拒絕重新導向，並限制等待時間與回應大小。[安全標頭](worker/security.mjs) 包含內容安全政策（Content Security Policy，CSP）與嵌入限制。限流計數是平台近似值，無法作為全球用量上限。

## 本機開發

需要 Node.js 22.13 以上。從儲存庫根目錄執行下列指令，然後開啟 [本機網站](http://localhost:5173)。

```bash
npm ci
npm run dev
```

[本機伺服器](server.mjs) 與正式站共用 HTTP 路由。一般 Node.js 開發模式不會執行 Cloudflare 排程。若要測試本機 KV 與排程事件，改用 Wrangler。

```bash
npx wrangler dev --test-scheduled
```

在另一個終端機以 Wrangler 顯示的連接埠執行。下例使用預設的 8787。

```bash
curl "http://localhost:8787/cdn-cgi/handler/scheduled"
curl "http://localhost:8787/api/repairs"
```

### 維護曲庫與測試

修改內建曲目、別名或音源配對後，重新產生[排程清單](worker/repair-plan.json)，並將清單與曲庫變更一起提交。

```bash
node scripts/build-repair-plan.mjs
npm test
npm audit
npm run check:deploy
```

[曲庫測試](tests/catalog.test.mjs) 核對前端與排程清單使用的曲目、音源及時間軸，也涵蓋離線搜尋與跳轉重試。[修復測試](tests/repair.test.mjs) 驗證錯配拒絕、失效音源替換和重試上限。相依套件掃描與部署預檢另由 `npm audit` 和 Wrangler 執行。

## Cloudflare Workers 部署

1. 在 Workers & Pages 連接 GitHub 儲存庫，選擇 `main` 分支，以儲存庫根目錄為專案根目錄。
2. 將建置指令設為 `npm test`，部署指令設為 `npm run deploy`。若已在本機登入 Cloudflare，也可以在通過上述檢查後手動執行 `npm run deploy`。
3. 確認 [wrangler.toml](wrangler.toml) 的靜態資源、限流器、排程與 `REPAIR_STATE` 綁定。首次部署需具備建立 KV 命名空間和 SQLite Durable Object 類別的權限。不同環境應分開使用命名空間。
4. 開啟網站測試搜尋與跟唱，並檢查排程狀態的 `lastRun` 和 `attempts` 是否持續更新。部署前請確認帳戶方案、用量警示與 [Workers 資源限制](https://developers.cloudflare.com/workers/platform/limits/)。

## 授權與第三方服務

原創程式採 MIT 授權。第三方套件、語言字典、地圖與媒體適用各自的授權或權利聲明，詳見對應 LICENSE 與 NOTICE。歌曲、歌詞、影片及藝術作品的著作權歸各自權利人。本專案與相關歌手或服務平台無官方隸屬關係。
