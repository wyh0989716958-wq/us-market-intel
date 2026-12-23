import { useMemo, useState } from 'react';
import { STATES, candidates, fmtDay, tvSymbol } from '../lib/intel.js';
import { fmtNum } from '../lib/format.js';
import { Chip, Panel, Pct, Tag, WatchButton } from './ui.jsx';
import Icon from './Icon.jsx';

const TOP_GROUPS = 6;
const PAGE = 15;
const SORTS = {
  gap: { cmp: (a, b) => a.gap - b.gap || b.dv - a.dv, dir: 'ascending' },
  r126: { cmp: (a, b) => b.s.r126 - a.s.r126, dir: 'descending' },
  vol: { cmp: (a, b) => b.s.vol - a.s.vol, dir: 'descending' },
};

/** V5 home: every US stock that fits the trading rule, at a record or within 5% of one (D-028, D-029). */
export default function Candidates({ intel, watch, group, onGroupChange, onOpenStock, onShowGroups, onToast }) {
  const [good, setGood] = useState(false);
  const [calm, setCalm] = useState(false);
  const [sort, setSort] = useState('gap');

  const pool = useMemo(() => candidates(intel, { calm }).filter((c) => !good || c.q.good), [intel, calm, good]);
  const groups = useMemo(() => {
    const n = {};
    for (const c of pool) if (intel.industries[c.ind]) n[c.ind] = (n[c.ind] ?? 0) + 1;
    const all = Object.entries(n).sort((a, b) => b[1] - a[1]);
    const top = all.slice(0, TOP_GROUPS);
    // A group chosen on the groups page stays visible even when it is not one of the largest.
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
    <Panel
      title="可交易標的"
      sub={`${list.length} 檔，${intel.live ? '盤中' : '收盤'}資料 ${fmtDay(intel.date)}`}
      actions={
        <>
          <Chip on={good} onClick={() => setGood((v) => !v)}>只看好公司</Chip>
          <Chip on={calm} onClick={() => setCalm((v) => !v)}>含低波動</Chip>
          <button onClick={download} disabled={!list.length} title="下載成 TradingView 可以匯入的 .txt 檔" className="flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-muted hover:border-line-strong hover:text-white disabled:opacity-50">
            <Icon name="download" /> 下載清單
          </button>
        </>
      }
    >
      <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 py-0.5">
        <Chip on={!group} onClick={() => onGroupChange(null)}>全部族群</Chip>
        {groups.top.map(([k, n], i) => (
          <Chip key={k} on={group === k} className={i > 2 && i < TOP_GROUPS ? 'lg:hidden xl:inline-block' : ''} onClick={() => onGroupChange(group === k ? null : k)}>
            {intel.industries[k].name} <span className="num text-muted">{n}</span>
          </Chip>
        ))}
        {groups.more && (
          <button onClick={onShowGroups} className="flex min-h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 text-sm text-accent hover:underline">
            全部 {groups.count} 個族群 <Icon name="arrow" />
          </button>
        )}
      </div>

      {good && <p className="mb-2 text-sm text-muted">好公司：營收年增 10% 以上、近四季有賺錢，其他財務檢查最多一項不合格。</p>}
      {calm && <p className="mb-2 text-sm text-muted">低波動：每天平均波動不到 2.5%。回測中，只收波動夠大的股票報酬比較高，所以平常不列。</p>}

      {list.length === 0 ? (
        <p className="py-8 text-center text-muted">
          {pool.length ? '這個族群目前沒有符合條件的標的。' : good ? '目前沒有好公司同時符合策略條件，可以關掉「只看好公司」。' : '今天沒有股票符合策略條件。'}
        </p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-line-strong text-left text-sm text-muted">
              <th scope="col" className="py-2 pr-2 font-normal">標的</th>
              <th scope="col" className="hidden px-2 py-2 font-normal md:table-cell lg:max-[1120px]:hidden">族群</th>
              <th scope="col" className="px-2 py-2 text-right font-normal">現價</th>
              <th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell">要站上</th>
              <SortHead id="gap" sort={sort} onSort={setSort}>還差</SortHead>
              <SortHead id="r126" sort={sort} onSort={setSort} className="hidden sm:table-cell">半年漲幅</SortHead>
              <SortHead id="vol" sort={sort} onSort={setSort} className="hidden xl:table-cell">日波動</SortHead>
              <th scope="col" className="w-10 py-2"><span className="sr-only">自選</span></th>
            </tr>
          </thead>
          <Section key={`at-${group}`} title="已站上歷史新高" note={intel.live ? '盤中站上，要等 1 小時收盤確認' : null} rows={at} {...{ intel, watch, onOpenStock }} />
          <Section key={`near-${group}`} title="快到新高" note="離歷史最高收盤 5% 以內" rows={near} {...{ intel, watch, onOpenStock }} />
        </table>
      )}

      <div className="mt-3 max-w-[75ch] space-y-1 text-sm leading-relaxed text-muted">
        <p>名單條件和 TradingView 腳本相同：高於 200 日均線、半年漲得比 SPY 多、接近或站上歷史最高收盤。買進要等 1 小時收盤站上，停損看腳本。</p>
        <p>過去二十年，離新高 5% 以內的這類股票，六到八成在 20 個交易日內創了新高，但創新高不代表會賺錢。這是條件篩選，不是買賣建議。</p>
      </div>
    </Panel>
  );
}

function SortHead({ id, sort, onSort, className = '', children }) {
  const on = sort === id;
  return (
    <th scope="col" aria-sort={on ? SORTS[id].dir : 'none'} className={`py-1 text-right font-normal ${className}`}>
      <button onClick={() => onSort(id)} className={`inline-flex min-h-9 items-center gap-0.5 whitespace-nowrap rounded px-2 ${on ? 'text-white' : 'hover:text-fg'}`}>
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
        <th scope="rowgroup" colSpan={8} className="pb-1.5 pt-4 text-left font-semibold text-white">
          {title} <span className="num font-normal text-muted">{rows.length}</span>
          {note && <span className="ml-2 text-sm font-normal text-muted">{note}</span>}
        </th>
      </tr>
      {shown.map((c) => {
        const ind = intel.industries[c.ind];
        return (
          <tr key={c.sym} onClick={() => onOpenStock(c.sym)} className="cursor-pointer border-t border-line/70 align-middle hover:bg-ink-850">
            <td className="w-[46%] max-w-0 py-2 pr-2 sm:w-[34%]">
              <span className="sm:flex sm:items-baseline sm:gap-2">
                <button onClick={(e) => { e.stopPropagation(); onOpenStock(c.sym); }} className="font-semibold text-white">{c.sym}</button>
                <span className="block truncate text-sm text-muted">{c.name}</span>
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-1 empty:hidden">
                {c.s.isNew && <Tag color="#22c55e">剛站上</Tag>}
                {c.er && <Tag color="#fbbf24">{fmtDay(c.er.d)} 財報</Tag>}
                {c.q.good && <Tag color="#c9d1d9">好公司</Tag>}
                <span className="truncate text-xs text-muted md:hidden lg:max-[1120px]:inline">{ind?.name}</span>
              </span>
            </td>
            <td className="hidden px-2 py-2 text-sm md:table-cell lg:max-[1120px]:hidden">
              <span className="block text-fg">{ind?.name ?? '未分類'}</span>
              {ind && <span className="block text-xs" style={{ color: STATES[ind.state].color }}>{STATES[ind.state].label}</span>}
            </td>
            <td className="num px-2 py-2 text-right text-fg">
              {fmtNum(c.price)}
              <Pct value={c.r1} digits={1} className="block text-xs" />
            </td>
            <td className="num hidden px-2 py-2 text-right text-fg sm:table-cell">{fmtNum(c.s.rec)}</td>
            <td className="num whitespace-nowrap px-2 py-2 text-right">
              {c.gap === 0 ? <span className="font-sans text-sm text-emerald-400">已站上</span> : <span className="text-white">{(c.gap * 100).toFixed(1)}%</span>}
              <span className="block text-xs text-muted sm:hidden">{fmtNum(c.s.rec)}</span>
            </td>
            <td className="hidden px-2 py-2 text-right sm:table-cell"><Pct value={c.s.r126} digits={0} /></td>
            <td className="num hidden px-2 py-2 text-right text-fg xl:table-cell">{(c.s.vol * 100).toFixed(1)}%</td>
            <td className="py-2 text-right"><WatchButton sym={c.sym} watch={watch} /></td>
          </tr>
        );
      })}
      {rows.length > PAGE && (
        <tr>
          <td colSpan={8} className="pt-2">
            <button onClick={() => setAll((v) => !v)} className="min-h-10 w-full rounded-lg border border-line text-sm text-muted hover:border-line-strong hover:text-white">
              {all ? '收合' : `顯示全部 ${rows.length} 檔`}
            </button>
          </td>
        </tr>
      )}
    </tbody>
  );
}
