import { useMemo, useState } from 'react';
import { PERIODS, periodReturn } from '../quant/indicators.js';
import { fmtNum } from '../lib/format.js';
import { WATCHABLE, watchableBySym, newsMatchesWatchlist } from '../lib/watchlist.js';
import { STATES, fmtDay, standing } from '../lib/intel.js';
import { Panel, Pct } from './ui.jsx';
import Icon from './Icon.jsx';

const DAY = PERIODS.find((p) => p.key === '1D');

/** Personal watchlist: where each stock stands against the rule, and its industry's money flow. */
export default function Watchlist({ watch, snapshot, news, intel, onOpenStock, onSelect, onShowNews, onToast, className = '' }) {
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);

  const rows = watch.list.map((sym) => {
    const x = intel?.stocks[sym];
    const st = x ?? snapshot.stocks[sym];
    const bars = snapshot.series[sym];
    return {
      sym,
      x,
      name: st?.name ?? watchableBySym[sym]?.name ?? '目前沒有資料',
      industry: x && intel.industries[x.ind],
      etf: !x && bars,
      price: st?.price ?? bars?.[bars.length - 1]?.close,
      r1: x ? x.r1 : st ? st.chg1d : bars ? periodReturn(bars, DAY) : null,
    };
  });

  const submit = (e) => {
    e.preventDefault();
    const err = watch.add(input);
    setError(err);
    if (err) e.currentTarget.elements.symbol.focus();
    else setInput('');
  };

  const remove = (sym) => {
    const at = watch.list.indexOf(sym);
    watch.remove(sym);
    onToast(`已把 ${sym} 移出自選股`, () => watch.restore(sym, at));
  };

  const related = useMemo(() => news.filter((n) => newsMatchesWatchlist(n, watch.set)).length, [news, watch.set]);

  return (
    <Panel
      title="自選股"
      sub={`${watch.list.length} 檔`}
      className={className}
      bodyClass="flex min-h-0 flex-col"
      actions={
        <button onClick={onShowNews} className="flex min-h-9 items-center gap-1 px-1 text-sm text-accent hover:underline disabled:text-muted disabled:no-underline" disabled={!related}>
          相關新聞 {related} 則 <Icon name="arrow" />
        </button>
      }
    >
      <form onSubmit={submit} className="mb-2 flex gap-2">
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError(null);
          }}
          list="watchable-symbols"
          name="symbol"
          placeholder="輸入美股代號，例如 AMZN"
          aria-label="加入自選股代號"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          className="min-h-10 min-w-0 flex-1 rounded-lg border border-line bg-ink-950 px-3 uppercase placeholder:normal-case placeholder:text-muted focus:border-accent"
        />
        <datalist id="watchable-symbols">
          {WATCHABLE.filter((w) => !watch.set.has(w.sym)).map((w) => (
            <option key={w.sym} value={w.sym}>{w.name}</option>
          ))}
        </datalist>
        <button type="submit" className="min-h-10 rounded-lg bg-accent/15 px-4 text-sm font-medium text-accent hover:bg-accent/25">加入</button>
      </form>
      {error && <p className="mb-2 text-sm text-amber-300" role="alert">{error}</p>}

      {rows.length === 0 ? (
        <p className="py-6 text-center text-muted">還沒有自選股，從上方加入一檔。</p>
      ) : (
        <ul className="scroll-thin -mr-2 min-h-0 flex-1 divide-y divide-line/70 overflow-y-auto pr-2">
          {rows.map((r) => {
            const s = r.x && standing(r.x);
            return (
              <li key={r.sym} className="flex items-center gap-2 py-2">
                <button onClick={() => (r.x ? onOpenStock(r.sym) : onSelect(r.sym))} disabled={!r.x && !r.etf} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left">
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="font-semibold text-white">{r.sym}</span>
                      <span className="truncate text-sm text-muted">{r.name}</span>
                    </span>
                    <span className="flex flex-wrap gap-x-2.5 text-sm">
                      {s && <span style={{ color: s.color }}>{s.text}</span>}
                      {r.x?.er && <span className="text-amber-300">{fmtDay(r.x.er.d)} 財報</span>}
                      {r.industry && r.industry.state !== 'neutral' && <span style={{ color: STATES[r.industry.state].color }}>{r.industry.name}{STATES[r.industry.state].label}</span>}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="num block text-fg">{fmtNum(r.price)}</span>
                    <Pct value={r.r1} className="block text-sm" />
                  </span>
                </button>
                <button onClick={() => remove(r.sym)} aria-label={`從自選股移除 ${r.sym}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-ink-800 hover:text-white">
                  <Icon name="cross" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
