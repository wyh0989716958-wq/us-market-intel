import { useEffect } from 'react';
import { PERIODS, QUADRANTS } from '../quant/indicators.js';
import { fmtNum, timeAgo } from '../lib/format.js';
import { useSettings } from '../lib/settings.jsx';
import Sparkline from './Sparkline.jsx';
import { Pct } from './ui.jsx';

// V2: detail view for one sector / theme. Bottom sheet on mobile, side drawer on desktop.
export default function SectorDrawer({ group, stocks, news, benchReturns, onClose, onFilterNews }) {
  const { tone } = useSettings();

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!group) return null;
  const q = QUADRANTS[group.quadrant];
  const members = (group.members ?? []).map(([sym, name, w]) => ({ sym, name, w, ...stocks[sym] })).sort((a, b) => b.chg1d - a.chg1d);
  const related = news.filter((n) => n.sectors.includes(group.ticker)).slice(0, 6);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-black/60 sm:items-stretch" onClick={onClose}>
      <aside
        role="dialog"
        aria-label={`${group.name} 詳情`}
        className="scroll-thin max-h-[88vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-ink-900 p-4 sm:max-h-none sm:max-w-md sm:rounded-none sm:border-y-0 sm:border-r-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded bg-line-strong sm:hidden" />
        <div className="mb-4 flex items-start gap-3">
          <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: group.color }} />
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-white">{group.name} <span className="text-sm font-normal text-muted">{group.ticker} · {group.en}</span></h2>
            <div className="flex items-center gap-2 text-sm">
              <span className="num text-white">${fmtNum(group.price)}</span>
              <Pct value={group.returns['1D']} />
              <span className="rounded px-1.5 text-xs" style={{ color: q.color, background: `${q.color}1f` }}>{q.label} {q.en}</span>
            </div>
          </div>
          <button onClick={onClose} className="ml-auto min-h-8 min-w-8 rounded-lg text-muted hover:bg-ink-800 hover:text-white" aria-label="關閉">✕</button>
        </div>

        <div className="mb-4 rounded-lg border border-line bg-ink-950 p-3">
          <Sparkline data={group.spark} width={380} height={70} fluid color={tone(group.spark[group.spark.length - 1] - group.spark[0]).hex} />
          <p className="mt-1 text-[11px] text-muted">近 60 個交易日收盤</p>
        </div>

        <h3 className="mb-2 text-xs font-semibold text-muted">報酬 vs SPY</h3>
        <div className="mb-4 grid grid-cols-3 gap-1.5">
          {PERIODS.map((p) => {
            const rel = group.returns[p.key] - (benchReturns?.[p.key] ?? 0);
            return (
              <div key={p.key} className="rounded-lg border border-line bg-ink-950 px-2 py-1.5">
                <div className="text-[11px] text-muted">{p.label}</div>
                <Pct value={group.returns[p.key]} className="text-sm" />
                <div className="text-[10px] text-muted">相對 <Pct value={rel} digits={1} /></div>
              </div>
            );
          })}
        </div>

        <h3 className="mb-2 text-xs font-semibold text-muted">象限軌跡（近 12 週，左舊右新）</h3>
        <div className="mb-4 flex gap-0.5">
          {group.quadHistory.map((h) => (
            <div key={h.date} title={`${h.date} ${QUADRANTS[h.q].label}`} className="h-5 flex-1 rounded-sm" style={{ background: QUADRANTS[h.q].color, opacity: 0.8 }} />
          ))}
        </div>

        <div className="mb-4 grid grid-cols-3 gap-1.5 text-center text-xs">
          <Stat label="RS-Ratio" value={group.ratio.toFixed(2)} />
          <Stat label="RS-Mom" value={group.momentum.toFixed(2)} />
          <Stat label="資金流(估)" value={`${group.flow >= 0 ? '+' : ''}${group.flow.toFixed(2)}σ`} cls={tone(group.flow).text} />
        </div>

        {members.length > 0 && (
          <>
            <h3 className="mb-2 text-xs font-semibold text-muted">主要成分股（1 日）</h3>
            <ul className="mb-4 divide-y divide-line/60 rounded-lg border border-line bg-ink-950 text-sm">
              {members.map((m) => (
                <li key={m.sym} className="flex items-center gap-2 px-3 py-1.5">
                  <span className="w-14 font-semibold text-white">{m.sym}</span>
                  <span className="truncate text-xs text-muted">{m.name}</span>
                  <span className="ml-auto text-[11px] text-muted num">權重 {m.w}%</span>
                  <Pct value={m.chg1d} className="w-16 text-right" />
                </li>
              ))}
            </ul>
          </>
        )}

        <div className="mb-2 flex items-center">
          <h3 className="text-xs font-semibold text-muted">相關新聞</h3>
          <button onClick={() => onFilterNews(group.ticker)} className="ml-auto min-h-7 text-xs text-accent hover:underline">在新聞欄篩選 →</button>
        </div>
        {related.length ? (
          <ul className="space-y-1.5">
            {related.map((n) => (
              <li key={n.id} className="rounded-lg border border-line bg-ink-950 px-3 py-2 text-sm">
                <span className="text-fg">{n.title}</span>
                <span className="ml-2 text-[11px] text-muted">{timeAgo(n.time)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">目前沒有直接相關的新聞。</p>
        )}
      </aside>
    </div>
  );
}

function Stat({ label, value, cls = 'text-white' }) {
  return (
    <div className="rounded-lg border border-line bg-ink-950 py-1.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={`num ${cls}`}>{value}</div>
    </div>
  );
}
