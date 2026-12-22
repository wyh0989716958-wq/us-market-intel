import { useMemo, useState } from 'react';
import { groupByTicker } from '../config/universe.js';
import { QUADRANTS, PERIODS, periodReturn } from '../quant/indicators.js';
import { fmtNum } from '../lib/format.js';
import { WATCHABLE, watchableBySym, sectorOf, newsMatchesWatchlist } from '../lib/watchlist.js';
import { STATES } from '../lib/intel.js';
import { Panel, Pct } from './ui.jsx';

const P = Object.fromEntries(PERIODS.map((p) => [p.key, p]));

/** V3: personal watchlist with price, returns, sector RRG state and related-news count. */
export default function Watchlist({ watch, snapshot, news, intel, onOpenStock, groups, onSelect, onShowNews, className = '' }) {
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);
  const groupMap = useMemo(() => Object.fromEntries(groups.map((g) => [g.ticker, g])), [groups]);

  const rows = watch.list.map((sym) => {
    const meta = watchableBySym[sym];
    const x = intel?.stocks[sym];
    const st = snapshot.stocks[sym] ?? (x && { name: x.name, price: x.price, chg1d: x.r1, chg1w: x.r5, chg1m: x.r21 });
    const bars = snapshot.series[sym];
    const ret = (k) => (st ? st[{ '1D': 'chg1d', '1W': 'chg1w', '1M': 'chg1m' }[k]] : bars ? periodReturn(bars, P[k]) : null);
    const sector = sectorOf(sym) ?? x?.etf;
    const newsCount = news.filter((n) => n.tickers.includes(sym) || (meta && meta.kind !== 'stock' && n.sectors.includes(sym))).length;
    return {
      sym,
      name: st?.name ?? meta?.name ?? '目前沒有資料',
      industry: x && intel.industries[x.ind],
      hasDetail: Boolean(x),
      price: st?.price ?? bars?.[bars.length - 1]?.close,
      r1d: ret('1D'),
      r1w: ret('1W'),
      r1m: ret('1M'),
      sectorGroup: groupMap[sector],
      newsCount,
    };
  });

  const submit = (e) => {
    e.preventDefault();
    const err = watch.add(input);
    setError(err);
    if (!err) setInput('');
  };

  const related = useMemo(() => news.filter((n) => newsMatchesWatchlist(n, watch.set)).length, [news, watch.set]);

  return (
    <Panel
      title="自選股"
      sub={`${watch.list.length} 檔`}
      className={className}
      bodyClass="flex min-h-0 flex-col"
      actions={
        <button onClick={onShowNews} className="min-h-8 rounded-lg border border-line px-2.5 text-xs text-muted hover:text-white" disabled={!related}>
          相關新聞 <span className="num text-accent">{related}</span> →
        </button>
      }
    >
      <form onSubmit={submit} className="mb-2 flex gap-1.5">
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError(null);
          }}
          list="watchable-symbols"
          placeholder="加入代號，例如 TSLA、XLE"
          aria-label="加入自選股代號"
          className="min-h-8 min-w-0 flex-1 rounded-lg border border-line bg-ink-950 px-2.5 text-xs uppercase outline-none placeholder:normal-case focus:border-accent"
        />
        <datalist id="watchable-symbols">
          {WATCHABLE.filter((w) => !watch.set.has(w.sym)).map((w) => (
            <option key={w.sym} value={w.sym}>{w.name}</option>
          ))}
        </datalist>
        <button type="submit" className="min-h-8 rounded-lg bg-accent/15 px-3 text-xs font-medium text-accent hover:bg-accent/25">
          加入
        </button>
      </form>
      {error && <p className="mb-2 text-[11px] text-amber-300" role="alert">{error}</p>}

      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">還沒有自選股，從上方加入一檔吧。</p>
      ) : (
        <ul className="scroll-thin -mr-2 min-h-0 flex-1 divide-y divide-line/60 overflow-y-auto pr-2">
          {rows.map((r) => {
            const q = r.sectorGroup && QUADRANTS[r.sectorGroup.quadrant];
            return (
              <li key={r.sym} className="group flex items-center gap-2 py-1.5 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1.5">
                    {r.hasDetail ? (
                      <button onClick={() => onOpenStock(r.sym)} className="font-semibold text-white underline decoration-line-strong underline-offset-4 hover:decoration-accent">{r.sym}</button>
                    ) : (
                      <span className="font-semibold text-white">{r.sym}</span>
                    )}
                    <span className="truncate text-[11px] text-muted">{r.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    {r.industry ? (
                      <button onClick={() => onOpenStock(r.sym)} className="truncate rounded px-1 hover:bg-ink-800" style={{ color: STATES[r.industry.state].color }}>
                        ● {r.industry.name} · {STATES[r.industry.state].label}
                      </button>
                    ) : r.sectorGroup && (
                      <button
                        onClick={() => onSelect(r.sectorGroup.ticker)}
                        className="truncate rounded px-1 hover:bg-ink-800"
                        style={{ color: q.color }}
                        title={`${groupByTicker[r.sectorGroup.ticker]?.name}：RRG ${q.label}`}
                      >
                        ● {r.sectorGroup.name} · {q.label}
                      </button>
                    )}
                    {r.newsCount > 0 && <span className="shrink-0 whitespace-nowrap text-muted">新聞 {r.newsCount}</span>}
                  </div>
                </div>
                <div className="text-right">
                  <div className="num text-xs text-fg">{fmtNum(r.price)}</div>
                  <Pct value={r.r1d} className="text-xs" />
                </div>
                <div className="hidden w-14 text-right text-[11px] sm:block lg:hidden 2xl:block">
                  <div className="text-muted">1週</div>
                  <Pct value={r.r1w} digits={1} />
                </div>
                <div className="hidden w-14 text-right text-[11px] sm:block lg:hidden 2xl:block">
                  <div className="text-muted">1月</div>
                  <Pct value={r.r1m} digits={1} />
                </div>
                <button
                  onClick={() => watch.remove(r.sym)}
                  aria-label={`從自選股移除 ${r.sym}`}
                  className="min-h-8 min-w-7 rounded text-muted opacity-60 hover:bg-ink-800 hover:text-white hover:opacity-100"
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
