import { useState } from 'react';
import { SECTORS } from '../config/universe.js';
import { chgColor, fmtPct } from '../lib/format.js';
import { useSettings } from '../lib/settings.jsx';
import { Panel, Seg, Pct } from './ui.jsx';

const FIELD_PERIOD = { chg1d: '1D', chg1w: '1W', chg1m: '1M' };
const FIELD_SCALE = { chg1d: 0.03, chg1w: 0.06, chg1m: 0.12 };

export default function Heatmap({ stocks, groups, onSelect, watchSet }) {
  const [field, setField] = useState('chg1d');
  const { up, down } = useSettings();
  const byTicker = Object.fromEntries(groups.map((g) => [g.ticker, g]));
  const scale = FIELD_SCALE[field];

  // Biggest sectors first so the grid reads like a market-cap map.
  const ordered = [...SECTORS].sort((a, b) => b.members.reduce((s, m) => s + m[2], 0) - a.members.reduce((s, m) => s + m[2], 0));

  return (
    <Panel
      title="板塊熱力圖"
      sub="方塊大小 ≈ 權重 · 點標題看板塊"
      actions={<Seg label="期間" value={field} onChange={setField} options={[['chg1d', '1日'], ['chg1w', '1週'], ['chg1m', '1月']]} />}
    >
      <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {ordered.map((s) => (
          <div key={s.ticker} className="rounded-lg border border-line bg-ink-950 p-1.5">
            <button
              onClick={() => onSelect?.(s.ticker)}
              className="mb-1 flex min-h-7 w-full items-baseline justify-between rounded px-1 text-xs hover:bg-ink-800"
            >
              <span className="font-semibold text-white">{s.name} <span className="font-normal text-muted">{s.ticker}</span></span>
              <Pct value={byTicker[s.ticker]?.returns[FIELD_PERIOD[field]]} digits={1} />
            </button>
            <div className="flex flex-wrap gap-0.5">
              {s.members.map(([sym, , w]) => {
                const st = stocks[sym];
                const v = st?.[field];
                return (
                  <div
                    key={sym}
                    title={`${st?.name ?? sym}  ${fmtPct(v)}${watchSet?.has(sym) ? '  ★ 自選' : ''}`}
                    className={`flex min-h-10 flex-col items-center justify-center overflow-hidden rounded px-1 text-[10px] leading-tight text-white ${watchSet?.has(sym) ? 'ring-2 ring-inset ring-amber-300' : ''}`}
                    style={{ flexGrow: w, flexBasis: `${Math.max(36, w * 4)}px`, background: chgColor(v, { scale, up: up.rgb, down: down.rgb }) }}
                  >
                    <span className="font-semibold">{watchSet?.has(sym) && '★'}{sym}</span>
                    <span className="num opacity-90">{fmtPct(v, 1)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <Legend scale={scale} />
    </Panel>
  );
}

function Legend({ scale }) {
  const { up, down } = useSettings();
  const steps = [-1, -0.5, 0, 0.5, 1];
  return (
    <div className="mt-3 flex items-center justify-end gap-1 text-[10px] text-muted">
      {steps.map((s) => (
        <div key={s} className="flex flex-col items-center gap-0.5">
          <div className="h-2.5 w-9 rounded-sm" style={{ background: chgColor(s * scale, { scale, up: up.rgb, down: down.rgb }) }} />
          <span className="num">{fmtPct(s * scale, 1)}</span>
        </div>
      ))}
    </div>
  );
}
