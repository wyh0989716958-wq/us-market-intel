import { useMemo } from 'react';
import { PHASES, REACH, groupRows, inPhase, moneyStory, phaseKey } from '../lib/intel.js';
import { btn, Status } from './ui.jsx';
import Logo from './Logo.jsx';

const ROWS = 6;

/** Home: which groups the money is in right now, and which stocks there could be next (V7, D-043). */
export default function MoneyCard({ intel, watch, onOpenStock, onOpenGroup, onTab }) {
  const rows = useMemo(() => groupRows(intel, watch.set), [intel, watch.set]);
  const [into, fresh, out] = ['inflow', 'warming', 'outflow'].map((p) => inPhase(rows, p));
  const leaving = rows.filter((r) => r.watched.length && ['outflow', 'cooling'].includes(phaseKey(r))).flatMap((r) => r.watched);
  // The largest flow is often a group that always attracts money: worth a word, but it is no news.
  const largest = rows.reduce((a, b) => ((b.f20 ?? 0) > (a?.f20 ?? 0) ? b : a), null);
  const open = { onOpenStock, onOpenGroup };

  return (
    <section className="card min-w-0 p-5 md:p-6" aria-labelledby="money-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="money-title" className="text-xl font-medium">資金現在在哪裡</h2>
        <button onClick={() => onTab('groups')} className={`${btn('quiet', true)} -mr-4`}>看資金流向</button>
      </div>
      <p className="mt-2 text-mute">{moneyStory(intel) ?? '用股價和成交金額估算，和每個族群自己過去一年比。'}</p>

      {into.length > 0 && <Rows phase="inflow" title="近一個月流入最多" rows={into.slice(0, ROWS)} most={into[0].f20} {...open} />}
      {largest && phaseKey(largest) === 'neutral' && <p className="mt-1 border-t border-hair pt-2 text-sm text-mute">{largest.name}的流入量最大，但和它平常差不多，不算新的變化。</p>}
      {fresh.length > 0 && <Rows phase="warming" title="近一週剛開始流入" rows={fresh.slice(0, into.length > 3 ? 3 : ROWS)} {...open} />}
      {!into.length && !fresh.length && <p className="mt-4">目前沒有明顯流入的族群。</p>}

      {out.length > 0 && (
        <>
          <PhaseHead phase="outflow" title="近一個月流出最多" />
          <p className="-ml-2 flex flex-wrap">
            {out.slice(0, 5).map((r) => <button key={r.key} onClick={() => onOpenGroup(r.key)} className="min-h-9 rounded-full px-2 underline-offset-4 transition-colors hover:bg-sec2">{r.name}</button>)}
          </p>
        </>
      )}
      {leaving.length > 0 && <p className="mt-1 text-sm">你的自選股 {leaving.slice(0, 5).join('、')} 所在的族群，資金正在流出。</p>}
      <p className="mt-3 border-t border-hair pt-3 text-sm text-mute">有圓點的在標的名單裡；寫百分比的，離高點還差那麼多。資金是估算的，不是買進條件。</p>
    </section>
  );
}

const PhaseHead = ({ phase, title, children }) => (
  <div className="mb-0.5 mt-4 flex items-baseline justify-between gap-3 text-sm text-mute">
    <h3><Status color={PHASES[phase].color}>{title}</Status></h3>
    {children}
  </div>
);

function Rows({ phase, title, rows, most, onOpenStock, onOpenGroup }) {
  return (
    <>
      <PhaseHead phase={phase} title={title}>{most > 0 && <span>線越長，流入越多</span>}</PhaseHead>
      {/* One grid for all rows: the bars can only be compared when every name column is equally wide. */}
      <ul className="grid grid-cols-[minmax(0,1fr)_auto]">
        {rows.map((r) => {
          const picks = r.cands.length ? r.cands : r.near.filter((x) => x.gap <= REACH);
          return (
            <li key={r.key} className="col-span-2 grid grid-cols-subgrid items-center border-hair not-first:border-t">
              <button onClick={() => onOpenGroup(r.key)} className="group min-h-11 min-w-0 py-1.5 pr-4 text-left">
                <span className="block font-medium leading-5 underline-offset-4 group-hover:underline">{r.name}</span>
                {most > 0 && <span className="mt-1 block h-1 rounded-full" style={{ width: `${Math.max(3, (r.f20 / most) * 100)}%`, background: PHASES[phase].color }} aria-hidden />}
              </button>
              <span className="-mr-2 flex items-center justify-end">
                {picks.slice(0, 3).map((x, i) => <Pick key={x.sym} x={x} onOpen={onOpenStock} className={i === 2 ? 'max-sm:hidden lg:max-nav:hidden' : ''} />)}
                {picks.length > 2 && (
                  <button onClick={() => onOpenGroup(r.key)} aria-label={`看${r.name}的全部標的`} className={`num min-h-9 rounded-full px-2 text-sm text-mute transition-colors hover:bg-sec2 hover:text-ink ${picks.length > 3 ? '' : 'sm:hidden lg:max-nav:inline-block'}`}>
                    <span className="sm:hidden lg:max-nav:inline">+{picks.length - 2}</span><span className="max-sm:hidden lg:max-nav:hidden">+{picks.length - 3}</span>
                  </button>
                )}
                {!picks.length && <span className="px-2 text-sm text-mute">還沒有接近的</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Pick({ x, onOpen, className }) {
  const listed = x.s.st > 0;
  return (
    <button onClick={() => onOpen(x.sym)} title={x.name} className={`inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-sm transition-colors hover:bg-sec2 ${className}`}>
      <Logo sym={x.sym} size="xs" />
      {listed && <span className="h-2 w-2 rounded-full" style={{ background: x.s.st === 2 ? '#1a9e4b' : '#2f7de1' }} aria-hidden />}
      <span className={listed ? 'font-medium' : ''}>{x.sym}</span>
      {listed ? <span className="sr-only">{x.s.st === 2 ? '已站上新高' : '快到新高'}</span> : <span className="num text-mute">{Math.round(x.gap * 100)}%</span>}
    </button>
  );
}
