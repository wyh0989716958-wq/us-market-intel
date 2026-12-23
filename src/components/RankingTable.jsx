import { useState } from 'react';
import { PERIODS, QUADRANTS } from '../quant/indicators.js';
import { useSettings } from '../lib/settings.jsx';
import { fmtSigned } from '../lib/format.js';
import Sparkline from './Sparkline.jsx';
import { Panel, Seg, Pct, Tag } from './ui.jsx';

const flowWord = (x) => (x >= 1 ? '流入' : x <= -1 ? '流出' : '持平');

export default function RankingTable({ groups, onSelect, className = '' }) {
  const [period, setPeriod] = useState('1W');
  const [universe, setUniverse] = useState('all');
  const { tone } = useSettings();

  const rows = groups.filter((g) => universe === 'all' || g.kind === universe).sort((a, b) => b.returns[period] - a.returns[period]);
  const maxAbs = Math.max(0.0001, ...rows.map((r) => Math.abs(r.returns[period])));

  return (
    <Panel
      title="漲跌幅排行"
      className={className}
      actions={
        <div className="flex flex-wrap gap-2">
          <Seg label="範圍" value={universe} onChange={setUniverse} options={[['all', '全部'], ['sector', '板塊'], ['theme', '族群']]} />
          <Seg label="期間" value={period} onChange={setPeriod} options={PERIODS.map((p) => [p.key, p.label])} className="max-sm:w-full [&>button]:max-sm:px-1" />
        </div>
      }
    >
      <table className="w-full border-collapse">
        <thead>
          <tr className="whitespace-nowrap border-b border-line-strong text-right text-sm text-muted">
            <th scope="col" className="w-8 py-2 text-left font-normal">#</th>
            <th scope="col" className="text-left font-normal">名稱</th>
            <th scope="col" className="px-2 text-left font-normal">象限</th>
            <th scope="col" className="px-2 font-normal">漲跌</th>
            <th scope="col" className="hidden px-2 font-normal sm:table-cell" title="近 20 日用股價和成交金額估算，和自己過去比相差幾個標準差">資金流（估算）</th>
            <th scope="col" className="hidden pl-2 font-normal 2xl:table-cell">近 60 日</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g, i) => {
            const r = g.returns[period];
            const q = QUADRANTS[g.quadrant];
            return (
              <tr key={g.ticker} onClick={() => onSelect(g.ticker)} className="cursor-pointer border-t border-line/70 text-right hover:bg-ink-850">
                <td className="num py-2.5 text-left text-sm text-muted">{i + 1}</td>
                <td className="w-2/5 max-w-0 text-left">
                  <span className="flex items-baseline gap-2">
                    <button onClick={(e) => { e.stopPropagation(); onSelect(g.ticker); }} className="font-semibold text-white">{g.ticker}</button>
                    <span className="truncate text-sm text-muted">{g.name}</span>
                  </span>
                </td>
                <td className="px-2 text-left"><Tag color={q.color}>{q.label}</Tag></td>
                <td className="px-2">
                  <span className="flex items-center justify-end gap-3">
                    <span className="hidden h-1.5 flex-1 rounded bg-ink-800 sm:block" aria-hidden>
                      <span className={`block h-full rounded ${tone(r).bg}`} style={{ width: `${(Math.abs(r) / maxAbs) * 100}%` }} />
                    </span>
                    <Pct value={r} className="w-18" />
                  </span>
                </td>
                <td className={`num hidden whitespace-nowrap px-2 text-sm sm:table-cell ${Math.abs(g.flow) >= 1 ? tone(g.flow).text : 'text-muted'}`}>{flowWord(g.flow)} {fmtSigned(g.flow, 1)}</td>
                <td className="hidden pl-2 2xl:table-cell"><span className="inline-block align-middle"><Sparkline data={g.spark} width={70} color={tone(g.spark[g.spark.length - 1] - g.spark[0]).hex} /></span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
