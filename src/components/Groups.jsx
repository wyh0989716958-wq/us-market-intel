import { Fragment, useMemo, useState } from 'react';
import { STATES, groupRows, standing } from '../lib/intel.js';
import { btn, PageHead, Pct, Status, Tabs, Tag } from './ui.jsx';
import Icon from './Icon.jsx';

const SORTS = {
  cands: (a, b) => b.cands.length - a.cands.length || b.at - a.at || b.z - a.z,
  flow: (a, b) => b.z - a.z,
};
const CHIPS = 10;

/** Which industries hold the tradable stocks, with money flow as background only (D-030). */
export default function Groups({ intel, watch, onOpenStock, onShowCandidates }) {
  const [sort, setSort] = useState('cands');
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);
  const rows = useMemo(() => groupRows(intel, watch.set).sort(SORTS[sort]), [intel, watch.set, sort]);
  const active = rows.filter((r) => r.cands.length || r.state === 'inflow' || r.state === 'warming');
  const list = all ? rows : active;

  return (
    <>
      <PageHead title="可交易族群" sub={`${rows.filter((r) => r.cands.length).length} 個族群有標的，共 ${rows.length} 個。點一列看裡面有哪些股票。`}>
        <Tabs label="排序" value={sort} onChange={setSort} options={[['cands', '標的最多'], ['flow', '資金最強']]} />
      </PageHead>
      <div className="card py-1">
      <table className="w-full border-collapse">
        <thead>
          <tr className="whitespace-nowrap border-b border-hair text-left text-sm text-mute">
            <th scope="col" className="py-2 pl-4 pr-2 font-normal md:pl-5">族群</th>
            <th scope="col" className="px-2 py-2 text-right font-normal">標的</th>
            <th scope="col" className="px-2 py-2 text-right font-normal">資金流</th>
            <th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell">近一月比大盤</th>
            <th scope="col" className="hidden px-2 py-2 text-right font-normal md:table-cell" title="近一個月漲幅贏過 SPY 的公司占多少">贏大盤比例</th>
            <th scope="col" className="hidden px-2 py-2 text-right font-normal sm:table-cell">好公司</th>
            <th scope="col" className="w-12"><span className="sr-only">展開</span></th>
          </tr>
        </thead>
        <tbody>
          {list.map((r) => {
            const on = open === r.key;
            const st = STATES[r.state];
            return (
              <Fragment key={r.key}>
                <tr onClick={() => setOpen(on ? null : r.key)} className={`cursor-pointer border-t border-hair transition-colors hover:bg-sec ${on ? 'bg-sec' : ''}`}>
                  <td className="py-2.5 pl-4 pr-2 md:pl-5">
                    <button aria-expanded={on} onClick={(e) => { e.stopPropagation(); setOpen(on ? null : r.key); }} className="text-left font-medium">{r.name}</button>{' '}
                    {r.isNew && <Tag color="#1a9e4b">資金剛轉入</Tag>}
                    {r.watched.length > 0 && <span className="block truncate text-sm text-mute">自選股：{r.watched.join('、')}</span>}
                  </td>
                  <td className="num px-2 py-2.5 text-right">
                    <span className={r.cands.length ? 'font-medium' : 'text-mute'}>{r.cands.length}</span>
                    {r.at > 0 && <span className="block whitespace-nowrap text-sm text-mute">{r.at} 檔已站上</span>}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-right text-sm" title={`和自己過去一年比：${r.z >= 0 ? '+' : ''}${r.z.toFixed(1)} 個標準差`}><Status color={st.color}>{st.label}</Status></td>
                  <td className="hidden px-2 py-2.5 text-right sm:table-cell"><Pct value={r.rs21} digits={1} /></td>
                  <td className="num hidden px-2 py-2.5 text-right md:table-cell">{Math.round(r.breadth * 100)}%</td>
                  <td className="num hidden whitespace-nowrap px-2 py-2.5 text-right sm:table-cell">{r.good.length}<span className="text-mute"> / {r.n}</span></td>
                  <td className="py-2.5 pr-3 text-mute md:pr-4"><Icon name="chevron" className={`ml-auto h-5 w-5 transition-transform ${on ? 'rotate-180' : ''}`} /></td>
                </tr>
                {on && (
                  <tr className="bg-sec">
                    <td colSpan={7} className="px-4 pb-5 md:px-5">
                      <Members title="可交易標的" empty="目前沒有符合策略條件的標的。" rows={r.cands} onOpenStock={onOpenStock} />
                      <Members title="好公司，還沒到新高" rows={r.good.filter((g) => !r.cands.some((c) => c.sym === g.sym))} onOpenStock={onOpenStock} />
                      {r.cands.length > 0 && (
                        <button onClick={() => onShowCandidates(r.key)} className={`${btn('onCard', true)} mt-4`}>
                          在標的清單只看這個族群
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      </div>
      <button onClick={() => setAll((v) => !v)} className={`${btn()} mt-3`}>
        {all ? '只看有標的或資金流入的族群' : `顯示全部 ${rows.length} 個族群`}
      </button>
      <div className="mt-4 max-w-[70ch] space-y-1 text-sm text-mute">
        <p>資金流是用股價和成交金額估算的，不是真實的法人買賣。</p>
        <p>用 2005 年以來的資料測過：只買「資金流入」族群的股票，報酬沒有比較好。所以族群用來認識新標的，不用來決定買不買。</p>
      </div>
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
              <button key={x.sym} onClick={() => onOpenStock(x.sym)} title={x.name} className={btn('onCard', true)}>
                {x.sym} <Status color={s.color} className="text-xs font-normal text-mute">{s.text}</Status>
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
