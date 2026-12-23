import { PERIODS, QUADRANTS } from '../quant/indicators.js';
import { fmtNum, timeAgo } from '../lib/format.js';
import { useSettings } from '../lib/settings.jsx';
import Sparkline from './Sparkline.jsx';
import { Modal, Pct, Row, Tag } from './ui.jsx';

/** Detail view for one sector or theme ETF. */
export default function SectorDrawer({ group, stocks, news, benchReturns, onClose, onFilterNews, onOpenStock }) {
  const { tone } = useSettings();
  const q = QUADRANTS[group.quadrant];
  const members = (group.members ?? []).map(([sym, name, w]) => ({ sym, name, w, ...stocks[sym] })).sort((a, b) => b.chg1d - a.chg1d);
  const related = news.filter((n) => n.sectors.includes(group.ticker)).slice(0, 6);
  const path = group.quadHistory.map((h) => h.q).filter((x, i, a) => x !== a[i - 1]);

  return (
    <Modal
      side
      label={`${group.name} 詳情`}
      onClose={onClose}
      header={
        <>
          <h2 className="text-xl font-bold text-white">{group.name} <span className="text-base font-normal text-muted">{group.ticker}</span></h2>
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="num text-lg text-white">{fmtNum(group.price)}</span>
            <Pct value={group.returns['1D']} />
            <Tag color={q.color}>{q.label}</Tag>
          </div>
        </>
      }
    >
      <div className="mb-6">
        <Sparkline data={group.spark} width={380} height={70} fluid color={tone(group.spark[group.spark.length - 1] - group.spark[0]).hex} />
        <p className="mt-1 text-sm text-muted">近 60 個交易日收盤</p>
      </div>

      <table className="mb-6 w-full border-collapse border-b border-line/70">
        <thead>
          <tr className="border-b border-line-strong text-right text-sm text-muted">
            <th scope="col" className="py-2 text-left font-normal">期間</th>
            <th scope="col" className="font-normal">漲跌</th>
            <th scope="col" className="font-normal">比 SPY</th>
          </tr>
        </thead>
        <tbody>
          {PERIODS.map((p) => (
            <tr key={p.key} className="border-t border-line/70 text-right">
              <th scope="row" className="py-2 text-left font-normal text-fg">{p.label}</th>
              <td><Pct value={group.returns[p.key]} /></td>
              <td><Pct value={group.returns[p.key] - (benchReturns?.[p.key] ?? 0)} digits={1} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <H>輪動位置</H>
      <div className="mb-6 divide-y divide-line/70 border-y border-line/70">
        <Row label="近 12 週走過">{path.map((k, i) => <span key={i}>{i > 0 && ' → '}<span style={{ color: QUADRANTS[k].color }}>{QUADRANTS[k].label}</span></span>)}</Row>
        <Row label="相對強弱（100 = 和 SPY 一樣）"><span className="num">{group.ratio.toFixed(2)}</span></Row>
        <Row label="動能（100 = 持平）"><span className="num">{group.momentum.toFixed(2)}</span></Row>
      </div>

      {members.length > 0 && (
        <>
          <H>主要成分股（1 日）</H>
          <ul className="mb-6 divide-y divide-line/70 border-y border-line/70">
            {members.map((m) => (
              <li key={m.sym}>
                <button onClick={() => onOpenStock(m.sym)} className="flex min-h-10 w-full items-center gap-2 text-left hover:bg-ink-850">
                  <span className="w-16 shrink-0 font-semibold text-white">{m.sym}</span>
                  <span className="min-w-0 flex-1 truncate text-sm text-muted">{m.name}</span>
                  <span className="num text-sm text-muted">占 {m.w}%</span>
                  <Pct value={m.chg1d} className="w-18 text-right" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="flex items-center justify-between">
        <H>相關新聞</H>
        <button onClick={() => onFilterNews(group.ticker)} className="min-h-9 text-sm text-accent hover:underline">在新聞欄篩選</button>
      </div>
      {related.length ? (
        <ul className="divide-y divide-line/70 border-y border-line/70">
          {related.map((n) => (
            <li key={n.id} className="py-2.5">
              {n.url ? <a href={n.url} target="_blank" rel="noreferrer" lang={n.lang === 'en' ? 'en' : undefined} className="text-fg hover:underline">{n.title}</a> : <span className="text-fg">{n.title}</span>}
              <span className="block text-sm text-muted">{timeAgo(n.time)} · {n.source}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">目前沒有直接相關的新聞。</p>
      )}
    </Modal>
  );
}

const H = ({ children }) => <h3 className="mb-1.5 font-semibold text-white">{children}</h3>;
