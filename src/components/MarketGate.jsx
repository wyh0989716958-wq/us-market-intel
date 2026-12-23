import { fmtNum } from '../lib/format.js';
import { fmtDay } from '../lib/intel.js';
import Icon from './Icon.jsx';

/** Condition 4 of the rule decides whether anything may be bought, so it comes before every list (D-028). */
export default function MarketGate({ intel }) {
  const m = intel.market;
  const gap = m.close / m.m200 - 1;
  const tone = m.up ? { color: '#22c55e', icon: 'check' } : { color: '#fbbf24', icon: 'pause' };

  return (
    <section className="panel flex flex-wrap items-center gap-x-6 gap-y-3 p-3 sm:p-4" aria-label="大盤燈號">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" style={{ color: tone.color, background: `${tone.color}1f` }}>
        <Icon name={tone.icon} className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="text-lg font-semibold" style={{ color: tone.color }}>{m.up ? '大盤條件成立，可以找買點' : '大盤偏弱，先觀察，不買'}</h2>
        <p className="text-sm leading-relaxed text-muted">
          {m.up
            ? `SPY 收在 200 日均線上${m.since ? `，從 ${fmtDay(m.since)} 開始` : ''}。`
            : `SPY 收在 200 日均線下${m.since ? `，從 ${fmtDay(m.since)} 開始` : ''}。收盤站回 ${fmtNum(m.m200)} 以上才能買，下面的名單先當觀察名單。`}
        </p>
      </div>
      <dl className="flex gap-6 text-right">
        <Num label={`SPY ${fmtDay(m.date)} 收盤`}>{fmtNum(m.close)}</Num>
        <Num label="200 日均線">{fmtNum(m.m200)}</Num>
        <Num label="差距" color={tone.color}>{`${gap >= 0 ? '+' : ''}${(gap * 100).toFixed(1)}%`}</Num>
      </dl>
    </section>
  );
}

function Num({ label, color, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="num text-lg text-white" style={{ color }}>{children}</dd>
    </div>
  );
}
