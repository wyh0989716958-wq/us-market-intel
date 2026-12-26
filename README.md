# 美股情報局

看資金現在流到哪些族群、有哪些美股標的可以考慮，再加上新聞時事。React + Vite + Tailwind v4，純靜態網頁，部署在 GitHub Pages。**真實資料，不需要金鑰。**

- **今天**：大盤能不能買（SPY 有沒有站上 200 日均線）、下一個重要數據、可以考慮的標的、資金現在在哪裡。大盤沒站上時，名單只供觀察。
- **即時行情列**：固定在每一頁最上方，有四個指數、比特幣、以太幣、Solana、黃金和美元兌台幣。由 TradingView 的免費小工具提供。
- **資金流向**：11 大類過去 8 週的資金變化，以及 121 個族群目前是剛開始流入、流入、開始流出還是流出。點開族群，會列出標的、還在路上的股票、好公司和新聞。資金流是估算值，只當參考。
- **可交易標的**：從約 2,100 檔美股中，列出站上歷史新高、或離新高 5% 以內的股票。點進去看策略的四項條件、財報日、財務檢查和相關新聞。名單可以下載，再匯入 TradingView。切到 ETF 可以看 24 檔 ETF 目前誰比較強。
- **買賣規則**：買進四項條件和目前狀態、賣出規則、停損計算、過去測試結果。
- **行事曆**：CPI、非農、聯準會、GDP 等重要數據，加上可交易標的的財報和休市日，時間已換成台灣時間。
- **新聞時事**：中文新聞為主，可以只看標的或自選股的新聞。英文個股新聞只留事件，不收選股文。
- **自選股**：每檔離條件還差多少，清單只存在你的瀏覽器。
- **大盤與板塊**：SPY 和 200 日均線、相對輪動圖、漲跌幅排行、熱力圖。

買賣點由 TradingView 腳本決定，網站不做。`src/quant/strategy.js` 的條件和停損幅度必須和腳本相同。

每年年底要照官方公告補上兩個檔案，目前都到 2027 年底：休市日 `src/config/calendar.js`（紐約證交所）、經濟數據日期 `src/config/events.js`（勞工統計局、經濟分析局、普查局、聯準會）。

中文公司名在 `scripts/names-zh.json`，有新公司時執行 `node scripts/build-names.mjs` 重新產生。logo 抓錯或變形的代號，加進 `src/components/Logo.jsx` 的 `missing`。

## 指令

```bash
npm install
npm run fetch-data  # 抓真實資料到 public/data/，約 1 分鐘
npm run dev         # 開發 http://localhost:5173
npm run check       # 策略、量化、新聞分類、行事曆的自動檢查
npm run build       # 打包到 dist/
npm run preview     # 預覽打包結果
```

沒有執行 `fetch-data` 時，行情會顯示模擬數據並標示，標的名單則是空白。

## 自動更新

推到 `main` 分支就會部署。`.github/workflows/deploy.yml` 另外會定時執行：

- 美股開盤期間每 5 分鐘一次：更新股價、標的和中文新聞，約問 Yahoo 230 次。
- 其中每小時一次、收盤後再一次是完整更新：均線、歷史最高、資金流向、財報和英文新聞也重算，約問 3,300 次。兩種由 `scripts/quick.mjs` 自動判斷。
- 其他時間約每 4 小時一次：只更新新聞。

GitHub 的排程常會晚幾小時，甚至不執行，所以改用「等待計時」（`timer.yml`）：每一輪等 4 分鐘，再觸發一次更新，同時排好下一輪。等待時不佔用 GitHub 的電腦，也不需要任何金鑰。休市時改成最久 4 小時才檢查一次。它要是斷掉，`timer-check.yml` 會接回去。

- 規則在 `scripts/timer.mjs`，測試是 `node scripts/check-timer.mjs`。
- 第一次設定：在 repo 的 Settings → Environments 建立 `timer-4`、`timer-30`、`timer-240`，等待時間分別是 4、30、240 分鐘。
- 停用：在 Actions 頁面停用「Timer」和「Timer check」。

網頁上會顯示真正的更新時間。抓不到新資料時，保留上一次的資料。

## 文件

[PLAN.md](PLAN.md)（架構與決策）、[DESIGN.md](DESIGN.md)（介面規範）、[QA_REPORT.md](QA_REPORT.md)（測試紀錄）、[MORNING_BRIEF.md](MORNING_BRIEF.md)（最新簡報）
