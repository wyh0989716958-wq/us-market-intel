import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { REACH, fmtDay, groupNews, groupRows, inPhase, isInflow, moneyStory, nameOf, phaseInfo, phaseKey, sectorRows, standing } from '../lib/intel.js';
import { btn, Head, PageHead, Pct, Status, Tabs } from './ui.jsx';
import { FlowBars, FlowCell } from './FlowCells.jsx';
import NewsList from './NewsList.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';

const byPhase = (rows) => ['warming', 'inflow', 'neutral', 'cooling', 'outflow'].flatMap((p) => inPhase(rows, p));
const VIEWS = [
  ['in', '流入中', isInflow],
  ['cands', '有標的', (r) => r.cands.length > 0],
  ['cooling', '開始流出', (r) => phaseKey(r) === 'cooling'],
  ['outflow', '流出', (r) => phaseKey(r) === 'outflow'],
  ['all', '全部', () => true],
];
const viewOf = (r) => (!r || isInflow(r) ? 'in' : phaseKey(r) === 'neutral' ? 'all' : phaseKey(r));
const CHIPS = 10;

/** Where the money is: the 11 sectors over eight weeks, then every industry with its stocks (V7, D-043). */
export default function Groups({ intel, watch, news, focus, onOpenStock, onShowCandidates }) {
  const rows = useMemo(() => byPhase(groupRows(intel, watch.set)), [intel, watch.set]);
  const sectors = useMemo(() => byPhase(sectorRows(intel)), [intel]);
  const [view, setView] = useState(() => viewOf(rows.find((r) => r.key === focus)));
  const [sector, setSector] = useState(null);
  const [open, setOpen] = useState(focus);
  const list = useRef(null);
  const opened = useRef(null);

  // Coming from a group's name elsewhere: go straight to that group.
  useEffect(() => {
    opened.current?.scrollIntoView({ block: 'start' }); // no arrow shortcut: newer browsers return a promise, which React would call as the cleanup
    opened.current?.querySelector('button').focus({ preventScroll: true }); // so the keyboard continues from here
  }, []);

  const pool = sector ? rows.filter((r) => r.etf === sector) : rows;
  const shown = pool.filter(VIEWS.find(([k]) => k === view)[2]);
  if (view === 'cands') shown.sort((a, b) => b.cands.length - a.cands.length || b.at - a.at);

  const pickSector = (key) => {
    const next = key === sector ? null : key;
    setSector(next);
    setView(next ? 'all' : 'in');
    setOpen(null);
    if (next) list.current.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <>
      <PageHead title="資金流向" sub={moneyStory(intel) ?? '資金正在流進哪些族群，裡面有哪些標的。'} />

      {sectors.length > 0 && (
        <section className="min-w-0">
          <Head title="11 大類，過去 8 週" note="點一類，看裡面的族群" className="mb-1!" />
          <SectorTable rows={sectors} weeks={intel.weeks} on={sector} onPick={pickSector} />
          <div className="mt-2 max-w-[70ch] space-y-1 text-sm text-mute">
            <p>每格是 5 個交易日，最右邊是最近 5 天。「入」是流入比平常多，「出」是流出比平常多，空白是差不多。</p>
            <p>「現在」的流入、流出看最近 4 格的總和；「剛開始流入」和「開始流出」看最後一格，最早反映變化，也最常反覆。</p>
          </div>
        </section>
      )}

      <section ref={list} className="mt-9 min-w-0 scroll-mt-16 md:scroll-mt-4">
        <Head title={sector ? `${sectors.find((s) => s.key === sector).name}的族群` : '族群'} note="點一列，看標的和新聞" className="mb-1!">
          {sector && <button onClick={() => pickSector(sector)} className={btn('secondary', true)}><Icon name="cross" />看全部大類</button>}
        </Head>
        <Tabs label="篩選族群" value={view} onChange={setView} options={VIEWS.map(([k, label, test]) => [k, `${label} ${pool.filter(test).length}`])} className="-ml-0.5 mb-3" />
        {shown.length === 0 ? (
          <p className="card px-6 py-10 text-center text-mute">目前沒有這類族群。</p>
        ) : (
          <div className="card py-1">
            <table className="w-full border-collapse">
              <thead>
                <tr className="whitespace-nowrap border-b border-hair text-left text-sm text-mute">
                  <th scope="col" className="py-2 pl-4 pr-2 font-normal md:pl-5">族群</th>
                  <th scope="col" className="hidden px-2 py-2 font-normal sm:table-cell">資金</th>
                  <th scope="col" className="hidden px-2 py-2 font-normal lg:table-cell">過去 8 週</th>
                  <th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell">近一月比大盤</th>
                  <th scope="col" className="hidden px-2 py-2 text-right font-normal nav:table-cell">贏大盤的公司</th>
                  <th scope="col" className="px-2 py-2 text-right font-normal">標的</th>
                  <th scope="col" className="hidden px-2 py-2 text-right font-normal md:table-cell">好公司</th>
                  <th scope="col" className="w-12"><span className="sr-only">展開</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const on = open === r.key;
                  const st = phaseInfo(r);
                  return (
                    <Fragment key={r.key}>
                      <tr ref={r.key === focus ? opened : undefined} onClick={() => setOpen(on ? null : r.key)} className={`cursor-pointer scroll-mt-20 border-t border-hair transition-colors hover:bg-sec ${on ? 'bg-sec' : ''}`}>
                        <td className="py-2.5 pl-4 pr-2 md:pl-5">
                          <button aria-expanded={on} onClick={(e) => { e.stopPropagation(); setOpen(on ? null : r.key); }} className="text-left font-medium">{r.name}</button>
                          <Status color={st.color} className="flex! text-sm text-mute sm:hidden!">{st.label}</Status>
                          {r.watched.length > 0 && <span className="block text-sm text-mute">自選股：{r.watched.join('、')}</span>}
                        </td>
                        <td className="hidden whitespace-nowrap px-2 py-2.5 text-sm sm:table-cell"><Status color={st.color}>{st.label}</Status></td>
                        <td className="hidden px-2 py-2.5 lg:table-cell"><FlowBars weeks={r.w} /></td>
                        <td className="hidden px-2 py-2.5 text-right sm:table-cell"><Pct value={r.rs21} digits={1} /></td>
                        <td className="num hidden px-2 py-2.5 text-right nav:table-cell">{Math.round(r.breadth * 100)}%</td>
                        <td className="num px-2 py-2.5 text-right">
                          <span className={r.cands.length ? 'font-medium' : 'text-mute'}>{r.cands.length}</span>
                          {r.at > 0 && <span className="block whitespace-nowrap text-sm text-mute">{r.at} 檔已站上</span>}
                        </td>
                        <td className="num hidden whitespace-nowrap px-2 py-2.5 text-right md:table-cell">{r.good.length}<span className="text-mute"> / {r.n}</span></td>
                        <td className="py-2.5 pr-3 text-mute md:pr-4"><Icon name="chevron" className={`ml-auto h-5 w-5 transition-transform ${on ? 'rotate-180' : ''}`} /></td>
                      </tr>
                      {on && (
                        <tr className="bg-sec">
                          <td colSpan={8} className="px-4 pb-5 md:px-5"><Inside r={r} {...{ intel, news, onOpenStock, onShowCandidates }} /></td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-4 max-w-[70ch] space-y-1 text-sm text-mute">
        <p>怎麼算：每檔股票比大盤多漲或少漲的幅度，乘上成交金額，再和這個族群自己過去一年比。這是估算，不是真實的法人買賣。</p>
        <p>用 2005 年以來的資料測過：不管買剛開始流入、流入還是流出的族群，報酬都沒有穩定比較好。所以這頁用來看方向、認識新標的，買不買還是看四項條件。</p>
      </div>
    </>
  );
}

function SectorTable({ rows, weeks, on, onPick }) {
  return (
    <div className="card p-3 md:px-5 md:py-3">
      <table className="w-full table-fixed border-separate border-spacing-0">
        <thead>
          <tr className="whitespace-nowrap text-xs text-mute">
            <th scope="col" className="w-24 py-1 text-left font-normal md:w-28">大類</th>
            {/* A phone has room for the first and the last date only. */}
            {weeks.map((d, i) => <th key={d} scope="col" className="num py-1 font-normal"><span className={i > 0 && i < weeks.length - 1 ? 'max-md:sr-only' : ''}>{fmtDay(d)}</span></th>)}
            <th scope="col" className="hidden w-32 py-1 pl-5 text-left font-normal md:table-cell">現在</th>
            <th scope="col" className="hidden w-28 py-1 text-right font-normal nav:table-cell">近一月比大盤</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const st = phaseInfo(r);
            return (
              <tr key={r.key} onClick={() => onPick(r.key)} className="group cursor-pointer">
                <th scope="row" className="rounded-l-lg py-0.5 pr-1 text-left font-normal transition-colors group-hover:bg-sec">
                  <button aria-pressed={on === r.key} onClick={(e) => { e.stopPropagation(); onPick(r.key); }} className={`min-h-9 text-left underline-offset-4 group-hover:underline ${on === r.key ? 'font-medium underline' : 'font-medium'}`}>{r.name}</button>
                  <Status color={st.color} className="flex! text-xs text-mute md:hidden!">{st.label}</Status>
                </th>
                {r.w.map((z, i) => <FlowCell key={weeks[i]} z={z} />)}
                <td className="hidden pl-5 text-sm md:table-cell"><Status color={st.color}>{st.label}</Status></td>
                <td className="hidden text-right nav:table-cell"><Pct value={r.rs21} digits={1} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** What an opened group shows: its stocks by how close they are, then why it may be moving. */
function Inside({ r, intel, news, onOpenStock, onShowCandidates }) {
  const near = r.near.filter((x) => x.gap <= REACH);
  const listed = new Set([...r.cands, ...near].map((x) => x.sym));
  const stories = useMemo(() => groupNews(news, intel, r.key), [news, intel, r.key]);
  return (
    <>
      <Members title="可交易標的" empty="目前沒有符合策略條件的標的。" rows={r.cands} onOpenStock={onOpenStock} />
      <Members title="還在路上，離高點 5% 到 12%" rows={near} onOpenStock={onOpenStock} />
      <Members title="其他好公司" rows={r.good.filter((g) => !listed.has(g.sym))} onOpenStock={onOpenStock} />
      {stories.length > 0 && (
        <div className="max-w-3xl pt-4">
          <h3 className="mb-2 text-sm text-mute">最近新聞</h3>
          <NewsList items={stories} />
        </div>
      )}
      {r.cands.length > 0 && <button onClick={() => onShowCandidates(r.key)} className={`${btn('onCard', true)} mt-4`}>在標的清單只看這個族群</button>}
    </>
  );
}

function Members({ title, rows, empty, onOpenStock }) {
  const [all, setAll] = useState(false);
  if (!rows.length && !empty) return null;
  const shown = all ? rows : rows.slice(0, CHIPS);
  return (
    <div className="pt-3">
      <h3 className="mb-2 text-sm text-mute">{title} {rows.length > 0 && <span className="num">{rows.length}</span>}</h3>
      {rows.length ? (
        <div className="flex flex-wrap gap-1.5">
          {shown.map((x) => {
            const s = standing(x);
            return (
              <button key={x.sym} onClick={() => onOpenStock(x.sym)} title={x.name} className={`${btn('onCard', true)} min-h-11! rounded-2xl! pl-2!`}>
                <Logo sym={x.sym} size="sm" />
                {x.sym} <span className="max-w-32 truncate font-normal">{nameOf(x)}</span> <Status color={s.color} className="text-xs font-normal text-mute">{s.text}</Status>
              </button>
            );
          })}
          {rows.length > CHIPS && !all && <button onClick={() => setAll(true)} className={btn('quiet', true)}>還有 {rows.length - CHIPS} 檔</button>}
        </div>
      ) : (
        <p className="text-sm">{empty}</p>
      )}
    </div>
  );
}
