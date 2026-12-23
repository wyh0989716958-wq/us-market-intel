import { useEffect, useRef, useState } from 'react';
import { fmtNum } from '../lib/format.js';
import { fmtDay } from '../lib/intel.js';

const H = 210;
const TOP = 14;
const BOTTOM = 26;
const RIGHT = 118; // room for the names at the line ends
const LINES = [
  { key: 'close', name: 'SPY', stroke: 'var(--color-ink)' },
  { key: 'm200', name: '200 日均線', stroke: '#8d867e', dash: '5 4' },
];

/** SPY against its 200-day average over half a year: condition 4 of the rule, drawn. */
export default function GateChart({ history, since, up }) {
  const box = useRef(null);
  const [w, setW] = useState(560);
  const [at, setAt] = useState(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const n = history.dates.length;
  const all = [...history.close, ...history.m200];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const x = (i) => (i / (n - 1)) * (w - RIGHT) + 1;
  const y = (v) => TOP + (1 - (v - lo) / (hi - lo)) * (H - TOP - BOTTOM);
  const months = history.dates.map((d, i) => [d, i]).filter(([d, i]) => i > 0 && d.slice(5, 7) !== history.dates[i - 1].slice(5, 7) && x(i) < w - RIGHT - 24);
  const cross = history.dates.indexOf(since);
  // The note about the crossing goes to the top or the bottom, whichever is farther from the lines there.
  const around = cross > 0 ? LINES.flatMap((l) => history[l.key].slice(Math.max(0, cross - 14), cross + 15).map(y)) : [];
  const noteTop = Math.min(...around) - TOP > H - BOTTOM - Math.max(...around);

  // Names at the line ends, pushed apart when the lines are close.
  const ends = LINES.map((l) => ({ ...l, v: history[l.key][n - 1], y: y(history[l.key][n - 1]) })).sort((a, b) => a.y - b.y);
  const push = Math.max(0, 40 - (ends[1].y - ends[0].y)) / 2;
  ends[0].ty = Math.max(TOP + 4, ends[0].y - push);
  ends[1].ty = Math.max(ends[0].ty + 40, ends[1].y + push);

  const move = (e) => {
    const r = box.current.getBoundingClientRect();
    setAt(Math.min(n - 1, Math.max(0, Math.round(((e.clientX - r.left) / (w - RIGHT)) * (n - 1)))));
  };

  return (
    <figure ref={box} className="relative m-0 w-full touch-pan-y" onPointerMove={move} onPointerLeave={() => setAt(null)}>
      <svg width={w} height={H} className="block max-w-full" role="img" aria-label={`近半年 SPY 與 200 日均線。最新收盤 ${fmtNum(ends.find((l) => l.key === 'close').v)}，200 日均線 ${fmtNum(ends.find((l) => l.key === 'm200').v)}。`}>
        {months.map(([d, i]) => (
          <text key={d} x={x(i)} y={H - 6} fontSize="13" fill="var(--color-mute)">{Number(d.slice(5, 7))} 月</text>
        ))}
        <line x1="0" x2={w - RIGHT} y1={H - BOTTOM + 4} y2={H - BOTTOM + 4} stroke="var(--color-hair)" />
        {LINES.map((l) => (
          <polyline key={l.key} points={history[l.key].map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke={l.stroke} strokeWidth="2" strokeDasharray={l.dash} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {cross > 0 && at == null && (
          <g>
            <line x1={x(cross)} x2={x(cross)} y1={noteTop ? TOP + 8 : y(history.close[cross])} y2={noteTop ? y(history.close[cross]) : H - BOTTOM - 12} stroke="var(--color-edge)" />
            <circle cx={x(cross)} cy={y(history.close[cross])} r="5" fill={up ? '#1a9e4b' : '#c98a00'} stroke="var(--color-surface)" strokeWidth="2" />
            <text x={x(cross)} y={noteTop ? TOP + 2 : H - BOTTOM} textAnchor={x(cross) > w - RIGHT - 30 ? 'end' : 'middle'} fontSize="13" fill="var(--color-ink)" stroke="var(--color-surface)" strokeWidth="4" paintOrder="stroke">{fmtDay(since)} {up ? '站上' : '跌破'}</text>
          </g>
        )}
        {ends.map((l) => (
          <g key={l.key}>
            <circle cx={x(n - 1)} cy={l.y} r="4" fill={l.stroke} />
            <text x={w - RIGHT + 14} y={l.ty} fontSize="13" fill="var(--color-mute)">{l.name}</text>
            <text x={w - RIGHT + 14} y={l.ty + 18} fontSize="15" fontWeight="500" fill="var(--color-ink)" className="num">{fmtNum(l.v)}</text>
          </g>
        ))}
        {at != null && (
          <g>
            <line x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM + 4} stroke="var(--color-edge)" />
            {LINES.map((l) => <circle key={l.key} cx={x(at)} cy={y(history[l.key][at])} r="4" fill={l.stroke} stroke="var(--color-surface)" strokeWidth="2" />)}
          </g>
        )}
      </svg>
      {at != null && (
        <div className="num pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-xs text-white" style={{ left: Math.min(Math.max(0, x(at) - 74), w - 156) }}>
          {fmtDay(history.dates[at])}　SPY {fmtNum(history.close[at])}<br />200 日均線 {fmtNum(history.m200[at])}
        </div>
      )}
    </figure>
  );
}
