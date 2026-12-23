import { useEffect, useMemo, useRef, useState } from 'react';
import { QUADRANTS } from '../quant/indicators.js';
import { Block, Tabs } from './ui.jsx';

const PAD = 34;
// Coordinate width follows the rendered width (clamped), so text stays ~12px on phones
// instead of shrinking with a fixed 640-wide viewBox (QA-2 finding N-01).

function useChartSize() {
  const ref = useRef(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.round(Math.min(720, Math.max(260, e.contentRect.width)))));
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
  const H = Math.round(width * (width < 500 ? 1.15 : 0.8));

  const shown = useMemo(() => groups.filter((g) => universe === 'all' || g.kind === universe), [groups, universe]);

  const domain = useMemo(() => {
    let m = 2.5;
    for (const g of shown) for (const p of g.trail.slice(-tail)) m = Math.max(m, Math.abs(p.ratio - 100), Math.abs(p.momentum - 100));
    return m * 1.12;
  }, [shown, tail]);

  const sx = (r) => PAD + ((r - (100 - domain)) / (2 * domain)) * (W - 2 * PAD);
  const sy = (m) => H - PAD - ((m - (100 - domain)) / (2 * domain)) * (H - 2 * PAD);
  // Put each name on the first side of its dot where it does not cover another name or dot.
  const labels = useMemo(() => {
    const heads = shown.map((g) => [sx(g.trail.at(-1).ratio), sy(g.trail.at(-1).momentum)]);
    const taken = heads.map(([x, y]) => [x - 8, y - 8, x + 8, y + 8]);
    return Object.fromEntries(shown.map((g, i) => {
      const [x, y] = heads[i];
      const w = g.ticker.length * 9 + 2;
      const spots = [[x + 11, y + 4.5], [x - 11 - w, y + 4.5], [x - w / 2, y - 13], [x - w / 2, y + 22], [x + 7, y - 10], [x + 7, y + 19], [x - 7 - w, y - 10], [x - 7 - w, y + 19], [x - w / 2, y - 27], [x - w / 2, y + 36]];
      const box = ([a, b]) => [a, b - 12, a + w, b + 3];
      const over = (s) => taken.map((t, k) => (k !== i && box(s)[0] < t[2] && box(s)[2] > t[0] && box(s)[1] < t[3] && box(s)[3] > t[1] ? (k < heads.length ? 1 : 3) : 0));
      const hits = (s) => over(s).reduce((t, v) => t + v, 0) + (box(s)[2] > W - PAD / 2 ? 3 : 0); // hiding another name is worse than touching a dot
      const spot = spots.find((s) => !hits(s)) ?? spots.reduce((a, b) => (hits(b) < hits(a) ? b : a));
      taken.push(box(spot));
      return [g.ticker, spot];
    }));
  }, [shown, tail, W]);
  const cx = sx(100);
  const cy = sy(100);
  const hovered = shown.find((g) => g.ticker === hover);

  // QA-2 N-02: never re-order nodes on hover. Moving a DOM node between mousedown and
  // mouseup swallows the click, so the drawer would not open. The hovered series is
  // redrawn as a non-interactive overlay instead.
  const ordered = shown;

  return (
    <Block
      title="相對輪動圖"
      actions={
        <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
          <Tabs minor label="標的範圍" value={universe} onChange={setUniverse} options={[['sector', '11 大板塊'], ['theme', '重點族群'], ['all', '全部']]} />
          <Tabs minor label="尾巴長度" value={tail} onChange={setTail} options={[[4, '4 週'], [6, '6 週'], [10, '10 週']]} />
        </div>
      }
    >
      <div ref={boxRef} className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none" role="group" aria-label="相對輪動圖" onMouseLeave={() => setHover(null)}>
        <rect x={cx} y={PAD} width={W - PAD - cx} height={cy - PAD} fill={QUADRANTS.leading.color} opacity="0.08" />
        <rect x={cx} y={cy} width={W - PAD - cx} height={H - PAD - cy} fill={QUADRANTS.weakening.color} opacity="0.08" />
        <rect x={PAD} y={cy} width={cx - PAD} height={H - PAD - cy} fill={QUADRANTS.lagging.color} opacity="0.08" />
        <rect x={PAD} y={PAD} width={cx - PAD} height={cy - PAD} fill={QUADRANTS.improving.color} opacity="0.08" />
        {/* light grid */}
        {[-0.5, 0.5].map((f) => (
          <g key={f} stroke="#0a0a0a0f">
            <line x1={cx + f * (W - 2 * PAD)} x2={cx + f * (W - 2 * PAD)} y1={PAD} y2={H - PAD} />
            <line x1={PAD} x2={W - PAD} y1={cy + f * (H - 2 * PAD)} y2={cy + f * (H - 2 * PAD)} />
          </g>
        ))}
        <line x1={cx} x2={cx} y1={PAD} y2={H - PAD} stroke="#0a0a0a40" />
        <line x1={PAD} x2={W - PAD} y1={cy} y2={cy} stroke="#0a0a0a40" />

        <QuadLabel x={W - PAD - 8} y={PAD + 20} anchor="end" q="leading" />
        <QuadLabel x={W - PAD - 8} y={H - PAD - 10} anchor="end" q="weakening" />
        <QuadLabel x={PAD + 8} y={H - PAD - 10} anchor="start" q="lagging" />
        <QuadLabel x={PAD + 8} y={PAD + 20} anchor="start" q="improving" />
        <text x={W - PAD} y={H - 10} textAnchor="end" fill="#59534d" fontSize="13">相對強弱 →</text>
        <text x={PAD} y={PAD - 12} fill="#59534d" fontSize="13">↑ 動能</text>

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
              <circle cx={sx(head.ratio)} cy={sy(head.momentum)} r="6.5" fill={g.color} stroke="#f9f8f6" strokeWidth="2" />
            </g>
          );
        })}

        {/* Names sit above every line and dot, so none is covered. */}
        <g pointerEvents="none" fill="#0a0a0a" fontSize="13" fontWeight="500" paintOrder="stroke" stroke="#f9f8f6" strokeWidth="4" strokeLinejoin="round">
          {shown.map((g) => (
            <text key={g.ticker} x={labels[g.ticker][0]} y={labels[g.ticker][1]} opacity={hover && hover !== g.ticker ? 0.18 : 1}>{g.ticker}</text>
          ))}
        </g>

        {hovered && (
          <g pointerEvents="none">
            <polyline points={hovered.trail.slice(-tail).map((p) => `${sx(p.ratio)},${sy(p.momentum)}`).join(' ')} fill="none" stroke={hovered.color} strokeWidth="2.5" strokeLinejoin="round" />
            <circle cx={sx(hovered.ratio)} cy={sy(hovered.momentum)} r="7.5" fill={hovered.color} stroke="#f9f8f6" strokeWidth="2" />
          </g>
        )}
        {hovered && <Tooltip g={hovered} x={sx(hovered.ratio)} y={sy(hovered.momentum)} W={W} H={H} />}
      </svg>
      </div>
      <p className="mt-2 text-sm text-mute">每個圓點是一個板塊和 SPY 比的位置，尾巴是前幾週走過的路。點圓點看詳情。</p>
    </Block>
  );
}

