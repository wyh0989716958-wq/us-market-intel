import { useEffect, useMemo, useRef, useState } from 'react';
import { QUADRANTS } from '../quant/indicators.js';
import { Panel, Seg } from './ui.jsx';

const PAD = 34;
// Coordinate width follows the rendered width (clamped), so text stays ~12px on phones
// instead of shrinking with a fixed 640-wide viewBox (QA-2 finding N-01).

function useChartSize() {
  const ref = useRef(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.round(Math.min(720, Math.max(340, e.contentRect.width)))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export default function RRGChart({ groups, onSelect }) {
  const [universe, setUniverse] = useState('sector');
  const [tail, setTail] = useState(6);
  const [hover, setHover] = useState(null);
  const [boxRef, width] = useChartSize();
  const W = width;
  const H = Math.round(width * (width < 500 ? 0.95 : 0.8));

  const shown = useMemo(() => groups.filter((g) => universe === 'all' || g.kind === universe), [groups, universe]);

  const domain = useMemo(() => {
    let m = 2.5;
    for (const g of shown) for (const p of g.trail.slice(-tail)) m = Math.max(m, Math.abs(p.ratio - 100), Math.abs(p.momentum - 100));
    return m * 1.12;
  }, [shown, tail]);

  const sx = (r) => PAD + ((r - (100 - domain)) / (2 * domain)) * (W - 2 * PAD);
  const sy = (m) => H - PAD - ((m - (100 - domain)) / (2 * domain)) * (H - 2 * PAD);
  const cx = sx(100);
  const cy = sy(100);
  const hovered = shown.find((g) => g.ticker === hover);

  // QA-2 N-02: never re-order nodes on hover. Moving a DOM node between mousedown and
  // mouseup swallows the click, so the drawer would not open. The hovered series is
  // redrawn as a non-interactive overlay instead.
  const ordered = shown;

  return (
    <Panel
      title="相對輪動圖 RRG"
      sub="和 SPY 比，點選看詳情"
      actions={
        <div className="flex flex-wrap gap-2">
          <Seg label="標的範圍" value={universe} onChange={setUniverse} options={[['sector', '11 大板塊'], ['theme', '重點族群'], ['all', '全部']]} />
          <Seg label="尾巴長度" value={tail} onChange={setTail} options={[[4, '4週'], [6, '6週'], [10, '10週']]} />
        </div>
      }
    >
      <div ref={boxRef} className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="group" aria-label="相對輪動圖" onMouseLeave={() => setHover(null)}>
        <rect x={cx} y={PAD} width={W - PAD - cx} height={cy - PAD} fill={QUADRANTS.leading.color} opacity="0.07" />
        <rect x={cx} y={cy} width={W - PAD - cx} height={H - PAD - cy} fill={QUADRANTS.weakening.color} opacity="0.07" />
        <rect x={PAD} y={cy} width={cx - PAD} height={H - PAD - cy} fill={QUADRANTS.lagging.color} opacity="0.07" />
        <rect x={PAD} y={PAD} width={cx - PAD} height={cy - PAD} fill={QUADRANTS.improving.color} opacity="0.07" />
        {/* light grid */}
        {[-0.5, 0.5].map((f) => (
          <g key={f} stroke="#1a212b">
            <line x1={cx + f * (W - 2 * PAD)} x2={cx + f * (W - 2 * PAD)} y1={PAD} y2={H - PAD} />
            <line x1={PAD} x2={W - PAD} y1={cy + f * (H - 2 * PAD)} y2={cy + f * (H - 2 * PAD)} />
          </g>
        ))}
        <line x1={cx} x2={cx} y1={PAD} y2={H - PAD} stroke="#2d3644" />
        <line x1={PAD} x2={W - PAD} y1={cy} y2={cy} stroke="#2d3644" />

        <QuadLabel x={W - PAD - 8} y={PAD + 20} anchor="end" q="leading" />
        <QuadLabel x={W - PAD - 8} y={H - PAD - 10} anchor="end" q="weakening" />
        <QuadLabel x={PAD + 8} y={H - PAD - 10} anchor="start" q="lagging" />
        <QuadLabel x={PAD + 8} y={PAD + 20} anchor="start" q="improving" />
        <text x={W - PAD} y={H - 10} textAnchor="end" fill="#7d8590" fontSize="12">相對強弱 →</text>
        <text x={PAD} y={PAD - 12} fill="#7d8590" fontSize="12">↑ 動能</text>

        {ordered.map((g) => {
          const pts = g.trail.slice(-tail);
          const head = pts[pts.length - 1];
          const dim = hover && hover !== g.ticker;
          return (
            <g
              key={g.ticker}
              opacity={dim ? 0.18 : 1}
              className="cursor-pointer transition-opacity"
              role="button"
              tabIndex={0}
              aria-label={`${g.name}，${QUADRANTS[g.quadrant].label}`}
              onMouseEnter={() => setHover(g.ticker)}
              onFocus={() => setHover(g.ticker)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect(g.ticker)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                onSelect(g.ticker);
              }}
            >
              <polyline points={pts.map((p) => `${sx(p.ratio)},${sy(p.momentum)}`).join(' ')} fill="none" stroke={g.color} strokeWidth={hover === g.ticker ? 2.5 : 1.6} opacity="0.65" strokeLinejoin="round" />
              {pts.slice(0, -1).map((p, i) => (
                <circle key={i} cx={sx(p.ratio)} cy={sy(p.momentum)} r="2.2" fill={g.color} opacity={0.3 + (0.5 * i) / pts.length} />
              ))}
              {/* Larger invisible hit target for touch */}
              <circle cx={sx(head.ratio)} cy={sy(head.momentum)} r="16" fill="transparent" />
              <circle cx={sx(head.ratio)} cy={sy(head.momentum)} r="6.5" fill={g.color} stroke="#07090d" strokeWidth="2" />
              <text x={sx(head.ratio) + 9} y={sy(head.momentum) + 4} fill="#e6edf3" fontSize="12.5" fontWeight="700" paintOrder="stroke" stroke="#07090d" strokeWidth="3">
                {g.ticker}
              </text>
            </g>
          );
        })}

        {hovered && (
          <g pointerEvents="none">
            <polyline points={hovered.trail.slice(-tail).map((p) => `${sx(p.ratio)},${sy(p.momentum)}`).join(' ')} fill="none" stroke={hovered.color} strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx={sx(hovered.ratio)} cy={sy(hovered.momentum)} r="7.5" fill={hovered.color} stroke="#fff" strokeWidth="1.5" />
          </g>
        )}
        {hovered && <Tooltip g={hovered} x={sx(hovered.ratio)} y={sy(hovered.momentum)} W={W} H={H} />}
      </svg>
      </div>
    </Panel>
  );
}

function Tooltip({ g, x, y, W, H }) {
  const w = 168;
  const h = 70;
  const tx = x + w + 16 > W ? x - w - 12 : x + 12;
  const ty = Math.min(Math.max(PAD, y - h - 10), H - PAD - h);
  const q = QUADRANTS[g.quadrant];
  return (
    <g pointerEvents="none">
      <rect x={tx} y={ty} width={w} height={h} rx="8" fill="#0d1117" stroke="#2d3644" />
      <text x={tx + 10} y={ty + 20} fill="#fff" fontSize="13" fontWeight="700">{g.ticker} <tspan fill="#9aa4af" fontWeight="400">{g.name}</tspan></text>
      <text x={tx + 10} y={ty + 40} fill="#9aa4af" fontSize="12">相對強弱 <tspan fill="#e6edf3">{g.ratio.toFixed(1)}</tspan>　動能 <tspan fill="#e6edf3">{g.momentum.toFixed(1)}</tspan></text>
      <text x={tx + 10} y={ty + 59} fill={q.color} fontSize="12" fontWeight="600">{q.label}</text>
    </g>
  );
}

function QuadLabel({ x, y, anchor, q }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill={QUADRANTS[q].color} fontSize="13" fontWeight="700" opacity="0.85">
      {QUADRANTS[q].label}
    </text>
  );
}
