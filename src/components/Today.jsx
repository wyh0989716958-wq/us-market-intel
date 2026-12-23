import { useMemo, useState } from 'react';
import { candidates, fmtDay, fmtGap, groupRows, isCandidate } from '../lib/intel.js';
import { marketStatus, timeAgo } from '../lib/format.js';
import { marketDays } from '../config/calendar.js';
import { btn, Facts, Head, PageHead, Pct, Tabs, WatchButton } from './ui.jsx';
import Icon from './Icon.jsx';
import MarketGate from './MarketGate.jsx';

const SHOW = 12;
const SESSION = { pre: '開盤前公布財報', post: '收盤後公布財報' };
const WEEKDAY = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

/** Home: may I buy today, which stocks to look at first, and what is coming up. */
export default function Today({ intel, analysis, news, watch, updated, onOpenStock, onSelect, onTab, onSearch }) {
  const now = new Date();
  const title = now.toLocaleDateString('zh-TW', { month: 'long', day: 'numeric', weekday: 'long' }).replace(/^(\d+)月(\d+)日\s*(.+)$/, '$1 月 $2 日，$3');
  return (
    <>
      <PageHead hero title={title} sub={`美股${marketStatus().label}。${updated}`}>
        <button onClick={onSearch} className="hidden min-h-11 items-center gap-2.5 rounded-full border border-edge pl-4 pr-3 text-sm text-mute transition-colors hover:bg-surface md:flex">
          <Icon name="search" className="h-5 w-5" /> 找股票或族群 <kbd className="ml-3 rounded-md bg-sec px-2 font-sans text-xs">Ctrl K</kbd>
        </button>
        <button onClick={() => onTab('rules')} className={`${btn('primary')} max-md:hidden`}>看買賣規則</button>
      </PageHead>
      <Facts className="mb-5" items={analysis.indices.map((i) => [i.name, <Pct key={i.ticker} value={i.chg} />])} />
      {intel && <MarketGate intel={intel} />}
      <div className="mt-8 grid items-start gap-x-6 gap-y-10 lg:grid-cols-[minmax(0,1fr)_300px] nav:grid-cols-[minmax(0,1fr)_340px]">
        {intel ? <LookFirst {...{ intel, watch, onOpenStock, onTab }} /> : <p className="card px-6 py-10 text-center text-mute">目前沒有全市場資料，所以列不出標的。下次自動更新成功後會恢復。</p>}
        <div className="grid min-w-0 gap-9">
          {intel && <Agenda {...{ intel, watch, onOpenStock }} />}
          <Headlines {...{ news, onTab }} />
          {intel && <TopGroups {...{ intel, watch, onTab }} />}
        </div>
      </div>
    </>
  );
}

