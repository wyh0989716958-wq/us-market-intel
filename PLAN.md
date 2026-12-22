# 美股情報局 US Market Intel — 產品計畫書（PM）

> 負責人：PM（虛擬部門）｜ 最後更新：2026-12-22
> 原則：CEO 不在線，所有決策由 PM 拍板並記錄在本文件的「決策日誌」。

---

## 1. 產品定位

一頁式「看盤情報站」：在 30 秒內回答 CEO 每天早上最想知道的三件事：

1. **錢往哪裡跑？**（11 大板塊 + 主題族群的資金輪轉、相對強弱）
2. **誰在漲、誰在跌？**（多週期漲跌排行、熱力圖）
3. **發生了什麼事？**（新聞依 總經/Fed、財報、個股異動、板塊動態 分類，並連動到受影響的板塊）

## 2. 技術架構（決策 D-001 ~ D-004）

| 層 | 選型 | 理由 |
|---|---|---|
| 框架 | React 19 + Vite | 生態成熟、build 快、輸出純靜態檔 |
| 樣式 | Tailwind CSS v4（`@tailwindcss/vite`） | 免設定檔、Dark Mode 一致性高 |
| 圖表 | **自製 SVG 元件**（RRG、Sparkline、熱力圖） | 不引入 Recharts 等重型套件，bundle 小、完全掌控看盤風格 |
| 部署 | GitHub Pages（`base: './'` + GitHub Actions workflow） | 相對路徑，任何 repo 名稱都能直接部署 |
| 狀態 | React hooks + `localStorage` 快取 | 規模不需 Redux |

### 目錄結構

```
src/
  config/universe.js      # 標的宇宙：11 大板塊 ETF、主題族群、成分股、基準
  services/
    dataProvider.js       # 資料層統一介面 + 自動降級（Live → Cache → Mock）
    adapters/finnhub.js   # 真實新聞 / 報價 adapter（需金鑰）
    adapters/twelvedata.js# 真實日 K adapter（需金鑰）
    mock/                 # 高品質模擬數據產生器（可重現的種子亂數）
  quant/                  # 數據分析師的計算邏輯：RRG、報酬、排行、輪轉摘要
  components/             # UI 元件
  hooks/                  # useMarketData 等
```

## 3. 資料層規格（與 Data & Quant 共同定義）

### 3.1 統一介面
```ts
getMarketSnapshot(): Promise<{
  source: 'live' | 'cache' | 'mock',
  asOf: string,                 // ISO 時間
  series: Record<ticker, {date, close, volume}[]>,   // 約 1 年日 K
  news: NewsItem[],
  warnings: string[]            // 降級原因，顯示於 UI
}>
```

### 3.2 自動降級鏈
1. **Live**：若 `.env` 有 `VITE_TWELVEDATA_KEY` / `VITE_FINNHUB_KEY`，呼叫真實 API（8 秒 timeout）。
2. **Cache**：Live 失敗時，用 `localStorage` 中 12 小時內的上次成功資料。
3. **Mock**：都沒有時，用種子亂數產生的模擬數據（以「日期」為種子，同一天看到的資料一致）。

UI 右上角的「資料來源徽章」永遠標示目前是哪一層，降級原因以警示條列出。**模擬數據絕不偽裝成真實數據。**

## 4. 量化邏輯（Data & Quant）

- **RRG（相對輪動圖）**：以 SPY 為基準。
  - RS = 標的收盤 / SPY 收盤
  - RS-Ratio = 100 + z-score(RS 的 10 日均線 ÷ RS 的 50 日均線 − 1)（以 120 日視窗標準化）→ 衡量「相對強弱的趨勢」
  - RS-Momentum = 100 + z-score(RS-Ratio 的 10 日變化) → 衡量「相對強弱的動能」
  - 註：這是 JdK RRG 的公開近似算法，非原版專有公式。
  - 象限：領先 Leading（右上）→ 轉弱 Weakening（右下）→ 落後 Lagging（左下）→ 改善 Improving（左上），正常順時針輪轉。
  - 尾巴：每 5 個交易日取樣一點，可選 4~12 週。
- **報酬**：1D / 1W / 1M / 3M / YTD / 1Y。
- **資金流向代理指標**：Σ(日報酬 × 成交金額) 的 20 日累計，相對於自身 1 年分布標準化。（明確標示為「估算」）
- **輪轉摘要**：自動偵測「本週跨入領先象限」、「動能翻正」、「由領先轉弱」等事件，產生中文一句話結論。
- **新聞分類**：`macro`（總經/Fed）、`earnings`（財報）、`movers`（個股異動）、`sector`（板塊/資金）。每則新聞標註相關 ticker、對應板塊、情緒（利多/利空/中性）。Live 新聞用關鍵字規則自動分類。

## 5. 介面風格（Dark Mode 專業看盤風）

- 底色 `#07090d`，面板 `#0d1117`，邊框 `#1f2630`，文字 `#c9d1d9`。
- **紅漲綠跌 vs 綠漲紅跌**：美股慣例為**綠漲紅跌**，預設採用；V2 提供切換（台灣使用者習慣紅漲）。
- 數字一律等寬字（`tabular-nums`），正負號明確。
- 資訊密度高但有呼吸感：桌機三欄，平板兩欄，手機單欄 + 底部分頁列。
- 最小支援寬度 360px。

## 6. 版本里程碑

