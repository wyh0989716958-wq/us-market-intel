import { KEYS } from '../services/dataProvider.js';
import { Modal, Row } from './ui.jsx';

const LABEL = { live: '即時', snapshot: '真實', cache: '快取', mock: '模擬' };
const PROVIDER = { yahoo: 'Yahoo Finance', twelvedata: 'Twelve Data' };

/** Where the numbers come from and how old they are; the setup notes for developers come last. */
export default function SourcePanel({ snapshot, intel, onClose }) {
  const { sources } = snapshot;
  const when = (iso) => new Date(iso).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  return (
    <Modal label="資料來源" onClose={onClose} header={<h2 className="text-lg font-semibold text-white">資料來源</h2>}>
      <div className="mb-4 divide-y divide-line/70 border-y border-line/70">
        <Row label="標的、族群、財報">{intel ? `真實，${when(intel.generatedAt)} 更新` : '暫無資料'}</Row>
        <Row label="指數與板塊行情">{LABEL[sources.prices]}，{when(snapshot.asOf)} 更新</Row>
        <Row label="新聞">{LABEL[sources.news]}</Row>
      </div>

      {snapshot.warnings.length > 0 && (
        <ul className="mb-4 space-y-1 text-sm text-amber-200">
          {snapshot.warnings.map((w, i) => <li key={i}>{w}</li>)}
        </ul>
      )}

      <div className="space-y-2 text-sm leading-relaxed text-fg">
        <p>美股開盤期間每小時更新一次，其他時間每天更新 4 次。排程由 GitHub 執行，有時會晚幾十分鐘到幾小時，請以上面的時間為準。</p>
        <p>抓不到新資料時，會保留上一次的資料。資料超過 4 天沒有更新，就不列標的。</p>
        <p className="text-muted">
          行情、產業、財報與英文新聞：{PROVIDER[snapshot.provider] ?? 'Yahoo Finance'}。中文新聞：鉅亨網。股票名單與財報日：Nasdaq。都是免費來源，可能延遲或有錯，下單前請以券商報價為準。
        </p>
      </div>

      <details className="mt-4 border-t border-line/70 pt-3 text-sm text-muted">
        <summary className="min-h-9 cursor-pointer hover:text-fg">開發設定</summary>
        <div className="space-y-2 pt-1 leading-relaxed">
          <p>在本機更新資料：執行 <code className="rounded bg-ink-800 px-1 text-fg">npm run fetch-data</code>。</p>
          <p>要在瀏覽器即時更新，可在專案根目錄的 <code className="rounded bg-ink-800 px-1 text-fg">.env.local</code> 設定 VITE_TWELVEDATA_KEY 和 VITE_FINNHUB_KEY。VITE_ 開頭的變數會打包進網頁，公開部署等於公開金鑰。</p>
          <p>目前：Twelve Data {KEYS.twelvedata ? '已設定' : '未設定'}，Finnhub {KEYS.finnhub ? '已設定' : '未設定'}。</p>
        </div>
      </details>
    </Modal>
  );
}