function LookFirst({ intel, watch, onOpenStock, onTab }) {
  const [filter, setFilter] = useState('all');
  const pool = useMemo(
    () => candidates(intel).sort((a, b) => (b.s.isNew ? 1 : 0) - (a.s.isNew ? 1 : 0) || b.s.st - a.s.st || a.gap - b.gap || b.dv - a.dv),
    [intel],
  );
  const kinds = [
    ['all', '全部', () => true],
    ['new', '剛站上', (c) => c.s.isNew],
    ['at', '已站上', (c) => c.s.st === 2],
    ['near', '快到新高', (c) => c.s.st === 1],
    ['good', '好公司', (c) => c.q.good],
    ['er', '快公布財報', (c) => c.er],
    ['watch', '自選股', (c) => watch.set.has(c.sym)],
  ].map(([k, label, test]) => ({ k, label, test, n: pool.filter(test).length })).filter((x) => x.k === 'all' || x.n);
  const kind = kinds.find((x) => x.k === filter) ?? kinds[0];
  const list = pool.filter(kind.test);

  return (
    <section className="min-w-0">
      <Head title="先看這些標的" className="mb-1!" />
      <Tabs minor label="篩選標的" value={kind.k} onChange={setFilter} options={kinds.map((x) => [x.k, `${x.label} ${x.n}`])} className="-ml-1 mb-2" />
      {list.length ? (
        <ul className="card px-4 py-1 md:px-5">
          {list.slice(0, SHOW).map((c) => (
            <li key={c.sym} onClick={() => onOpenStock(c.sym)} className="group flex cursor-pointer items-center gap-3 border-hair py-3 not-first:border-t md:gap-4">
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sec2">
                <Icon name={c.s.st === 2 ? 'check' : 'up'} className="h-5 w-5" />
                {c.s.isNew && <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface bg-[#1a9e4b]" />}
              </span>
              <span className="min-w-0 flex-1">
                <button onClick={(e) => { e.stopPropagation(); onOpenStock(c.sym); }} className="max-w-full truncate text-left font-medium underline-offset-4 group-hover:underline">{c.sym}<span className="ml-2 font-normal text-mute">{c.name}</span></button>
                <span className="block truncate text-sm text-mute">
                  <span className="mr-2 text-ink">{c.s.isNew ? '剛站上' : c.s.st === 2 ? '已站上' : `還差 ${fmtGap(c.gap)}`}</span>
                  {intel.industries[c.ind]?.name ?? '未分類'}{c.er && `，${fmtDay(c.er.d)} 財報`}
                </span>
              </span>
              <span className="num text-right">
                {c.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                <Pct value={c.r1} digits={1} className="block text-sm" />
              </span>
              <WatchButton sym={c.sym} watch={watch} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="card px-6 py-10 text-center text-mute">今天沒有股票符合策略條件。</p>
      )}
      <button onClick={() => onTab('cands')} className={`${btn()} mt-3`}>看全部 {pool.length} 檔</button>
    </section>
  );
}

/** Earnings of listed stocks, plus the days the US market is shut or closes early. */
function Agenda({ intel, watch, onOpenStock }) {
  const days = useMemo(() => {
    const by = {};
    for (const x of marketDays(intel.date, 14)) (by[x.date] ??= []).push(x);
    for (const [sym, x] of Object.entries(intel.stocks)) if (x.er && x.er.d >= intel.date) (by[x.er.d] ??= []).push({ sym, ...x });
    return Object.entries(by).sort(([a], [b]) => a.localeCompare(b)).map(([d, list]) => [d, list.sort((a, b) => (a.sym ? 1 : 0) - (b.sym ? 1 : 0) || b.cap - a.cap)]);
  }, [intel]);

  return (
    <section>
      <Head title="接下來兩週" note="美東日期" />
      {days.length === 0 && <p className="text-sm text-mute">兩週內沒有收錄到財報和休市日。</p>}
      <ul>
        {days.slice(0, 6).map(([d, list]) => (
          <li key={d} className="grid grid-cols-[60px_minmax(0,1fr)] gap-2 border-hair py-3 not-first:border-t first:pt-0">
            <time dateTime={d}>
              <span className="num block text-xl font-medium leading-7">{Number(d.slice(8))}</span>
              <span className="whitespace-nowrap text-xs text-mute">{d.slice(5, 7) !== intel.date.slice(5, 7) && `${Number(d.slice(5, 7))} 月 `}{WEEKDAY[new Date(`${d}T12:00:00Z`).getUTCDay()]}</span>
            </time>
            <ul className="min-w-0">
              {list.slice(0, 3).map((x) => x.sym ? (
                <li key={x.sym}>
                  <button onClick={() => onOpenStock(x.sym)} className="-mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-0.5 text-left transition-colors hover:bg-sec">
                    <span className="block truncate"><span className="font-medium">{x.sym}</span> <span className="text-mute">{x.name}</span></span>
                    <span className="block text-sm text-mute">{SESSION[x.er.t] ?? '公布財報'}{isCandidate(intel, x.sym) ? '，在標的名單' : watch.set.has(x.sym) ? '，在自選股' : ''}</span>
                  </button>
                </li>
              ) : (
                <li key={x.name} className="py-0.5"><span className="block font-medium">{x.title}</span><span className="block text-sm text-mute">{x.note}</span></li>
              ))}
              {list.length > 3 && <li className="pt-0.5 text-sm text-mute">還有 {list.length - 3} 檔</li>}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Headlines({ news, onTab }) {
  const list = news.filter((n) => n.lang !== 'en').slice(0, 5);
  return (
    <section>
      <Head title="最新新聞"><button onClick={() => onTab('news')} className={`${btn('quiet', true)} -mr-4`}>全部新聞</button></Head>
      <ul>
        {list.map((n) => (
          <li key={n.id} className="border-hair py-2.5 not-first:border-t first:pt-0">
            <a href={n.url} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">{n.title}</a>
            <span className="block text-sm text-mute">{timeAgo(n.time)}，{n.source}</span>
          </li>
        ))}
        {!list.length && <li className="text-sm text-mute">目前沒有新聞。</li>}
      </ul>
    </section>
  );
}

function TopGroups({ intel, watch, onTab }) {
  const rows = useMemo(() => groupRows(intel, watch.set).filter((r) => r.cands.length).sort((a, b) => b.cands.length - a.cands.length || b.at - a.at).slice(0, 5), [intel, watch.set]);
  return (
    <section>
      <Head title="標的最多的族群"><button onClick={() => onTab('groups')} className={`${btn('quiet', true)} -mr-4`}>全部族群</button></Head>
      <ul>
        {rows.map((r) => (
          <li key={r.key} className="flex items-baseline justify-between gap-4 border-hair py-2 not-first:border-t first:pt-0">
            <span className="truncate">{r.name}</span>
            <span className="num shrink-0 font-medium">{r.cands.length} 檔</span>
          </li>
        ))}
        {!rows.length && <li className="text-sm text-mute">目前沒有族群有標的。</li>}
      </ul>
    </section>
  );
}
