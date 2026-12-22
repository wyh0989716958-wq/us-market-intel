import { KEYS } from '../services/dataProvider.js';

const LABEL = { live: 'LIVE 即時', snapshot: '真實（每日快照）', cache: '快取', mock: '模擬' };
const PROVIDER = { yahoo: 'Yahoo Finance（免金鑰）', twelvedata: 'Twelve Data' };
const SECTION = { prices: '行情（日 K）', stocks: '熱力圖成分股', news: '新聞' };

export default function SourcePanel({ snapshot, intel, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="panel max-h-[85vh] w-full max-w-lg overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center">
          <h2 className="text-base font-semibold text-white">資料來源與真實 API 設定</h2>
          <button onClick={onClose} className="ml-auto text-muted hover:text-white">✕</button>
        </div>

        <table className="mb-4 w-full text-sm">
          <tbody>
            {Object.entries(snapshot.sources).map(([k, v]) => (
              <tr key={k} className="border-t border-line">
                <td className="py-2 text-muted">{SECTION[k]}</td>
                <td className="text-right font-medium">{LABEL[v]}</td>
              </tr>
            ))}
            <tr className="border-t border-line">
              <td className="py-2 text-muted">資金雷達與好公司</td>
              <td className="text-right font-medium">{intel ? `真實（${Object.keys(intel.stocks).length} 檔，${intel.date}）` : '暫無資料'}</td>
            </tr>
          </tbody>
        </table>

        {snapshot.warnings.length > 0 && (
          <ul className="mb-4 space-y-1 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-200">
            {snapshot.warnings.map((w, i) => <li key={i}>⚠ {w}</li>)}
          </ul>
        )}

        {snapshot.provider && (
          <p className="mb-3 text-xs text-muted">
            快照產生時間：<span className="num text-fg">{new Date(snapshot.asOf).toLocaleString('zh-TW', { hour12: false })}</span>　行情來源：{PROVIDER[snapshot.provider] ?? snapshot.provider}　新聞：Yahoo Finance、CNBC RSS　股票名單：Nasdaq　產業與財報：Yahoo Finance
          </p>
        )}

        <div className="space-y-2 text-sm leading-relaxed text-fg">
          <p>
            載入順序：<b>每日快照</b>（GitHub Actions 每個交易日收盤後抓取，免金鑰）→ <b>LIVE</b>（有金鑰時在瀏覽器即時更新）→ <b>快取</b> → <b>模擬</b>。
          </p>
          <p>本機要更新快照：執行 <code className="rounded bg-ink-800 px-1">npm run fetch-data</code>。</p>
          <p>（選用）要在瀏覽器即時更新，在專案根目錄建立 <code className="rounded bg-ink-800 px-1">.env.local</code>：</p>
          <pre className="overflow-x-auto rounded-lg bg-ink-950 p-3 text-xs text-emerald-300">{`VITE_TWELVEDATA_KEY=你的金鑰   # 日K，twelvedata.com 免費
VITE_FINNHUB_KEY=你的金鑰      # 新聞+報價，finnhub.io 免費`}</pre>
          <p className="text-xs text-muted">
            目前偵測：Twelve Data {KEYS.twelvedata ? '✅ 已設定' : '— 未設定'}；Finnhub {KEYS.finnhub ? '✅ 已設定' : '— 未設定'}。
            注意：VITE_ 開頭的變數會被打包進前端，公開部署等於公開金鑰。
          </p>
        </div>
      </div>
    </div>
  );
}
