import { useMemo, useState } from 'react';
import { candidates, fmtDay, fmtGap, isInflow, nameOf, phaseInfo, tvSymbol } from '../lib/intel.js';
import { fmtNum } from '../lib/format.js';
import { btn, Check, PageHead, Pct, Status, Tabs, Tag, WatchButton } from './ui.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';

const TOP_GROUPS = 6;
const PAGE = 15;
const SORTS = {
  gap: { cmp: (a, b) => a.gap - b.gap || b.dv - a.dv, dir: 'ascending' },
  r126: { cmp: (a, b) => b.s.r126 - a.s.r126, dir: 'descending' },
  vol: { cmp: (a, b) => b.s.vol - a.s.vol, dir: 'descending' },
};

/** Every US stock that fits the trading rule, at a record or within 5% of one (D-028, D-029). */
export default function Candidates({ intel, watch, group, views, onGroupChange, onOpenStock, onShowGroups, onShowRules, onToast }) {
  const [flow, setFlow] = useState(false);
  const [good, setGood] = useState(false);
  const [calm, setCalm] = useState(false);
  const [sort, setSort] = useState('gap');

  const pool = useMemo(() => candidates(intel, { calm }).filter((c) => (!good || c.q.good) && (!flow || isInflow(intel.industries[c.ind]))), [intel, calm, good, flow]);
  const groups = useMemo(() => {
    const n = {};
    for (const c of pool) if (intel.industries[c.ind]) n[c.ind] = (n[c.ind] ?? 0) + 1;
    const all = Object.entries(n).sort((a, b) => b[1] - a[1]);
    const top = all.slice(0, TOP_GROUPS);
    // A group chosen on the money-flow page stays visible even when it is not one of the largest.
    if (group && !top.some(([k]) => k === group)) top.push([group, n[group] ?? 0]);
    return { top, more: all.length > TOP_GROUPS, count: all.length };
  }, [pool, intel, group]);

  const list = useMemo(() => pool.filter((c) => !group || c.ind === group).sort(SORTS[sort].cmp), [pool, group, sort]);
  const at = list.filter((c) => c.s.st === 2);
  const near = list.filter((c) => c.s.st === 1);

  // TradingView imports a .txt file of exchange-prefixed symbols separated by commas.
  const download = () => {
    const url = URL.createObjectURL(new Blob([[...at, ...near].map((c) => tvSymbol(c.sym, c)).join(',')], { type: 'text/plain' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `美股標的_${intel.date}.txt` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast(`已下載 ${list.length} 檔。到 TradingView 點觀察清單的名稱，選「匯入」這個檔案。`);
  };

  return (
    <>
      <PageHead title="可交易標的" sub={`${list.length} 檔，${intel.live ? '盤中' : '收盤'}資料 ${fmtDay(intel.date)}。${intel.market.up ? '大盤條件成立，可以找買點。' : '大盤偏弱，要買最多買一半。'}`}>
        <button onClick={download} disabled={!list.length} title="下載成 TradingView 可以匯入的 .txt 檔" className={btn('primary')}>
          <Icon name="download" /> 下載清單
        </button>
      </PageHead>
      {views}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="-ml-0.5 flex min-w-0 max-w-full items-center">
          <Tabs label="族群" value={group ?? ''} onChange={(v) => onGroupChange(v || null)} options={[['', '全部族群'], ...groups.top.map(([k, n]) => [k, `${intel.industries[k].name} ${n}`])]} className="min-w-0" />
          {groups.more && <button onClick={onShowGroups} className={`${btn('quiet', true)} max-lg:hidden`}>全部 {groups.count} 個</button>}
        </div>
        <div className="flex flex-wrap gap-1">
          <Check on={flow} onChange={setFlow}>只看資金流入</Check>
          <Check on={good} onChange={setGood}>只看好公司</Check>
          <Check on={calm} onChange={setCalm}>含低波動</Check>
        </div>
      </div>

      {flow && <p className="mb-2 text-sm text-mute">資金流入：所屬族群近一個月流入，或近一週剛開始流入。這只是方向，過去的測試中，流入的族群報酬沒有穩定比較好。</p>}
      {good && <p className="mb-2 text-sm text-mute">好公司：營收年增 10% 以上、近四季有賺錢，其他財務檢查最多一項不合格。</p>}
      {calm && <p className="mb-2 text-sm text-mute">低波動：每天平均波動不到 2.5%。回測中，只收波動夠大的股票報酬比較高，所以平常不列。</p>}

      {list.length === 0 ? (
        <p className="card px-6 py-10 text-center text-mute">
          {pool.length ? '這個族群目前沒有符合條件的標的。' : good || flow ? '目前沒有標的同時符合這些條件，可以取消上面的勾選。' : '今天沒有股票符合策略條件。'}
        </p>
      ) : (
        <div className="card pb-2">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-hair text-left text-sm text-mute">
              <th scope="col" className="py-2 pl-4 pr-2 font-normal md:pl-5">標的</th>
              <th scope="col" className="hidden px-2 py-2 font-normal lg:table-cell">族群</th>
              <th scope="col" className="px-2 py-2 text-right font-normal">現價</th>
              <th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell">要站上</th>
              <SortHead id="gap" sort={sort} onSort={setSort}>還差</SortHead>
              <SortHead id="r126" sort={sort} onSort={setSort} className="hidden sm:table-cell">半年漲幅</SortHead>
              <SortHead id="vol" sort={sort} onSort={setSort} className="hidden nav:table-cell">日波動</SortHead>
              <th scope="col" className="hidden w-12 py-2 sm:table-cell"><span className="sr-only">自選</span></th>
            </tr>
          </thead>
          <Section key={`at-${group}`} title="已站上歷史新高" note={intel.live ? '盤中站上，要等今天收盤確認' : null} rows={at} {...{ intel, watch, onOpenStock }} />
          <Section key={`near-${group}`} title="快到新高" note="離歷史最高收盤 5% 以內" rows={near} {...{ intel, watch, onOpenStock }} />
        </table>
        </div>
      )}

      <div className="mt-4 max-w-[70ch] space-y-1 text-sm text-mute">
        <p>名單條件和 TradingView 腳本相同：高於 200 日均線、半年漲得比 SPY 多、接近或站上歷史最高收盤。收盤創新高，隔天開盤才買，停利和停損看<button onClick={onShowRules} className="font-medium text-ink underline decoration-edge underline-offset-4 hover:decoration-ink">買賣規則</button>。</p>
        <p>過去二十年，離新高 5% 以內的這類股票，六到八成在 20 個交易日內創了新高，但創新高不代表會賺錢。這是條件篩選，不是買賣建議。</p>
      </div>
    </>
  );
}

function SortHead({ id, sort, onSort, className = '', children }) {
  const on = sort === id;
  return (
    <th scope="col" aria-sort={on ? SORTS[id].dir : 'none'} className={`py-1 text-right font-normal ${className}`}>
      <button onClick={() => onSort(id)} className={`inline-flex min-h-9 items-center gap-0.5 whitespace-nowrap rounded-full px-2 ${on ? 'text-ink' : 'hover:text-ink'}`}>
        {children}
        <Icon name="chevron" className={`h-4 w-4 ${on ? '' : 'opacity-40'} ${on && SORTS[id].dir === 'ascending' ? 'rotate-180' : ''}`} />
      </button>
    </th>
  );
}

function Section({ title, note, rows, intel, watch, onOpenStock }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, PAGE);
  return (
    <tbody>
      <tr>
        <th scope="rowgroup" colSpan={8} className="px-4 pb-2 pt-5 text-left font-medium md:px-5">
          {title} <span className="num font-normal text-mute">{rows.length}</span>
          {note && <span className="ml-2 text-sm font-normal text-mute">{note}</span>}
        </th>
      </tr>
      {shown.map((c) => {
        const ind = intel.industries[c.ind];
        return (
          <tr key={c.sym} onClick={() => onOpenStock(c.sym)} className="cursor-pointer border-t border-hair align-middle transition-colors hover:bg-sec">
            <td className="w-[58%] max-w-0 py-2.5 pl-4 pr-2 sm:w-[36%] md:pl-5">
              <span className="flex items-center gap-3">
              <Logo sym={c.sym} className="max-sm:h-8 max-sm:w-8" />
              <span className="min-w-0 flex-1">
              <span className="sm:flex sm:items-baseline sm:gap-2">
                <button onClick={(e) => { e.stopPropagation(); onOpenStock(c.sym); }} className="font-medium">{c.sym}</button>
                <span className="block truncate text-sm text-mute">{nameOf(c)}</span>
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-1 empty:hidden">
                {c.s.isNew && <Tag color="#1a9e4b">剛站上</Tag>}
                {c.er && <Tag color="#c98a00">{fmtDay(c.er.d)} 財報</Tag>}
                {c.q.good && <Tag>好公司</Tag>}
                <span className="truncate text-xs text-mute lg:hidden">{ind?.name}</span>
              </span>
              </span>
              </span>
            </td>
            <td className="hidden px-2 py-2.5 text-sm lg:table-cell">
              <span className="block">{ind?.name ?? '未分類'}</span>
              {ind && <Status color={phaseInfo(ind).color} className="text-xs text-mute">{phaseInfo(ind).label}</Status>}
            </td>
            <td className="num px-2 py-2.5 text-right">
              {fmtNum(c.price)}
              <Pct value={c.r1} digits={1} className="block text-sm" />
            </td>
            <td className="num hidden px-2 py-2.5 text-right sm:table-cell">{fmtNum(c.s.rec)}</td>
            <td className="num whitespace-nowrap px-2 py-2.5 text-right max-sm:pr-4">
              {c.gap === 0 ? <Status color="#1a9e4b" className="text-sm">已站上</Status> : <span className="font-medium">{fmtGap(c.gap)}</span>}
              <span className="block text-sm text-mute sm:hidden">{fmtNum(c.s.rec)}</span>
            </td>
            <td className="hidden px-2 py-2.5 text-right sm:table-cell"><Pct value={c.s.r126} digits={0} /></td>
            <td className="num hidden px-2 py-2.5 text-right nav:table-cell">{(c.s.vol * 100).toFixed(1)}%</td>
            <td className="hidden py-2 pr-2 text-right sm:table-cell"><WatchButton sym={c.sym} watch={watch} /></td>
          </tr>
        );
      })}
      {rows.length > PAGE && (
        <tr>
          <td colSpan={8} className="border-t border-hair px-4 py-3 md:px-5">
            <button onClick={() => setAll((v) => !v)} className={btn('onCard', true)}>
              {all ? '收合' : `顯示全部 ${rows.length} 檔`}
            </button>
          </td>
        </tr>
      )}
    </tbody>
  );
}
