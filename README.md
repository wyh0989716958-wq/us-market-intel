# 美股情報局 · US Market Intel

找出符合交易策略的美股標的和族群，再加上新聞時事。React + Vite + Tailwind v4，純靜態網頁，部署在 GitHub Pages。**真實資料，不需要金鑰。**

- **大盤燈號**：SPY 有沒有站上 200 日均線。沒站上時，名單只供觀察。
- **可交易標的**：從約 2,100 檔美股中，列出站上歷史新高、或離新高 5% 以內的股票。點進去看策略的四項條件、財報日、財務檢查和相關新聞。名單可以下載，再匯入 TradingView。
- **可交易族群**：這些標的集中在哪些產業，並列出同產業的好公司。資金流是估算值，只當背景參考。
- **新聞時事**：中文新聞為主，可以只看標的或自選股的新聞。英文個股新聞只留事件，不收選股文。
- **自選股**：每檔離條件還差多少，清單只存在你的瀏覽器。
- **大盤與板塊**：相對輪動圖、漲跌幅排行、熱力圖。

買賣點由 TradingView 腳本決定，網站不做。`src/quant/strategy.js` 的條件必須和腳本相同。

## 指令

```bash
npm install
npm run fetch-data  # 抓真實資料到 public/data/，約 1 分鐘
npm run dev         # 開發 http://localhost:5173
npm run check       # 策略、量化、新聞分類的自動檢查
npm run build       # 打包到 dist/
npm run preview     # 預覽打包結果
```

沒有執行 `fetch-data` 時，行情會顯示模擬數據並標示，標的名單則是空白。

## 自動更新

推到 `main` 分支就會部署。`.github/workflows/deploy.yml` 另外會定時執行：

- 美股開盤期間每小時一次，收盤後再一次：更新行情、標的和新聞。
- 其他時間每天 4 次：只更新新聞。

GitHub 的排程常會晚幾十分鐘到幾小時，網頁上會顯示真正的更新時間。抓不到新資料時，保留上一次的資料。

## 文件

[PLAN.md](PLAN.md)（架構與決策）、[DESIGN.md](DESIGN.md)（介面規範）、[QA_REPORT.md](QA_REPORT.md)（測試紀錄）、[MORNING_BRIEF.md](MORNING_BRIEF.md)（最新簡報）
