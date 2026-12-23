import { useMemo, useState } from 'react';
import { groupByTicker } from '../config/universe.js';
import { timeAgo } from '../lib/format.js';
import { newsMatchesWatchlist } from '../lib/watchlist.js';
import { isCandidate, translateUrl } from '../lib/intel.js';
import { btn, PageHead, Status, Tabs } from './ui.jsx';
import Icon from './Icon.jsx';

export const CATEGORIES = [
  { key: 'all', label: '全部' },
  { key: 'macro', label: '大盤與總經', color: '#7c5cd6' },
  { key: 'movers', label: '個股', color: '#d9730d' },
  { key: 'earnings', label: '財報', color: '#2f7de1' },
  { key: 'sector', label: '板塊', color: '#16a085' },
];
const catMeta = Object.fromEntries(CATEGORIES.map((c) => [c.key, c]));
const PAGE = 40;
const dayOf = (iso) => new Date(iso).toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric', weekday: 'short' });
const clock = (iso) => new Date(iso).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });
/** Consecutive stories of the same day, newest first. */
function byDay(list) {
  const today = dayOf(Date.now());
  const yesterday = dayOf(Date.now() - 86400000);
  const out = [];
  for (const n of list) {
    const d = dayOf(n.time);
    if (out.at(-1)?.d !== d) out.push({ d, title: d === today ? '今天' : d === yesterday ? '昨天' : d, items: [] });
    out.at(-1).items.push(n);
  }
  return out;
}

/**
 * scope: 'all' | 'cands' | 'watch'. The scope and the sector filter are shared with the rest of the dashboard.
 * Newest first. Stories about candidates and watched stocks have their own tab instead of a hidden ranking (D-031).
 */
export default function NewsFeed({ news, intel, scope, onScopeChange, sector, onSectorChange, watchSet, updated, onOpenStock, isMock }) {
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
    <>
      <PageHead title="新聞時事" sub={isMock ? '模擬新聞' : updated ? `${timeAgo(updated)}更新，點標題看原文。` : undefined}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜尋標題或代號…"
          aria-label="搜尋新聞"
          type="search"
          name="news-search"
          autoComplete="off"
          spellCheck={false}
          className="min-h-11 w-full rounded-full border border-edge bg-canvas px-5 focus:border-ink sm:w-80"
        />
      </PageHead>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Tabs
          label="新聞範圍"
          value={scope}
          onChange={(v) => { onScopeChange(v); setCat('all'); }}
          options={[['all', '全部'], ['cands', `標的 ${inScope.cands.length}`], ['watch', `自選股 ${inScope.watch.length}`]]}
          className="-ml-0.5"
        />
        <Tabs minor label="新聞分類" value={cat} onChange={setCat} options={CATEGORIES.map((c) => [c.key, c.key === 'all' ? '全部分類' : c.label])} className="max-w-full" />
      </div>

      {sector && (
        <div className="mb-3 flex w-fit items-center gap-2 rounded-full bg-sec pl-4 pr-1 text-sm">
          <span>只看板塊：<b>{groupByTicker[sector]?.name ?? sector}</b></span>
          <button onClick={() => onSectorChange(null)} className={btn('quiet', true)}><Icon name="cross" /> 清除</button>
        </div>
      )}

      {byDay(shown).map((g) => (
      <section key={g.d} className="mb-6">
      <h2 className="mb-2 font-medium">{g.title}</h2>
      <ul className="card divide-y divide-hair px-4 py-1 md:px-5">
        {g.items.map((n) => (
          <li key={n.id} className="gap-4 py-3 md:grid md:grid-cols-[52px_minmax(0,1fr)]">
            <time dateTime={n.time} className="num hidden text-sm leading-6 text-mute md:block">{clock(n.time)}</time>
            <div className="min-w-0">
            <p>
              {n.url ? <a href={n.url} target="_blank" rel="noreferrer" lang={n.lang === 'en' ? 'en' : undefined} className="underline-offset-4 hover:underline">{n.title}</a> : n.title}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 text-sm text-mute">
              <Status color={catMeta[n.category]?.color}>{catMeta[n.category]?.label}</Status>
              <span className="md:hidden">{timeAgo(n.time)}</span>
              <span className="truncate">{n.source}</span>
              {n.lang === 'en' && <a href={translateUrl(n.title)} target="_blank" rel="noreferrer" className="text-ink underline decoration-edge underline-offset-4 hover:decoration-ink">翻成中文</a>}
              {n.tickers.filter((t) => intel?.stocks[t]).slice(0, 5).map((t) => (
                <button key={t} onClick={() => onOpenStock(t)} aria-label={`看 ${t} 詳情`} className="-mx-1.5 inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-medium text-ink transition-colors hover:bg-sec2">
                  {isCandidate(intel, t) && <span className="h-1.5 w-1.5 rounded-full bg-[#1a9e4b]" />}{t}{isCandidate(intel, t) && <span className="font-normal text-mute">標的</span>}{watchSet.has(t) && <Icon name="star" filled className="h-3 w-3" />}
                </button>
              ))}
            </div>
            </div>
          </li>
        ))}
      </ul>
      </section>
      ))}
        {!list.length && (
          <p className="card px-6 py-10 text-center text-mute">
            {base.length ? '沒有符合篩選的新聞。' : { all: '目前沒有新聞。', cands: '目前沒有提到這些標的的新聞。', watch: '目前沒有提到自選股的新聞。' }[scope]}
          </p>
        )}
      <div className="mt-3 flex flex-wrap gap-2">
        {list.length > PAGE && !more && <button onClick={() => setMore(true)} className={btn()}>再顯示 {list.length - PAGE} 則</button>}
        <a href="https://news.cnyes.com/news/cat/us_stock" target="_blank" rel="noreferrer" className={btn()}>鉅亨網即時新聞 <Icon name="external" /></a>
      </div>
    </>
  );
}
