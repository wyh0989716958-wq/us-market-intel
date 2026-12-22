import { useState } from 'react';
import { PERIODS, QUADRANTS } from '../quant/indicators.js';
import { useSettings } from '../lib/settings.jsx';
import Sparkline from './Sparkline.jsx';
import { Panel, Seg, Pct } from './ui.jsx';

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
      bodyClass="scroll-thin overflow-auto"
      actions={
        <div className="flex flex-wrap gap-2">
          <Seg label="範圍" value={universe} onChange={setUniverse} options={[['all', '全部'], ['sector', '板塊'], ['theme', '族群']]} />
          <Seg label="期間" value={period} onChange={setPeriod} options={PERIODS.map((p) => [p.key, p.label])} />
        </div>
      }
    >
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-ink-900 text-left text-xs text-muted">
          <tr>
            <th className="w-6 py-1.5 font-normal">#</th>
            <th className="font-normal">名稱</th>
            <th className="font-normal">報酬</th>
            <th className="font-normal">象限</th>
            <th className="hidden font-normal sm:table-cell" title="20 日 Σ(報酬×成交金額)，相對自身歷史的標準差">資金流(估)</th>
            <th className="hidden font-normal 2xl:table-cell">60 日</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g, i) => {
            const r = g.returns[period];
            const q = QUADRANTS[g.quadrant];
            return (
              <tr
                key={g.ticker}
                onClick={() => onSelect?.(g.ticker)}
                className="cursor-pointer border-t border-line/60 hover:bg-ink-800/60"
              >
                <td className="py-2 text-xs text-muted num">{i + 1}</td>
                <td className="pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: g.color }} />
                    <span className="font-semibold text-white">{g.ticker}</span>
                    <span className="truncate text-xs text-muted">{g.name}</span>
                  </div>
                </td>
                <td className="min-w-28">
                  <div className="flex items-center gap-2">
                    <Pct value={r} className="w-16 text-right text-xs sm:text-sm" />
                    <div className="hidden h-1.5 flex-1 rounded bg-ink-800 sm:block">
                      <div className={`h-full rounded ${tone(r).bg}`} style={{ width: `${(Math.abs(r) / maxAbs) * 100}%` }} />
                    </div>
                  </div>
                </td>
                <td className="px-1">
                  <span className="whitespace-nowrap rounded px-1.5 py-0.5 text-xs" style={{ color: q.color, background: `${q.color}1f` }}>
                    {q.label}
                  </span>
                </td>
                <td className={`hidden text-xs num sm:table-cell ${tone(g.flow).text}`}>
                  {g.flow >= 0 ? '+' : ''}
                  {g.flow.toFixed(2)}σ
                </td>
                <td className="hidden 2xl:table-cell">
                  <Sparkline data={g.spark} width={70} color={tone(g.spark[g.spark.length - 1] - g.spark[0]).hex} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
