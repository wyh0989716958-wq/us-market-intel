import { groupByTicker } from '../config/universe.js';
import { QUADRANTS } from '../quant/indicators.js';
import { Block, Status } from './ui.jsx';
import Icon from './Icon.jsx';

const TONE = {
  up: ['up', 'text-good'],
  down: ['down', 'text-bad'],
  warn: ['alert', 'text-[#a16f00]'],
  info: ['up', 'text-[#2467c4]'],
};

export default function Insights({ insights, groups, onSelect }) {
  const count = (q) => groups.filter((g) => g.quadrant === q).length;
  return (
    <Block title="今日輪轉摘要" note="由價格和成交量自動產生">
      <dl className="flex border-b border-hair pb-4">
        {['leading', 'improving', 'weakening', 'lagging'].map((q) => (
          <div key={q} className="flex flex-1 flex-col-reverse">
            <dt className="text-sm text-mute"><Status color={QUADRANTS[q].color}>{QUADRANTS[q].label}</Status></dt>
            <dd className="num text-xl font-medium">{count(q)}</dd>
          </div>
        ))}
      </dl>
      <ul className="divide-y divide-hair">
        {insights.map((it, i) => (
          <li key={i} className="flex gap-3 py-2.5">
            <Icon name={TONE[it.tone][0]} className={`mt-0.5 h-5 w-5 ${TONE[it.tone][1]}`} />
            <div className="min-w-0">
              <p>{it.text}</p>
              {it.tickers.length > 0 && (
                <div className="-ml-1.5 flex flex-wrap">
                  {it.tickers.map((t) => (
                    <button key={t} onClick={() => onSelect(t)} aria-label={`看 ${groupByTicker[t]?.name ?? t} 詳情`} className="min-h-9 rounded-full px-1.5 text-sm underline decoration-edge underline-offset-4 hover:decoration-ink">{t}</button>
                  ))}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Block>
  );
}