| 版本 | 範圍 | 狀態 |
|---|---|---|
| V1 | 專案骨架、資料層 + 降級、模擬數據、RRG、板塊排行、熱力圖、新聞流 | ✅ 完成 |
| QA-1 | build、桌機/手機實測，產出 QA_REPORT.md | ✅ 完成 |
| V2 | 修正 QA 問題；板塊詳情抽屜、新聞↔板塊連動、漲跌色切換、行情跑馬燈、RRG 互動提示、GitHub Pages workflow | ✅ 完成 |
| V3 | CEO 已核准：① CI 每日抓真實數據產生 `snapshot.json` ② 接上真實數據並實測 ③ 自選股 + 新聞過濾 | ✅ 完成 |

### V3 資料流（D-016 ~ D-019）

```
GitHub Actions（美東收盤後，週一～五）
  └─ scripts/fetch-data.mjs
       ├─ 行情：Twelve Data（有金鑰時）→ 否則 Yahoo Finance chart（免金鑰）
       ├─ 成分股：Yahoo Finance chart（88 檔，1D/1W/1M）
       └─ 新聞：Yahoo Finance 個股 RSS（依板塊分批）+ CNBC 經濟／財報 RSS
  └─ 產生 public/data/snapshot.json → 一起打包部署

瀏覽器載入順序：每日快照 snapshot.json → （有金鑰時）瀏覽器即時 API → 快取 → 模擬
```

---

## 7. 決策日誌

| 編號 | 日期 | 決策 | 理由 |
|---|---|---|---|
| D-001 | 12-22 | 採 React + Vite + Tailwind v4 | CEO 建議，且最易部署到 GitHub Pages |
| D-002 | 12-22 | 圖表自製 SVG，不用圖表套件 | RRG 是非標準圖，套件也得客製；省 ~100KB |
| D-003 | 12-22 | `vite.config` 使用 `base: './'` | 不必知道 repo 名稱即可部署 |
| D-004 | 12-22 | 本機無 Node.js，改用官方可攜版 Node（v26 LTS，SHA256 驗證）於暫存區執行 build | 無人值守，不能觸發需要管理員權限的安裝 |
| D-005 | 12-22 | 板塊用 SPDR 11 檔 ETF 代表；族群選 半導體 SMH、AI（自組籃子）、軟體 IGV、生技 XBI、區域銀行 KRE、國防 ITA、核能/鈾 URA、網路安全 CIBR | ETF 是資金輪轉最乾淨的代理，且免費 API 都查得到 |
| D-006 | 12-22 | 模擬數據以「日期」為種子 + 板塊體制（regime）漂移 | 讓 RRG 呈現真實的順時針輪轉，而不是隨機亂跳；同日可重現便於 QA |
| D-007 | 12-22 | 真實 API 選 Twelve Data（日 K）+ Finnhub（新聞） | 兩者皆有免費方案且支援瀏覽器 CORS；金鑰以 `VITE_` 環境變數注入 |
| D-008 | 12-22 | 預設綠漲紅跌（美股慣例），V2 加切換 | 見第 5 節 |
| D-009 | 12-22 | QA-1 退回 8 項問題，全部於 V2 處理（詳見 QA_REPORT.md） | 品質門檻：0 build error、0 console error、360px 不破版 |
| D-010 | 12-22 | 金鑰提醒：`VITE_` 變數會被打包進前端，公開部署時金鑰等同公開 | 免費金鑰可接受；V3 建議改由 GitHub Actions 定時抓資料產生 JSON（金鑰留在 CI） |
| D-011 | 12-22 | RS 先做 10 日平滑再算 RS-Ratio | 量化檢查發現未平滑時順時針比例只有 53%（雜訊主導），平滑後 70% |
| D-012 | 12-22 | 響應式斷點：<1024px 單欄 + 底部分頁；1024~1279 兩欄；≥1280 RRG／排行並排 + 新聞固定側欄 | QA B-01/B-03/B-04 |
| D-013 | 12-22 | 資料層採 stale-while-revalidate：先顯示快取或模擬，背景再抓 LIVE | Twelve Data 免費方案完整更新需約 4 分鐘，不能讓畫面空白等待 |
| D-014 | 12-22 | 模擬新聞的來源一律標示「模擬新聞 Mock Wire」，不冒用任何真實媒體名稱 | 避免誤導 |
| D-015 | 12-22 | V3 範圍等 CEO 核准，不擅自開工 | 見 MORNING_BRIEF.md |
| D-016 | 12-22 | CI 預設使用免金鑰來源：Yahoo Finance chart（日 K）+ Yahoo/CNBC RSS（新聞） | 實測可用（XLK 251 根日 K、RSS 20~30 則），CEO 不必申請任何金鑰就有真實數據。Stooq 實測被擋，不採用 |
| D-017 | 12-22 | Yahoo chart 是非官方介面，可能改版或限流；抓取失敗時 CI 不中斷部署，前端自動降級為模擬並標示 | 風險可控；有 Twelve Data 金鑰時優先使用官方 API |
| D-018 | 12-22 | 抓資料在 CI（伺服器端）做，不在瀏覽器做 | 避開 CORS、金鑰不進前端 bundle、訪客再多也不耗 API 額度 |
| D-019 | 12-22 | 自選股限定在已追蹤的 88 檔成分股 + 19 檔 ETF + 7 檔指數 | 快照只含這些標的；任意代號留待 V4（需 CI 讀取使用者清單） |
| D-020 | 12-22 | 新聞只顯示標題、來源、時間與原文連結，不轉載內文 | 尊重來源版權，點擊導向原站 |
