import { useMemo, useState } from 'react';
import { groupByTicker } from '../config/universe.js';
import { timeAgo } from '../lib/format.js';
import { newsMatchesWatchlist } from '../lib/watchlist.js';
import { isCandidate, translateUrl } from '../lib/intel.js';
import { Panel, Seg } from './ui.jsx';
import Icon from './Icon.jsx';

export const CATEGORIES = [
  { key: 'all', label: '全部' },
  { key: 'macro', label: '大盤與總經', color: '#a78bfa' },
  { key: 'movers', label: '個股', color: '#f59e0b' },
  { key: 'earnings', label: '財報', color: '#38bdf8' },
  { key: 'sector', label: '板塊', color: '#34d399' },
];
const catMeta = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));
const PAGE = 40;

/**
 * scope: 'all' | 'cands' | 'watch'. The scope and the sector filter are shared with the rest of the dashboard.
 * Newest first. Stories about candidates and watched stocks have their own tab instead of a hidden ranking (D-031).
 */
export default function NewsFeed({ news, intel, scope, onScopeChange, sector, onSectorChange, watchSet, updated, onOpenStock, className = '', isMock }) {
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [more, setMore] = useState(false);

  const inScope = useMemo(
    () => ({
      // English per-stock stories only belong to the two personal tabs.
      all: news.filter((n) => n.lang !== 'en' || isMock || !n.id.startsWith('st-')),
      cands: news.filter((n) => n.tickers.some((t) => isCandidate(intel, t))),
      watch: news.filter((n) => newsMatchesWatchlist(n, watchSet)),
    }),
    [news, intel, watchSet, isMock],
  );
  const base = inScope[scope];
  const needle = q.trim().toLowerCase();
  const list = base.filter(
    (n) =>
      (cat === 'all' || n.category === cat) &&
      (!sector || n.sectors.includes(sector) || n.tickers.includes(sector)) &&
      (!needle || `${n.title} ${n.tickers.join(' ')}`.toLowerCase().includes(needle)),
  );
  const shown = more ? list : list.slice(0, PAGE);

  return (
    <Panel title="新聞時事" sub={isMock ? '模擬' : updated ? `${timeAgo(updated)}更新` : undefined} className={className} bodyClass="flex flex-col">
      <Seg
        label="新聞範圍"
        value={scope}
        onChange={(v) => { onScopeChange(v); setCat('all'); }}
        options={[['all', '全部'], ['cands', `標的 ${inScope.cands.length}`], ['watch', `自選 ${inScope.watch.length}`]]}
        className="mb-2"
      />
      <div className="mb-2 flex gap-2">
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="新聞分類" className="min-h-10 shrink-0 rounded-lg border border-line bg-ink-950 px-2 text-fg focus:border-accent lg:text-sm">
          {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.key === 'all' ? '全部分類' : c.label}</option>)}
        </select>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜尋標題或代號…"
          aria-label="搜尋新聞"
          type="search"
          name="news-search"
          autoComplete="off"
          spellCheck={false}
          className="min-h-10 min-w-0 flex-1 rounded-lg border border-line bg-ink-950 px-3 placeholder:text-muted focus:border-accent lg:text-sm"
        />
      </div>

      {sector && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/5 px-3 py-1 text-sm">
          <span>只看板塊：<b className="text-white">{groupByTicker[sector]?.name ?? sector}</b></span>
          <button onClick={() => onSectorChange(null)} className="ml-auto flex min-h-9 items-center gap-1 px-1 text-muted hover:text-white"><Icon name="cross" /> 清除</button>
        </div>
      )}

      <ul className="scroll-thin -mr-2 min-h-0 flex-1 divide-y divide-line/70 overflow-y-auto pr-2">
        {shown.map((n) => (
          <li key={n.id} className="py-3 first:pt-1">
            <p className="leading-snug text-fg">
              {n.url ? <a href={n.url} target="_blank" rel="noreferrer" lang={n.lang === 'en' ? 'en' : undefined} className="hover:underline">{n.title}</a> : n.title}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted">
              <span style={{ color: catMeta[n.category]?.color }}>{catMeta[n.category]?.label}</span>
              <span>{timeAgo(n.time)}</span>
              <span className="truncate">{n.source}</span>
              {n.lang === 'en' && <a href={translateUrl(n.title)} target="_blank" rel="noreferrer" className="text-accent hover:underline">翻成中文</a>}
              {n.tickers.filter((t) => intel?.stocks[t]).slice(0, 5).map((t) => (
                <button key={t} onClick={() => onOpenStock(t)} aria-label={`看 ${t} 詳情`} className={`-mx-1 min-h-8 rounded px-1 font-medium hover:bg-ink-800 hover:text-white ${isCandidate(intel, t) ? 'text-emerald-400' : watchSet.has(t) ? 'text-amber-300' : 'text-fg'}`}>{t}</button>
              ))}
            </div>
          </li>
        ))}
        {!list.length && (
          <li className="py-10 text-center text-muted">
            {base.length ? '沒有符合篩選的新聞。' : { all: '目前沒有新聞。', cands: '目前沒有提到這些標的的新聞。', watch: '目前沒有提到自選股的新聞。' }[scope]}
          </li>
        )}
        {list.length > PAGE && !more && (
          <li className="py-3"><button onClick={() => setMore(true)} className="min-h-10 w-full rounded-lg border border-line text-sm text-muted hover:text-white">再顯示 {list.length - PAGE} 則</button></li>
        )}
      </ul>
      <a href="https://news.cnyes.com/news/cat/us_stock" target="_blank" rel="noreferrer" className="mt-2 flex min-h-9 items-center gap-1 text-sm text-accent hover:underline">
        看最新即時新聞（鉅亨網美股） <Icon name="external" />
      </a>
    </Panel>
  );
}
