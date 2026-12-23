import { useState } from 'react';
import { PERIODS, QUADRANTS } from '../quant/indicators.js';
import { useSettings } from '../lib/settings.jsx';
import { fmtSigned } from '../lib/format.js';
import Sparkline from './Sparkline.jsx';
import { Block, Tabs, Pct, Status } from './ui.jsx';

const flowWord = (x) => (x >= 1 ? '流入' : x <= -1 ? '流出' : '持平');

export default function RankingTable({ groups, onSelect }) {
  const [period, setPeriod] = useState('1W');
  const [universe, setUniverse] = useState('all');
  const { tone } = useSettings();

  const rows = groups.filter((g) => universe === 'all' || g.kind === universe).sort((a, b) => b.returns[period] - a.returns[period]);
  const maxAbs = Math.max(0.0001, ...rows.map((r) => Math.abs(r.returns[period])));

  return (
    <Block
      flush
      title="漲跌幅排行"
      actions={
        <div className="flex min-w-0 flex-wrap gap-x-5 gap-y-1">
          <Tabs minor label="範圍" value={universe} onChange={setUniverse} options={[['all', '全部'], ['sector', '板塊'], ['theme', '族群']]} />
          <Tabs minor label="期間" value={period} onChange={setPeriod} options={PERIODS.map((p) => [p.key, p.label])} className="max-w-full" />
        </div>
      }
    >
      <table className="w-full border-collapse">
        <thead>
          <tr className="whitespace-nowrap border-b border-hair text-right text-sm text-mute">
            <th scope="col" className="w-12 py-2 pl-4 text-left font-normal md:pl-5"><span className="sr-only">名次</span></th>
            <th scope="col" className="text-left font-normal">名稱</th>
            <th scope="col" className="px-2 text-left font-normal">象限</th>
            <th scope="col" className="px-2 pr-4 font-normal sm:pr-2">漲跌</th>
            <th scope="col" className="hidden px-2 font-normal sm:table-cell" title="近 20 日用股價和成交金額估算，和自己過去比相差幾個標準差">資金流（估算）</th>
            <th scope="col" className="hidden px-5 font-normal lg:table-cell">近 60 日</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g, i) => {
            const r = g.returns[period];
            const q = QUADRANTS[g.quadrant];
            return (
              <tr key={g.ticker} onClick={() => onSelect(g.ticker)} className="cursor-pointer border-t border-hair text-right transition-colors hover:bg-sec">
                <td className="num py-2.5 pl-4 text-left text-sm text-mute md:pl-5">{i + 1}</td>
                <td className="w-2/5 max-w-0 text-left">
                  <span className="flex items-baseline gap-2">
                    <button onClick={(e) => { e.stopPropagation(); onSelect(g.ticker); }} className="font-medium">{g.ticker}</button>
                    <span className="truncate text-sm text-mute">{g.name}</span>
                  </span>
                </td>
                <td className="px-2 text-left"><Status color={q.color} className="text-sm">{q.label}</Status></td>
                <td className="px-2 pr-4 sm:pr-2">
                  <span className="flex items-center justify-end gap-3">
                    <span className="hidden h-2 flex-1 overflow-hidden rounded-full bg-sec2 sm:block" aria-hidden>
                      <span className={`block h-full rounded-full ${tone(r).bg}`} style={{ width: `${(Math.abs(r) / maxAbs) * 100}%` }} />
                    </span>
                    <Pct value={r} className="w-18" />
                  </span>
                </td>
                <td className={`num hidden whitespace-nowrap px-2 pr-4 lg:pr-2 text-sm sm:table-cell ${Math.abs(g.flow) >= 1 ? tone(g.flow).text : 'text-mute'}`}>{flowWord(g.flow)} {fmtSigned(g.flow, 1)}</td>
                <td className="hidden px-5 lg:table-cell"><span className="inline-block align-middle"><Sparkline data={g.spark} width={70} color={tone(g.spark[g.spark.length - 1] - g.spark[0]).hex} /></span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Block>
  );
}
