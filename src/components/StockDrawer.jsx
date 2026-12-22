import { useEffect } from 'react';
import { CHECKS, STATES, fmtGrowth, fmtMoney, tradingViewUrl } from '../lib/intel.js';
import { fmtNum, timeAgo } from '../lib/format.js';
import { Pct } from './ui.jsx';
import { WatchButton } from './Radar.jsx';

const MARK = { pass: ['✓', 'text-emerald-400'], fail: ['✗', 'text-red-400'] };

/** V4: one company — industry money flow, financial checks, trading character, news. */
export default function StockDrawer({ sym, intel, watch, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const s = intel.stocks[sym];
  const ind = intel.industries[s.ind];
  const news = intel.news.filter((n) => n.tickers.includes(sym)).slice(0, 5);
  const { q } = s;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-black/60 sm:items-stretch" onClick={onClose}>
      <aside
        role="dialog"
        aria-label={`${sym} 詳情`}
        className="scroll-thin max-h-[88vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-ink-900 p-4 sm:max-h-none sm:max-w-md sm:rounded-none sm:border-y-0 sm:border-r-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded bg-line-strong sm:hidden" />
        <div className="mb-3 flex items-start gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-white">{sym} <span className="text-sm font-normal text-muted">{s.name}</span></h2>
            <div className="flex items-center gap-2 text-sm">
              <span className="num text-white">${fmtNum(s.price)}</span>
              <Pct value={s.r1} />
              <span className="text-xs text-muted">市值 {fmtMoney(s.cap)}</span>
            </div>
          </div>
          <button onClick={onClose} className="ml-auto min-h-8 min-w-8 rounded-lg text-muted hover:bg-ink-800 hover:text-white" aria-label="關閉">✕</button>
        </div>

        <div className="mb-4 flex gap-2">
          <WatchButton sym={sym} watch={watch} long />
          <a href={tradingViewUrl(sym)} target="_blank" rel="noreferrer" className="flex min-h-9 items-center rounded-lg border border-accent/50 bg-accent/10 px-3 text-sm text-accent hover:bg-accent/20">
            在 TradingView 看進出場 ↗
          </a>
        </div>

        <H>所在產業</H>
        <div className="mb-4 rounded-lg border border-line bg-ink-950 px-3 py-2 text-sm">
          {ind ? (
            <>
              <span className="text-white">{ind.name}</span>{' '}
              <span style={{ color: STATES[ind.state].color }}>{STATES[ind.state].label}（{ind.z >= 0 ? '+' : ''}{ind.z.toFixed(1)}σ）</span>
              <div className="text-xs text-muted">近一月相對大盤 <Pct value={ind.rs21} digits={1} />，{Math.round(ind.breadth * 100)}% 成員贏過大盤</div>
            </>
          ) : (
            <span className="text-muted">這個產業的成員太少，沒有計算資金流。</span>
          )}
        </div>

        <H>財務檢查{q.asOf && <span className="font-normal">（財報截至 {q.asOf}）</span>}</H>
        <ul className="mb-4 divide-y divide-line/60 rounded-lg border border-line bg-ink-950 text-sm">
          {CHECKS.map((c) => {
            const [mark, cls] = MARK[q.checks[c.key]] ?? ['—', 'text-muted'];
            return (
              <li key={c.key} className="flex items-center gap-2 px-3 py-1.5">
                <span className={`w-4 shrink-0 text-center ${cls}`}>{mark}</span>
                <span className="min-w-0">
                  <span className="text-fg">{c.label}</span>
                  <span className="block text-[11px] text-muted">{c.rule}</span>
                </span>
                {c.key === 'growth' && <span className="num ml-auto text-xs text-fg">{fmtGrowth(q.growth)}</span>}
                {c.key === 'margin' && q.margin != null && <span className="num ml-auto text-xs text-fg">{(q.margin * 100).toFixed(0)}%</span>}
              </li>
            );
          })}
        </ul>

        <H>股性（挑選要回測的股票時參考）</H>
        <div className="mb-4 grid grid-cols-3 gap-1.5 text-center text-xs">
          <Stat label="近一週"><Pct value={s.r5} digits={1} /></Stat>
          <Stat label="近一月"><Pct value={s.r21} digits={1} /></Stat>
          <Stat label="近三月"><Pct value={s.r63} digits={1} /></Stat>
          <Stat label="日均波動"><span className="num text-white">{s.atr == null ? '—' : `${(s.atr * 100).toFixed(1)}%`}</span></Stat>
          <Stat label="日均成交額"><span className="num text-white">{fmtMoney(s.dv)}</span></Stat>
          <Stat label="50 日均線"><span className="text-white">{s.above50 == null ? '—' : s.above50 ? '之上' : '之下'}</span></Stat>
        </div>

        <H>相關新聞</H>
        {news.length ? (
          <ul className="space-y-1.5">
            {news.map((n) => (
              <li key={n.id} className="rounded-lg border border-line bg-ink-950 px-3 py-2 text-sm">
                <a href={n.url} target="_blank" rel="noreferrer" className="text-fg hover:underline">{n.title}</a>
                <span className="ml-2 text-[11px] text-muted">{timeAgo(n.time)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">近 5 天沒有收錄到這檔的新聞。</p>
        )}
      </aside>
    </div>
  );
}

const H = ({ children }) => <h3 className="mb-2 text-xs font-semibold text-muted">{children}</h3>;

function Stat({ label, children }) {
  return (
    <div className="rounded-lg border border-line bg-ink-950 py-1.5">
      <div className="text-[11px] text-muted">{label}</div>
      {children}
    </div>
  );
}
