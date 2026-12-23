import { useState } from 'react';
import { SECTORS } from '../config/universe.js';
import { chgColor, chgInk, fmtPct } from '../lib/format.js';
import { useSettings } from '../lib/settings.jsx';
import { Panel, Seg, Pct } from './ui.jsx';
import Icon from './Icon.jsx';

const FIELD_PERIOD = { chg1d: '1D', chg1w: '1W', chg1m: '1M' };
const FIELD_SCALE = { chg1d: 0.03, chg1w: 0.06, chg1m: 0.12 };

export default function Heatmap({ stocks, groups, intel, onSelect, onOpenStock, watchSet }) {
  const [field, setField] = useState('chg1d');
  const { up, down } = useSettings();
  const byTicker = Object.fromEntries(groups.map((g) => [g.ticker, g]));
  const opts = { scale: FIELD_SCALE[field], up: up.rgb, down: down.rgb };

  // Biggest sectors first so the grid reads like a market-cap map.
  const ordered = [...SECTORS].sort((a, b) => b.members.reduce((s, m) => s + m[2], 0) - a.members.reduce((s, m) => s + m[2], 0));

  return (
    <Panel
      title="板塊熱力圖"
      sub="方塊大小約等於權重"
      actions={<Seg label="期間" value={field} onChange={setField} options={[['chg1d', '1日'], ['chg1w', '1週'], ['chg1m', '1月']]} />}
    >
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 min-[480px]:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {ordered.map((s) => (
          <div key={s.ticker}>
            <button onClick={() => onSelect(s.ticker)} className="flex min-h-9 w-full items-center justify-between gap-2 rounded px-1 text-sm hover:bg-ink-800">
              <span className="truncate font-semibold text-white">{s.name} <span className="font-normal text-muted">{s.ticker}</span></span>
              <Pct value={byTicker[s.ticker]?.returns[FIELD_PERIOD[field]]} digits={1} />
            </button>
            <div className="flex flex-wrap gap-0.5">
              {s.members.map(([sym, , w]) => {
                const st = stocks[sym];
                const v = st?.[field];
                const watched = watchSet.has(sym);
                return (
                  <button
                    key={sym}
                    onClick={() => onOpenStock(sym)}
                    disabled={!intel?.stocks[sym]}
                    title={st?.name ?? sym}
                    aria-label={`${sym} ${fmtPct(v)}${watched ? '，自選股' : ''}`}
                    className="flex min-h-11 flex-col items-center justify-center overflow-hidden rounded px-1 text-xs leading-tight enabled:hover:ring-2 enabled:hover:ring-inset enabled:hover:ring-white/70 disabled:cursor-default"
                    style={{ flexGrow: w, flexBasis: `${Math.max(42, w * 4)}px`, background: chgColor(v, opts), color: chgInk(v, opts) }}
                  >
                    <span className="flex items-center gap-0.5 font-semibold">{watched && <Icon name="star" filled className="h-3 w-3" />}{sym}</span>
                    <span className="num">{fmtPct(v, 1)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <Legend opts={opts} />
    </Panel>
  );
}

function Legend({ opts }) {
  return (
    <div className="mt-3 flex items-center justify-end gap-1 text-xs text-muted">
      {[-1, -0.5, 0, 0.5, 1].map((s) => (
        <div key={s} className="flex flex-col items-center gap-0.5">
          <div className="h-2.5 w-12 rounded-sm" style={{ background: chgColor(s * opts.scale, opts) }} />
          <span className="num">{fmtPct(s * opts.scale, 1)}</span>
        </div>
      ))}
    </div>
  );
}
