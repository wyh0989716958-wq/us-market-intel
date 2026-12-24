import { fmtNum, fmtSigned } from '../lib/format.js';
import { fmtDay } from '../lib/intel.js';
import Icon from './Icon.jsx';

/** Condition 4 of the rule decides whether anything may be bought, so it stands above every list (D-028). */
export default function MarketGate({ intel, onTab }) {
  const m = intel.market;
  const gap = m.up ? m.close / m.m200 - 1 : m.m200 / m.close - 1;
  const since = m.since ? `從 ${fmtDay(m.since)} 起` : '';
  const facts = [
    [`SPY ${fmtDay(m.date)} 收盤`, fmtNum(m.close)],
    ['200 日均線', fmtNum(m.m200)],
    [m.up ? '高出均線' : '離均線還差', m.up ? `${fmtSigned(gap * 100, 1)}%` : `${(gap * 100).toFixed(1)}%`],
    ...(intel.live ? [['盤中現價', fmtNum(m.price)]] : []),
  ];

  return (
    <section className="card flex flex-wrap items-center gap-x-8 gap-y-4 px-5 py-4 md:px-6" aria-label="大盤燈號">
      <div className="flex min-w-0 flex-1 basis-80 items-center gap-4">
        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sec2">
          <Icon name={m.up ? 'check' : 'pause'} className="h-6 w-6" />
          <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-surface" style={{ background: m.up ? '#1a9e4b' : '#c98a00' }} />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-medium">{m.up ? '可以找買點' : '大盤偏弱，最多買一半'}</h2>
          <p className="mt-0.5 text-sm text-mute">
            {m.up ? `大盤${since}收在 200 日均線上。條件都成立的股票，照腳本買。` : `大盤${since}收在 200 日均線下，SPY 收盤站回 ${fmtNum(m.m200)} 以上才買正常的量。`}
            <a href="#more" onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); onTab('more'); }} className="ml-1 whitespace-nowrap text-ink underline decoration-edge underline-offset-4 hover:decoration-ink">看走勢</a>
          </p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-2 max-sm:w-full sm:flex">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="whitespace-nowrap text-sm text-mute">{label}</dt>
            <dd className="num text-lg font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
