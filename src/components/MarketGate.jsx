import { fmtNum, fmtSigned } from '../lib/format.js';
import { fmtDay } from '../lib/intel.js';
import Icon from './Icon.jsx';
import GateChart from './GateChart.jsx';

/** Condition 4 of the rule decides whether anything may be bought, so it comes before every list (D-028). */
export default function MarketGate({ intel }) {
  const m = intel.market;
  const gap = m.close / m.m200 - 1;
  const color = m.up ? '#1a9e4b' : '#c98a00';
  const since = m.since ? `，從 ${fmtDay(m.since)} 開始` : '';

  return (
    <section className="card grid items-center gap-x-10 gap-y-6 p-5 md:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]" aria-label="大盤燈號">
      <div className="min-w-0">
        <div className="flex items-center gap-4">
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sec2">
            <Icon name={m.up ? 'check' : 'pause'} className="h-6 w-6" />
            <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface" style={{ background: color }} />
          </span>
          <h2 className="text-xl font-medium">{m.up ? '可以找買點' : '先觀察，不買'}</h2>
        </div>
        <p className="mt-3 text-mute">
          {m.up ? `大盤收在 200 日均線上${since}。四項條件都成立的股票，才照腳本買。` : `大盤收在 200 日均線下${since}。SPY 收盤站回 ${fmtNum(m.m200)} 以上才能買，現在的名單先當觀察名單。`}
        </p>
        <dl className="mt-3 divide-y divide-hair border-t border-hair">
          <Line label={`SPY ${fmtDay(m.date)} 收盤`}>{fmtNum(m.close)}</Line>
          <Line label="200 日均線">{fmtNum(m.m200)}</Line>
          <Line label={gap >= 0 ? '高出均線' : '離均線還差'}>{gap >= 0 ? `${fmtSigned(gap * 100, 1)}%` : `${((m.m200 / m.close - 1) * 100).toFixed(1)}%`}</Line>
          {intel.live && <Line label="SPY 現價（盤中）">{fmtNum(m.price)}</Line>}
        </dl>
      </div>
      {m.history && <GateChart history={m.history} since={m.since} up={m.up} />}
    </section>
  );
}

function Line({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-sm text-mute">{label}</dt>
      <dd className="num font-medium">{children}</dd>
    </div>
  );
}
