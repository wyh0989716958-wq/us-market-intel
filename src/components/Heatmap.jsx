import { useState } from 'react';
import { SECTORS } from '../config/universe.js';
import { chgColor, chgInk, fmtPct } from '../lib/format.js';
import { useSettings } from '../lib/settings.jsx';
import { Block, Tabs, Pct } from './ui.jsx';
import Icon from './Icon.jsx';

const FIELD_PERIOD = { chg1d: '1D', chg1w: '1W', chg1m: '1M' };
const FIELD_SCALE = { chg1d: 0.03, chg1w: 0.06, chg1m: 0.12 };
const TALL = 136;
/** Two rows, each as tall as its share of the weight, so the area of a cell follows its weight. */
function rowsOf(members) {
  const list = [...members].sort((a, b) => b[2] - a[2]);
  const rows = [list.slice(0, Math.floor(list.length / 2)), list.slice(Math.floor(list.length / 2))];
  const sum = (r) => r.reduce((t, m) => t + m[2], 0);
  return rows.map((r) => ({ r, h: Math.max(46, Math.round((TALL * sum(r)) / sum(list))) }));
}

export default function Heatmap({ stocks, groups, intel, onSelect, onOpenStock, watchSet }) {
  const [field, setField] = useState('chg1d');
  const { up, down } = useSettings();
  const byTicker = Object.fromEntries(groups.map((g) => [g.ticker, g]));
  const opts = { scale: FIELD_SCALE[field], up: up.rgb, down: down.rgb };

  // Biggest sectors first so the grid reads like a market-cap map.
  const ordered = [...SECTORS].sort((a, b) => b.members.reduce((s, m) => s + m[2], 0) - a.members.reduce((s, m) => s + m[2], 0));

  return (
    <Block
      title="板塊熱力圖"
      note="方塊大小約等於權重"
      actions={<Tabs minor label="期間" value={field} onChange={setField} options={[['chg1d', '1 日'], ['chg1w', '1 週'], ['chg1m', '1 月']]} />}
    >
      <div className="grid grid-cols-1 gap-x-5 gap-y-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
        {ordered.map((s) => (
          <div key={s.ticker}>
            <button onClick={() => onSelect(s.ticker)} className="flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-1 text-sm transition-colors hover:bg-sec2">
              <span className="truncate font-medium">{s.name} <span className="font-normal text-mute">{s.ticker}</span></span>
              <Pct value={byTicker[s.ticker]?.returns[FIELD_PERIOD[field]]} digits={1} />
            </button>
            {rowsOf(s.members).map(({ r, h }, k) => (
            <div key={k} className="mb-0.5 flex gap-0.5" style={{ height: h }}>
              {r.map(([sym, , w]) => {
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
                    className="flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-md px-1 text-xs leading-tight enabled:hover:ring-2 enabled:hover:ring-inset enabled:hover:ring-ink disabled:cursor-default"
                    style={{ flex: `${w} 1 44px`, background: chgColor(v, opts), color: chgInk(v, opts) }}
                  >
                    <span className="flex items-center gap-0.5 font-medium">{watched && <Icon name="star" filled className="h-3 w-3" />}{sym}</span>
                    <span className="num">{fmtPct(v, 1)}</span>
                  </button>
                );
              })}
            </div>
            ))}
          </div>
        ))}
      </div>
      <Legend opts={opts} />
    </Block>
  );
}

function Legend({ opts }) {
  return (
    <div className="mt-3 flex items-center justify-end gap-1 text-xs text-mute">
      {[-1, -0.5, 0, 0.5, 1].map((s) => (
        <div key={s} className="flex flex-col items-center gap-0.5">
          <div className="h-2.5 w-12 rounded-sm" style={{ background: chgColor(s * opts.scale, opts) }} />
          <span className="num">{fmtPct(s * opts.scale, 1)}</span>
        </div>
      ))}
    </div>
  );
}
