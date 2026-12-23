import { useMemo, useState } from 'react';
import { candidates, fmtDay, fmtGap, isCandidate, isInflow, phaseInfo, phaseKey } from '../lib/intel.js';
import { fmtNum, marketStatus, timeAgo } from '../lib/format.js';
import { marketDays } from '../config/calendar.js';
import { btn, Facts, Head, PageHead, Pct, Status, Tabs, WatchButton } from './ui.jsx';
import Icon from './Icon.jsx';
import { CATEGORIES } from './NewsFeed.jsx';
import MarketGate from './MarketGate.jsx';
import MoneyCard from './MoneyCard.jsx';

const SHOW = 9;
const SESSION = { pre: '開盤前公布財報', post: '收盤後公布財報' };
const WEEKDAY = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

/** Home answers two questions side by side: where the money is, and which stocks to consider (V7, D-043). */
export default function Today({ intel, analysis, news, watch, updated, onOpenStock, onOpenGroup, onTab, onSearch }) {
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
      {intel ? (
        <>
          <MarketGate intel={intel} onTab={onTab} />
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
            <MoneyCard {...{ intel, watch, onOpenStock, onOpenGroup, onTab }} />
            <Picks {...{ intel, watch, onOpenStock, onTab }} />
          </div>
        </>
      ) : (
        <p className="card px-6 py-10 text-center text-mute">目前沒有全市場資料，所以看不到資金流向和標的。下次自動更新成功後會恢復。</p>
      )}
      <div className="mt-10 grid items-start gap-x-10 gap-y-10 lg:grid-cols-2">
        <Headlines {...{ news, intel, onTab }} />
        {intel && <Agenda {...{ intel, watch, onOpenStock }} />}
      </div>
    </>
  );
}

function Picks({ intel, watch, onOpenStock, onTab }) {
  const [filter, setFilter] = useState('all');
  const pool = useMemo(
    () => candidates(intel).sort((a, b) => (b.s.isNew ? 1 : 0) - (a.s.isNew ? 1 : 0) || b.s.st - a.s.st || a.gap - b.gap || b.dv - a.dv),
    [intel],
  );
  const kinds = [
    ['all', '全部', () => true],
    ['flow', '資金流入', (c) => isInflow(intel.industries[c.ind])],
    ['at', '已站上', (c) => c.s.st === 2],
    ['good', '好公司', (c) => c.q.good],
    ['watch', '自選股', (c) => watch.set.has(c.sym)],
  ].map(([k, label, test]) => ({ k, label, test, n: pool.filter(test).length })).filter((x) => x.k === 'all' || x.n);
  const kind = kinds.find((x) => x.k === filter) ?? kinds[0];
  const list = pool.filter(kind.test);

  const up = intel.market.up;

  return (
    <section className="card min-w-0 p-5 md:p-6" aria-labelledby="picks-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="picks-title" className="text-xl font-medium">{up ? '可以考慮進場的標的' : '可以考慮的標的'}</h2>
        <button onClick={() => onTab('cands')} className={`${btn('quiet', true)} -mr-4`}>看全部 {pool.length} 檔</button>
      </div>
      <p className="mt-2 text-mute">{up ? '大盤條件成立。等 1 小時收盤站上歷史新高，再照腳本買。' : '大盤還沒站回均線，先放進觀察，現在都還不能買。'}</p>
      <Tabs minor label="篩選標的" value={kind.k} onChange={setFilter} options={kinds.map((x) => [x.k, `${x.label} ${x.n}`])} className="-ml-1 mb-1 mt-3 flex-wrap [&>button]:px-3.5" />
      {list.length ? (
        <ul>
          {list.slice(0, SHOW).map((c) => {
            const ind = intel.industries[c.ind];
            const at = c.s.st === 2;
            return (
              <li key={c.sym} onClick={() => onOpenStock(c.sym)} className="group flex cursor-pointer items-center gap-3 border-hair py-2 not-first:border-t">
                <span className="min-w-0 flex-1">
                  <button onClick={(e) => { e.stopPropagation(); onOpenStock(c.sym); }} className="block max-w-full truncate text-left font-medium underline-offset-4 group-hover:underline">{c.sym}<span className="ml-2 font-normal text-mute">{c.name}</span></button>
                  <span className="flex min-w-0 gap-2.5 text-sm text-mute">
                    <span className="truncate">{ind?.name ?? '未分類'}</span>
                    {ind && phaseKey(ind) !== 'neutral' && <Status color={phaseInfo(ind).color}>{phaseInfo(ind).label}</Status>}
                    {c.er && <Status color="#c98a00" className="max-nav:hidden">{fmtDay(c.er.d)} 財報</Status>}
                  </span>
                </span>
                <span className="num shrink-0 text-right">
                  {fmtNum(c.price)}
                  <span className="block text-sm"><Status color={at ? '#1a9e4b' : '#2f7de1'}>{c.s.isNew ? '剛站上' : at ? '已站上' : `差 ${fmtGap(c.gap)}`}</Status></span>
                </span>
                <WatchButton sym={c.sym} watch={watch} />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-10 text-center text-mute">今天沒有股票符合策略條件。</p>
      )}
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

/** Half market, half stocks: by time alone, columns about AI push rates and inflation off the list. */
function Headlines({ news, intel, onTab }) {
  const zh = news.filter((n) => n.lang !== 'en');
  const macro = zh.filter((n) => n.category === 'macro').slice(0, 3);
  const stocks = zh.filter((n) => n.category !== 'macro' && (!intel || n.tickers.some((t) => intel.stocks[t]))).slice(0, 3);
  const list = [...macro, ...stocks].sort((a, b) => b.time.localeCompare(a.time));
  return (
    <section>
      <Head title="最新新聞"><button onClick={() => onTab('news')} className={`${btn('quiet', true)} -mr-4`}>全部新聞</button></Head>
      <ul>
        {list.map((n) => {
          const cat = CATEGORIES.find((c) => c.key === n.category);
          return (
            <li key={n.id} className="border-hair py-2.5 not-first:border-t first:pt-0">
              <a href={n.url} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">{n.title}</a>
              <span className="mt-0.5 flex gap-3 text-sm text-mute">{cat && <Status color={cat.color}>{cat.label}</Status>}{timeAgo(n.time)}，{n.source}</span>
            </li>
          );
        })}
        {!list.length && <li className="text-sm text-mute">目前沒有新聞。</li>}
      </ul>
    </section>
  );
}
