# 音葉 OTOHA

J-POP 日文學習網站。透過 YouTube 官方影片或音源、逐句歌詞及語言工具，練習閱讀、聽力與跟唱。

## 功能

- 搜尋歌曲、歌手、專輯及 YouTube 連結
- 播放官方影片及音源，核對同步歌詞時間軸
- JLPT 詞彙標記、詞形分析、羅馬拼音、中文翻譯
- 個人收藏、學習筆記、YouTube 公開歌單匯入及同步
- 歌手專頁、日本方言地圖

## 本機執行

需要 Node.js 22.13 以上，建議使用 Node.js 24 LTS。這個版本不需安裝其他 npm 套件。

```bash
npm start
```

瀏覽 http://localhost:5173。開發時可執行 `npm run dev`，修改伺服器程式後會自動重啟。

## 程式架構

- `public/`：HTML、CSS、JavaScript 前端、歌曲索引與語言學習工具
- `worker/`：歌曲、歌詞及 YouTube 公開歌單資料查詢
- `server.mjs`：獨立 Node.js HTTP 入口，沿用原本網站的 API 路由

線上播放、查歌及歌詞依賴外部資料服務的可用性與權限。同步時間軸以檔案中記錄的版本及即時來源核對為準。Chrome 裝置翻譯可用時會優先在本機執行，其餘情況使用線上備援。字典與簡繁轉換表已附於專案。

## 資料及授權

學習紀錄、收藏與匯入歌單儲存在瀏覽器本機。此公開版本已移除個人歌單快取及 Sites 專用識別資訊，並以官方影片縮圖連結替代本機歌手圖片。

原創程式採 MIT 授權。第三方套件、語言字典、地圖與媒體仍適用各自的授權或權利聲明；詳見相應目錄的 LICENSE 與 NOTICE。歌曲、歌詞和 YouTube 影片的著作權歸原權利人。

## Cloudflare Workers 部署

在 Cloudflare Dashboard 的 Workers & Pages 選擇建立 Worker，連接此 GitHub 儲存庫，選擇 `main` 分支。設定如下：

- 專案根目錄：儲存庫根目錄
- Build command：`npm test`
- Deploy command：`npm run deploy`

`wrangler.toml` 會上傳靜態資源至 Static Assets 並將 API 路由交給 Worker。也可以在已登入 Cloudflare 的本機環境執行：

```bash
npm ci
npm test
npm run check:deploy
npm run deploy
```

請選擇 Workers Free 方案，確認帳戶的使用量警示與限制。Cloudflare 的每日請求、CPU 與外部子請求上限可能變動，參考 [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)。

## 安全基線與隱私

- API：限制 HTTP 方法、查詢參數數量與長度、歌單 JSON 格式及請求大小。每個用戶端每分鐘 60 次 API 請求，其中歌單每分鐘 15 次。每個 Cloudflare 地點的外部查詢另有 180 次／分鐘限制；這些平台計數是近似的，並非全球總量限制。
- 外部來源：伺服器僅能向列出的官方資料服務發送 HTTPS 請求，不追蹤重新導向，限制回應大小與逾時，不轉交瀏覽者的登入資訊。
- 快取：只短期快取公開曲庫及影片搜尋結果，最多兩分鐘。歌詞、使用者歌單及筆記不進入共用快取。快取與限流用來降低服務壓力。
- 瀏覽器：主頁使用內容安全政策（CSP）、防嵌入、MIME 嗅探防護及權限政策。巡演小工具在獨立、受 sandbox 限制的 iframe 中執行。Apple 曲庫採 JSON API。
- 資料：筆記、收藏保存在瀏覽器 localStorage。使用者進行外部曲庫查詢、影片播放及歌詞查詢時，相關資訊可能傳送至相應服務；線上備援翻譯會把歌詞文字送至 MyMemory。裝置翻譯可用時優先本機處理。網站沒有付費 LLM API 或 API 金鑰。
- 檢查：`npm test` 執行安全基線回歸測試；`npm audit` 檢查 npm 已知漏洞；`npm run check:deploy` 進行 Cloudflare 部署預檢。依賴漏洞資料庫不能取代對第三方瀏覽器資源及網站的持續審查。

部署後需進行實機功能驗證（歌曲搜尋、MV、同步歌詞、歌單、裝置翻譯、即時演出）並觀察 Workers 錯誤率與 CPU 時間。第三方資料可用性、權利及速率限制仍需持續確認。