function Tooltip({ g, x, y, W, H }) {
  const w = 184;
  const h = 70;
  const tx = x + w + 16 > W ? x - w - 12 : x + 12;
  const ty = Math.min(Math.max(PAD, y - h - 10), H - PAD - h);
  const q = QUADRANTS[g.quadrant];
  return (
    <g pointerEvents="none">
      <rect x={tx} y={ty} width={w} height={h} rx="8" fill="#0a0a0a" />
      <text x={tx + 10} y={ty + 20} fill="#fff" fontSize="13" fontWeight="500">{g.ticker} <tspan fill="#ffffffb3" fontWeight="400">{g.name}</tspan></text>
      <text x={tx + 10} y={ty + 40} fill="#ffffffb3" fontSize="13">相對強弱 <tspan fill="#fff">{g.ratio.toFixed(1)}</tspan>　動能 <tspan fill="#fff">{g.momentum.toFixed(1)}</tspan></text>
      <circle cx={tx + 14} cy={ty + 55} r="4" fill={q.color} />
      <text x={tx + 24} y={ty + 59.5} fill="#fff" fontSize="13">{q.label}</text>
    </g>
  );
}

function QuadLabel({ x, y, anchor, q }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fill="#59534d" fontSize="13" fontWeight="500">
      {QUADRANTS[q].label}
    </text>
  );
}
