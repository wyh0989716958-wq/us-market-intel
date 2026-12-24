import { useMemo, useState } from 'react';
import { PERIODS, periodReturn } from '../quant/indicators.js';
import { fmtNum } from '../lib/format.js';
import { WATCHABLE, watchableBySym, newsMatchesWatchlist } from '../lib/watchlist.js';
import { fmtDay, nameOf, phaseInfo, standing } from '../lib/intel.js';
import { shouldSwitch } from '../quant/strategy.js';
import { btn, PageHead, Pct, Status } from './ui.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';

const DAY = PERIODS.find((p) => p.key === '1D');

/** Personal watchlist: where each stock stands against the rule, and its industry's money flow. */
export default function Watchlist({ watch, snapshot, news, intel, onOpenStock, onSelect, onShowNews, onToast }) {
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);

  const rows = watch.list.map((sym) => {
    const x = intel?.stocks[sym];
    const st = x ?? snapshot.stocks[sym];
    const bars = snapshot.series[sym];
    return {
      sym,
      x,
      name: (st && nameOf(st)) ?? watchableBySym[sym]?.name ?? '目前沒有資料',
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
    <>
      <PageHead title="自選股" sub={`${watch.list.length} 檔，清單只存在這台裝置的瀏覽器。`}>
        <button onClick={onShowNews} disabled={!related} className={btn()}>相關新聞 {related} 則</button>
      </PageHead>
      <form onSubmit={submit} className="mb-3 flex max-w-lg gap-2">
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
          className="min-h-11 min-w-0 flex-1 rounded-full border border-edge bg-canvas px-5 uppercase placeholder:normal-case focus:border-ink"
        />
        <datalist id="watchable-symbols">
          {WATCHABLE.filter((w) => !watch.set.has(w.sym)).map((w) => (
            <option key={w.sym} value={w.sym}>{w.name}</option>
          ))}
        </datalist>
        <button type="submit" className={btn('primary')}>加入</button>
      </form>
      {error && <p className="mb-3 text-sm text-bad" role="alert">{error}</p>}

      {rows.length === 0 ? (
        <p className="card px-6 py-10 text-center text-mute">還沒有自選股，從上方加入一檔。</p>
      ) : (
        <ul className="card divide-y divide-hair px-4 py-1 md:px-5">
          {rows.map((r) => {
            const s = r.x && standing(r.x);
            return (
              <li key={r.sym} className="flex items-center gap-2 py-3">
                <button onClick={() => (r.x ? onOpenStock(r.sym) : onSelect(r.sym))} disabled={!r.x && !r.etf} className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left">
                  <Logo sym={r.sym} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="font-medium underline-offset-4 group-enabled:group-hover:underline">{r.sym}</span>
                      <span className="truncate text-sm text-mute">{r.name}</span>
                    </span>
                    <span className="flex flex-wrap gap-x-4 text-sm text-mute">
                      {s && (r.x.s.usable && shouldSwitch(r.x.s) ? <Status color="#c98a00">考慮換股：輸大盤，也低於 200 日均線</Status> : <Status color={s.color}>{s.text}</Status>)}
                      {r.x?.er && <Status color="#c98a00">{fmtDay(r.x.er.d)} 財報</Status>}
                      {r.industry && <Status color={phaseInfo(r.industry).color}>{r.industry.name}資金{phaseInfo(r.industry).label}</Status>}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="num block">{fmtNum(r.price)}</span>
                    <Pct value={r.r1} className="block text-sm" />
                  </span>
                </button>
                <button onClick={() => remove(r.sym)} aria-label={`從自選股移除 ${r.sym}`} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-mute transition-colors hover:bg-sec2 hover:text-ink">
                  <Icon name="cross" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
