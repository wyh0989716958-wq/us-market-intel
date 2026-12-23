import { groupByTicker } from '../config/universe.js';
import { QUADRANTS } from '../quant/indicators.js';
import { Panel } from './ui.jsx';
import Icon from './Icon.jsx';

const TONE = {
  up: ['up', 'text-emerald-400'],
  down: ['down', 'text-red-400'],
  warn: ['alert', 'text-amber-400'],
  info: ['up', 'text-sky-400'],
};

export default function Insights({ insights, groups, onSelect }) {
  const count = (q) => groups.filter((g) => g.quadrant === q).length;
  return (
    <Panel title="今日輪轉摘要" sub="由價格和成交量自動產生">
      <dl className="flex border-b border-line/70 pb-3 text-center">
        {['leading', 'improving', 'weakening', 'lagging'].map((q) => (
          <div key={q} className="flex flex-1 flex-col-reverse">
            <dt className="text-sm text-muted">{QUADRANTS[q].label}</dt>
            <dd className="num text-lg font-semibold" style={{ color: QUADRANTS[q].color }}>{count(q)}</dd>
          </div>
        ))}
      </dl>
      <ul className="divide-y divide-line/70">
        {insights.map((it, i) => (
          <li key={i} className="flex gap-3 py-2.5">
            <Icon name={TONE[it.tone][0]} className={`mt-0.5 h-5 w-5 ${TONE[it.tone][1]}`} />
            <div className="min-w-0">
              <p className="text-fg">{it.text}</p>
              {it.tickers.length > 0 && (
                <div className="-ml-1.5 flex flex-wrap">
                  {it.tickers.map((t) => (
                    <button key={t} onClick={() => onSelect(t)} aria-label={`看 ${groupByTicker[t]?.name ?? t} 詳情`} className="min-h-9 rounded px-1.5 text-sm text-accent hover:underline">{t}</button>
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
