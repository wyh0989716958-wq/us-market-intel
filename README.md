# 美股情報局 · US Market Intel

美股新聞 + 資金輪轉追蹤儀表板（React + Vite + Tailwind v4，純靜態，可部署到 GitHub Pages）。**真實數據免金鑰。**

- **RRG 相對輪動圖**：11 大板塊 + 8 個重點族群 vs SPY，4/6/10 週尾巴
- **漲跌幅排行**：1日 / 1週 / 1月 / 3月 / 今年 / 1年，附象限與資金流估算
- **板塊熱力圖**：88 檔權重股，方塊大小 ≈ 權重，自選股以 ★ 標示
- **自選股**：價格、1D/1W/1M、所屬板塊的 RRG 狀態、相關新聞數
- **新聞快訊**：總經/Fed、財報、個股異動、板塊資金 4 類，可依板塊或「只看自選」篩選
- **板塊詳情**：點任何板塊 → 報酬 vs SPY、12 週象限軌跡、成分股、相關新聞
- 資料：**每日收盤快照**（CI 產生）→ 瀏覽器即時 API（選用）→ 快取 → 模擬，介面永遠標示來源

## 指令

```bash
npm install
npm run fetch-data  # 抓真實數據 → public/data/snapshot.json（Yahoo Finance + RSS，免金鑰，約 6 秒）
npm run dev         # 開發 http://localhost:5173
npm run check       # 量化邏輯檢查
npm run build       # 打包到 dist/
npm run preview     # 預覽打包結果
```

沒有執行 `fetch-data` 時，網頁會顯示模擬數據並以黃色提示標示。

## 部署到 GitHub Pages

推到 GitHub 的 `main` 分支，在 repo Settings → Pages → Source 選 **GitHub Actions**。
`.github/workflows/deploy.yml` 會在每次推送、以及**每個交易日美東收盤後**自動抓數據、打包並部署，不需要任何金鑰。

選用：在 repo secrets 加 `TWELVEDATA_KEY`，行情改走 Twelve Data 官方 API。

文件：[PLAN.md](PLAN.md)（架構與決策）· [QA_REPORT.md](QA_REPORT.md) · [MORNING_BRIEF.md](MORNING_BRIEF.md)
