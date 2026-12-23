import { fmtNum } from '../lib/format.js';
import { Pct } from './ui.jsx';
import Sparkline from './Sparkline.jsx';
import { useSettings } from '../lib/settings.jsx';

// Index strip under the header. Horizontally scrollable on small screens (no layout overflow).
export default function TickerTape({ indices }) {
  const { tone } = useSettings();
  return (
    <div className="no-scrollbar overflow-x-auto border-t border-line/60">
      <ul className="mx-auto flex max-w-[1680px] justify-between gap-5 px-3 py-1.5 text-sm sm:px-4">
        {indices.map((i) => (
          <li key={i.ticker} className="flex shrink-0 items-center gap-2">
            <span className="font-semibold text-white">{i.ticker}</span>
            <span className="hidden text-muted 2xl:inline">{i.name}</span>
            <span className="num text-fg">{fmtNum(i.price)}</span>
            <Pct value={i.chg} />
            <span className="hidden 2xl:inline"><Sparkline data={i.spark} width={44} height={16} color={tone(i.spark[i.spark.length - 1] - i.spark[0]).hex} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
