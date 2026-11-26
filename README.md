# 音葉 OTOHA | J-POP Japanese Learning Studio

透過喜愛的日本流行音樂練習日文閱讀、聽力與跟唱的學習平台。將官方影音、同步歌詞、詞彙與文法整合於同一個介面，減少在不同資料來源之間切換的成本。

[線上網站](https://otoha-jpop-studio.tsy9542.workers.dev/)

## 核心功能

| 功能 | 說明 |
| --- | --- |
| 音樂探索 | 以歌曲、歌手、專輯或 YouTube 連結查找音樂，探索歌手及官方資源 |
| 跟唱學習 | 播放官方 MV 或音源，在有可信時間軸時逐句同步並跳轉播放 |
| 語言學習 | JLPT 詞彙標記、詞形分析、文法補充、羅馬拼音及可切換的繁體中文翻譯 |
| 個人學習 | 收藏、筆記、公開 YouTube 歌單匯入及同步 |
| 日本文化 | 地圖式方言探索、區域文化及歌手介紹 |

## 技術架構

```mermaid
flowchart TD
    A["Browser · HTML / CSS / JavaScript"] --> B["Cloudflare Worker · API"]
    A --> C["Local storage / linguistic tools"]
    A --> D["YouTube embedded player"]
    B --> E["External music & lyrics services"]
```

- `public/`：靜態前端、歌曲索引、播放與學習介面及本機語言工具。
- `worker/`：外部音樂、歌詞與公開歌單查詢，包含參數驗證、逾時及限流。
- `server.mjs`：本機 Node.js HTTP 入口，共用 API 路由。
- `wrangler.toml`：Cloudflare Workers 及 Static Assets 部署設定。
- `tests/`：自動化安全基線回歸測試。

### 資料處理與可靠性

- 依歌名、歌手與版本資訊查找官方 YouTube 影音及可用歌詞；優先使用匹配版本的同步資料（包括 LRCLIB）。
- 有可靠的時間軸時才啟用逐句同步。來源缺漏、地區或嵌入限制仍可能造成部分歌曲不可用。
- 羅馬拼音採本機日文形態分析；繁體中文翻譯優先使用相容瀏覽器的裝置翻譯，必要時使用線上備援。
- 歌單分頁讀取，個別項目失敗時保留已取得的結果；同步不完整時保留先前曲目。

## 本機開發

需要 Node.js 22.13 以上，建議 Node.js 24 LTS。

```bash
npm ci
npm run dev
```

瀏覽 [http://localhost:5173](http://localhost:5173)。亦可使用 `npm start` 啟動。

```bash
npm test
npm audit
npm run check:deploy
```

以上分別執行回歸測試、npm 相依套件已知漏洞檢查及部署預檢。

## Cloudflare Workers 部署

將 GitHub 儲存庫連接至 Workers & Pages，選擇 `main`，專案根目錄為儲存庫根目錄，設定 Build command 為 `npm test`、Deploy command 為 `npm run deploy`。亦可在已登入 Cloudflare 的本機執行：

```bash
npm ci
npm test
npm run check:deploy
npm run deploy
```

使用 Static Assets 提供前端資源，API 由 Worker 處理。部署前請確認帳戶方案、用量警示與 [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)。

## 安全與隱私

- API 驗證 HTTP 方法、參數及請求大小，對用戶端、歌單及外部查詢施行限流。
- 外部請求限制允許的 HTTPS 來源，不追蹤重新導向，且具備逾時及回應大小限制。
- 公開曲庫及影片搜尋結果最多快取兩分鐘；歌詞、使用者歌單及筆記不進入共用快取。
- 主頁採內容安全政策（CSP）、防嵌入、MIME 嗅探防護與權限政策；巡演小工具使用受 sandbox 限制的 iframe。
- 收藏、筆記及學習歌單保存於瀏覽器本機；查詢、播放及備援翻譯所需資料可能傳送至相應服務（包括 MyMemory）。專案不需要付費 LLM API 或 API 金鑰。
- 限流計數屬平台近似值，並非全球總量上限。自動測試與套件掃描不代表完整安全稽核。

## 授權與第三方服務

原創程式採 MIT 授權。第三方套件、語言字典、地圖與媒體適用各自的授權或權利聲明，詳見對應 LICENSE 與 NOTICE。歌曲、歌詞、影片及藝術作品的著作權歸各自權利人。本專案與相關歌手或服務平台無官方隸屬關係。

第三方影音、歌詞及翻譯服務的可用性、播放權限、使用條款與速率限制仍需持續確認。
