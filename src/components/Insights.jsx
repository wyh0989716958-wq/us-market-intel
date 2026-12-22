import { groupByTicker } from '../config/universe.js';
import { QUADRANTS } from '../quant/indicators.js';
import { Panel } from './ui.jsx';

const TONE = {
  up: 'border-emerald-500/50',
  down: 'border-red-500/50',
  warn: 'border-amber-500/50',
  info: 'border-sky-500/50',
};
const ICON = { up: '▲', down: '▼', warn: '!', info: '↻' };
const ICON_COLOR = { up: 'text-emerald-400', down: 'text-red-400', warn: 'text-amber-400', info: 'text-sky-400' };

export default function Insights({ insights, groups, onSelect }) {
  const count = (q) => groups.filter((g) => g.quadrant === q).length;
  return (
    <Panel title="今日輪轉摘要" sub="量化模型自動產生">
      <div className="mb-3 grid grid-cols-4 gap-1.5 text-center">
        {['leading', 'improving', 'weakening', 'lagging'].map((q) => (
          <div key={q} className="rounded-lg border border-line bg-ink-950 py-1.5">
            <div className="num text-lg font-bold" style={{ color: QUADRANTS[q].color }}>{count(q)}</div>
            <div className="text-[11px] text-muted">{QUADRANTS[q].label}</div>
          </div>
        ))}
      </div>
      <ul className="space-y-2">
        {insights.map((it, i) => (
          <li key={i} className={`flex gap-2 border-l-2 pl-3 text-sm leading-relaxed ${TONE[it.tone]}`}>
            <span className={`num shrink-0 ${ICON_COLOR[it.tone]}`}>{ICON[it.tone]}</span>
            <span className="text-fg">
              {it.text}
              {it.tickers.length > 0 && (
                <span className="ml-1 inline-flex flex-wrap gap-1 align-middle">
                  {it.tickers.map((t) => (
                    <button key={t} onClick={() => onSelect(t)} className="rounded bg-ink-800 px-1.5 text-[11px] text-muted hover:text-white" title={groupByTicker[t]?.name}>
                      {t}
                    </button>
                  ))}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
