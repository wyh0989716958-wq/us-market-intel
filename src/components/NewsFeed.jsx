import { useMemo, useState } from 'react';
import { groupByTicker } from '../config/universe.js';
import { timeAgo } from '../lib/format.js';
import { useSettings } from '../lib/settings.jsx';
import { newsMatchesWatchlist } from '../lib/watchlist.js';
import { newsPriority, smartTime } from '../lib/intel.js';
import { Panel } from './ui.jsx';

export const CATEGORIES = [
  { key: 'all', label: '全部' },
  { key: 'macro', label: '總經/Fed', color: '#a78bfa' },
  { key: 'earnings', label: '財報', color: '#38bdf8' },
  { key: 'movers', label: '個股異動', color: '#f59e0b' },
  { key: 'sector', label: '板塊資金', color: '#34d399' },
];
const catMeta = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));

/**
 * sector / onSectorChange: cross-filter shared with the rest of the dashboard (V2).
 * watchOnly / watchSet: V3 "只看自選股" filter.
 */
export default function NewsFeed({ news, sector, onSectorChange, watchOnly, onWatchOnlyChange, watchSet, intel, className = '', isMock }) {
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [smart, setSmart] = useState(true);
  const { up, down } = useSettings();

  // Category counts reflect the watchlist filter, so the chips never promise items that are hidden.
  const base = useMemo(() => (watchOnly ? news.filter((n) => newsMatchesWatchlist(n, watchSet)) : news), [news, watchOnly, watchSet]);
  const counts = useMemo(() => {
    const c = { all: base.length };
    for (const n of base) c[n.category] = (c[n.category] || 0) + 1;
    return c;
  }, [base]);

  const needle = q.trim().toLowerCase();
  // V4: watched stocks first, then picks from inflow industries; still roughly newest first.
  const ranked = useMemo(() => {
    const items = base.map((n) => ({ ...n, why: newsPriority(n, intel, watchSet) }));
    const key = (n) => smartTime(n, smart ? n.why : null);
    return items.sort((a, b) => key(b) - key(a));
  }, [base, intel, watchSet, smart]);
  const list = ranked.filter(
    (n) =>
      (cat === 'all' || n.category === cat) &&
      (!sector || n.sectors.includes(sector) || n.tickers.includes(sector)) &&
      (!needle || `${n.title} ${n.tickers.join(' ')}`.toLowerCase().includes(needle)),
  );

  return (
    <Panel
      title="新聞快訊"
      sub={isMock ? '模擬' : undefined}
      className={className}
      bodyClass="flex flex-col"
      actions={
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜尋標題 / 代號"
          aria-label="搜尋新聞"
          className="min-h-8 w-full rounded-lg border border-line bg-ink-950 px-2.5 text-xs outline-none focus:border-accent sm:w-44"
        />
      }
    >
      <div className="scroll-thin -mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <button
          aria-pressed={watchOnly}
          onClick={() => onWatchOnlyChange(!watchOnly)}
          className={`min-h-8 shrink-0 rounded-full border px-3 text-xs ${watchOnly ? 'border-amber-400/60 bg-amber-400/10 text-amber-200' : 'border-line text-muted hover:text-fg'}`}
        >
          ★ 只看自選
        </button>
        <button
          aria-pressed={smart}
          onClick={() => setSmart((v) => !v)}
          title="開啟時，自選股與好公司名單的新聞會往前排"
          className={`min-h-8 shrink-0 rounded-full border px-3 text-xs ${smart ? 'border-accent bg-accent/10 text-white' : 'border-line text-muted hover:text-fg'}`}
        >
          重點優先
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            aria-pressed={cat === c.key}
            onClick={() => setCat(c.key)}
            className={`min-h-8 shrink-0 rounded-full border px-3 text-xs ${cat === c.key ? 'border-accent bg-accent/10 text-white' : 'border-line text-muted hover:text-fg'}`}
          >
            {c.label} <span className="num opacity-60">{counts[c.key] ?? 0}</span>
          </button>
        ))}
      </div>

      {sector && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/5 px-2.5 py-1.5 text-xs">
          <span>篩選板塊：<b className="text-white">{groupByTicker[sector]?.name ?? sector}</b>（{sector}）</span>
          <button onClick={() => onSectorChange(null)} className="ml-auto min-h-7 px-1 text-muted hover:text-white" aria-label="清除板塊篩選">✕ 清除</button>
        </div>
      )}

      <ul className="scroll-thin -mr-2 min-h-0 flex-1 space-y-2 overflow-y-auto pr-2">
        {list.map((n) => (
          <li key={n.id} className="rounded-lg border border-line bg-ink-950 p-3 transition-colors hover:border-line-strong">
            <div className="mb-1 flex items-center gap-2 text-[11px]">
              <span className="shrink-0" style={{ color: catMeta[n.category]?.color }}>● {catMeta[n.category]?.label}</span>
              <span className="truncate text-muted">{timeAgo(n.time)} · {n.source}</span>
              <span
                className="ml-auto shrink-0 rounded px-1.5"
                style={n.sentiment ? { color: (n.sentiment > 0 ? up : down).hex, background: `${(n.sentiment > 0 ? up : down).hex}1a` } : { color: '#7d8590' }}
              >
                {n.sentiment > 0 ? '利多' : n.sentiment < 0 ? '利空' : '中性'}
              </span>
            </div>
            {n.why && <span className={`mb-1 inline-block rounded px-1.5 text-[10px] leading-4 ${n.why === 'watch' ? 'bg-amber-400/10 text-amber-200' : 'bg-emerald-400/10 text-emerald-300'}`}>{n.why === 'watch' ? '★ 自選股' : '好公司名單'}</span>}
            <p className="text-sm leading-snug text-fg">
              {n.url ? <a href={n.url} target="_blank" rel="noreferrer" className="hover:underline">{n.title}</a> : n.title}
            </p>
            {(n.sectors.length > 0 || n.tickers.length > 0) && (
              <div className="mt-2 flex flex-wrap gap-1">
                {n.sectors.map((s) => (
                  <button
                    key={s}
                    onClick={() => onSectorChange(sector === s ? null : s)}
                    className={`min-h-6 rounded px-1.5 text-[11px] ${sector === s ? 'bg-accent/20 text-white' : 'bg-ink-800 text-muted hover:text-white'}`}
                  >
                    #{groupByTicker[s]?.name ?? s}
                  </button>
                ))}
                {n.tickers.filter((t) => !n.sectors.includes(t)).slice(0, 4).map((t) => (
                  <span key={t} className="rounded border border-line px-1.5 text-[11px] leading-6 text-muted num">{t}</span>
                ))}
              </div>
            )}
          </li>
        ))}
        {!list.length && (
          <li className="py-10 text-center text-sm text-muted">
            {watchOnly && !base.length ? '目前沒有提到自選股的新聞。' : '沒有符合條件的新聞'}
          </li>
        )}
      </ul>
    </Panel>
  );
}
