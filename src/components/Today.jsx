import { useMemo, useState } from 'react';
import { candidates, fmtDay, fmtGap, isInflow, nameOf, phaseInfo, phaseKey } from '../lib/intel.js';
import { daysUntil, inDays, nextBig, taiwanTime } from '../lib/agenda.js';
import { fmtNum, marketStatus } from '../lib/format.js';
import { btn, PageHead, Status, Tabs, WatchButton } from './ui.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';
import MarketGate from './MarketGate.jsx';
import MoneyCard from './MoneyCard.jsx';

const SHOW = 9;

/** Home, top to bottom: may I buy, where the money is, which stocks to consider. Charts, news and dates have their own pages (V7, D-043, D-050). */
export default function Today({ intel, watch, updated, etfs, onOpenStock, onOpenGroup, onTab, onSearch }) {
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
      {intel ? (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div className="grid gap-4 lg:col-span-2 nav:grid-cols-[minmax(0,1fr)_320px]">
            <MarketGate intel={intel} onTab={onTab} />
            <NextRelease onTab={onTab} />
          </div>
          <Picks {...{ intel, watch, etfs, onOpenStock, onTab }} />
          <MoneyCard {...{ intel, watch, onOpenStock, onOpenGroup, onTab }} />
        </div>
      ) : (
        <p className="card px-6 py-10 text-center text-mute">目前沒有全市場資料，所以看不到資金流向和標的。下次自動更新成功後會恢復。</p>
      )}
    </>
  );
}

/** One line of the calendar; the rest is on its own page. */
function NextRelease({ onTab }) {
  const e = nextBig();
  if (!e) return null;
  return (
    <a href="#calendar" onClick={(ev) => { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); onTab('calendar'); }} className="flex items-center gap-4 rounded-2xl bg-ink px-5 py-4 text-white transition-colors hover:bg-[#24292e] md:px-6">
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-white/70">下一個重要數據，{inDays(daysUntil(e.date))}</span>
        <span className="block text-lg font-medium">{e.title}</span>
        <span className="num block text-sm text-white/70">{fmtDay(e.date)} 台灣{taiwanTime(e.date, e.time)}</span>
      </span>
      <Icon name="arrow" className="h-5 w-5" />
    </a>
  );
}

function Picks({ intel, watch, etfs, onOpenStock, onTab }) {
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
      <p className="mt-2 text-mute">{up ? '大盤條件成立。收盤創歷史新高的，隔天開盤照腳本買。' : '大盤還沒站回均線。收盤創歷史新高的，要買最多買一半。'}</p>
      <Tabs minor label="篩選標的" value={kind.k} onChange={setFilter} options={kinds.map((x) => [x.k, `${x.label} ${x.n}`])} className="-ml-1 mb-1 mt-3 flex-wrap [&>button]:px-3.5" />
      {list.length ? (
        <ul>
          {list.slice(0, SHOW).map((c) => {
            const ind = intel.industries[c.ind];
            const at = c.s.st === 2;
            return (
              <li key={c.sym} onClick={() => onOpenStock(c.sym)} className="group flex cursor-pointer items-center gap-3 border-hair py-2 not-first:border-t">
                <Logo sym={c.sym} />
                <span className="min-w-0 flex-1">
                  <button onClick={(e) => { e.stopPropagation(); onOpenStock(c.sym); }} className="block max-w-full truncate text-left font-medium underline-offset-4 group-hover:underline">{c.sym}<span className="ml-2 font-normal text-mute">{nameOf(c)}</span></button>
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
      {etfs?.length > 0 && (
        <div className="mt-2 flex items-center justify-between gap-3 border-t border-hair pt-3">
          <p className="min-w-0 text-sm text-mute">目前比較強的 ETF：{etfs.slice(0, 3).map((e) => `${e.name} ${e.ticker}`).join('、')}</p>
          <button onClick={() => onTab('etf')} className={`${btn('quiet', true)} -mr-4`}>看 ETF</button>
        </div>
      )}
    </section>
  );
}
