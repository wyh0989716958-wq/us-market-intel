import { chgColor, chgInk } from '../lib/format.js';

const FULL = 2.5; // standard deviations at full colour and full height
const MOVE = 0.75; // same gate as in radar.js
const word = (z) => (z >= MOVE ? '流入' : z <= -MOVE ? '流出' : '持平');

/** One 5-day block as a table cell. The word keeps it readable without the colour. */
export function FlowCell({ z }) {
  const moved = Math.abs(z) >= MOVE;
  return (
    <td className="p-px md:p-0.5">
      <span className="flex h-9 items-center justify-center rounded-md bg-sec2 text-sm" style={moved ? { background: chgColor(z, { scale: FULL }), color: chgInk(z, { scale: FULL }) } : undefined}>
        <span aria-hidden>{moved && (z > 0 ? '入' : '出')}</span>
        <span className="sr-only">{word(z)}</span>
      </span>
    </td>
  );
}

const [BAR, GAP, HALF] = [11, 3, 13];
/** The same blocks as tiny bars, oldest first: above the line money came in, below it left. */
export function FlowBars({ weeks }) {
  if (!weeks?.length) return null;
  const width = weeks.length * (BAR + GAP) - GAP;
  return (
    <svg width={width} height={HALF * 2 + 1} role="img" aria-label={`過去 ${weeks.length} 週：${weeks.map(word).join('、')}`} className="inline-block align-middle">
      <rect y={HALF} width={width} height="1" fill="var(--color-edge)" />
      {weeks.map((z, i) => {
        const h = Math.max(2, Math.round(Math.min(1, Math.abs(z) / FULL) * HALF));
        return <rect key={i} x={i * (BAR + GAP)} y={z > 0 ? HALF - h : HALF + 1} width={BAR} height={h} rx="1.5" fill={z >= MOVE ? '#1a9e4b' : z <= -MOVE ? '#d73a49' : '#a39b92'} />;
      })}
    </svg>
  );
}
