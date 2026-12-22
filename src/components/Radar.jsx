import { useMemo, useState } from 'react';
import { CHECKS, STATES, fmtGrowth, fmtMoney, radarRows } from '../lib/intel.js';
import { Panel, Pct, Seg } from './ui.jsx';

/** V4: where money is rotating (≈120 industries), and the good companies inside those industries. */
export default function Radar({ intel, watch, onOpenStock }) {
  const [scope, setScope] = useState('new');
  const [industry, setIndustry] = useState(null);
  const rows = useMemo(() => (intel ? radarRows(intel, watch.set) : []), [intel, watch.set]);

  if (!intel) {
    return (
      <Panel title="資金雷達">
        <p className="py-8 text-center text-sm text-muted">目前沒有全市場資料，所以無法顯示資金雷達與好公司名單。下次自動更新後會恢復。</p>
      </Panel>
    );
  }

  const incoming = rows.filter((r) => r.state === 'inflow' || r.state === 'warming');
  const unseen = incoming.filter((r) => !r.watched.length);
  const list = scope === 'new' ? unseen : incoming;
  const outflow = rows.filter((r) => r.state === 'outflow').reverse();
  const watchedOut = outflow.filter((r) => r.watched.length);
  const toggle = (key) => setIndustry((k) => (k === key ? null : key));

  return (
    <>
      <Panel
        title="資金雷達"
        sub={`${rows.length} 個產業 · 資料日 ${intel.date}`}
        actions={
          <Seg
            label="產業範圍"
            value={scope}
            onChange={(v) => { setScope(v); setIndustry(null); }}
            options={[['new', `我沒關注的 ${unseen.length}`], ['all', `全部 ${incoming.length}`]]}
          />
        }
      >
        {watchedOut.length > 0 && (
          <p className="mb-3 rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2 text-xs leading-relaxed text-red-200">
            你的自選股所在產業，資金正在流出：{watchedOut.map((r) => `${r.name}（${r.watched.join('、')}）`).join('、')}
          </p>
        )}

        {list.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">
            {incoming.length ? '資金流入的產業，你的自選股都已經涵蓋。' : '目前沒有產業達到資金流入的條件。'}
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">
            {list.map((r) => (
              <li key={r.key}>
                <button
                  aria-pressed={industry === r.key}
                  onClick={() => toggle(r.key)}
                  className={`h-full w-full rounded-lg border p-3 text-left transition-colors ${industry === r.key ? 'border-accent bg-accent/10' : 'border-line bg-ink-950 hover:border-line-strong'}`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-white">{r.name}</span>
                    {r.isNew && <Tag color="#fbbf24">新轉入</Tag>}
                    {r.state === 'warming' && <Tag color={STATES.warming.color}>開始升溫</Tag>}
                    <span className="num ml-auto shrink-0 text-sm" style={{ color: STATES[r.state].color }} title="相對大盤的估算資金流，與自己過去一年比較的標準差">
                      {r.z >= 0 ? '+' : ''}{r.z.toFixed(1)}σ
                    </span>
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted">
                    <span>近一月相對大盤 <Pct value={r.rs21} digits={1} /></span>
                    <span><b className="num font-normal text-fg">{Math.round(r.breadth * 100)}%</b> 成員贏大盤</span>
                    <span>好公司 <b className="num font-normal text-fg">{r.picks}</b>/{r.n}</span>
                  </span>
                  {r.watched.length > 0 && <span className="mt-1 block truncate text-[11px] text-amber-200">★ 你關注的：{r.watched.join('、')}</span>}
                </button>
              </li>
            ))}
          </ul>
        )}

        {outflow.length > 0 && (
          <details className="mt-3 text-xs">
            <summary className="min-h-8 cursor-pointer py-1.5 text-muted hover:text-fg">資金流出的產業（{outflow.length}）</summary>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {outflow.map((r) => (
                <li key={r.key} className="rounded border border-line bg-ink-950 px-2 py-1 text-muted">
                  {r.name} <span className="num text-red-400">{r.z.toFixed(1)}σ</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          資金流是用「個股漲跌減去大盤 × 成交金額」估算的，不是真實的法人買賣。流入代表：估算資金流明顯高於自己過去一年，而且多數成員近一月贏過大盤。開始升溫代表：最近一週資金明顯回來，但近一月還沒有贏過大盤，屬於早期訊號。
        </p>
      </Panel>

      <Picks key={`${scope}-${industry}`} intel={intel} rows={list} industry={industry} onClear={() => setIndustry(null)} watch={watch} onOpenStock={onOpenStock} />
    </>
  );
}

const SORTS = [['match', '條件'], ['growth', '營收'], ['r21', '近一月']];
const PAGE = 12;

function Picks({ intel, rows, industry, onClear, watch, onOpenStock }) {
  const [sort, setSort] = useState('match');
  const [showAll, setShowAll] = useState(false);
  const byKey = useMemo(() => Object.fromEntries(rows.map((r) => [r.key, r])), [rows]);

  const all = useMemo(() => {
    const val = {
      match: (s) => s.q.passed / s.q.known + s.q.known / 100 + s.dv / 1e7 /* ties: easier to trade first */,
      growth: (s) => s.q.growth,
      r21: (s) => s.r21,
    }[sort];
    return Object.entries(intel.stocks)
      .filter(([, s]) => s.pick && byKey[s.ind] && (!industry || s.ind === industry))
      .map(([sym, s]) => ({ sym, ...s }))
      .sort((a, b) => val(b) - val(a));
  }, [intel, byKey, industry, sort]);
  const list = showAll ? all : all.slice(0, PAGE);

  return (
    <Panel
      title="好公司名單"
      sub={`${industry ? byKey[industry]?.name : '以上產業'} · ${all.length} 檔`}
      actions={
        <>
          {industry && <button onClick={onClear} className="min-h-8 rounded-lg border border-line px-2.5 text-xs text-muted hover:text-white">✕ 全部產業</button>}
          <Seg label="排序" value={sort} onChange={setSort} options={SORTS} />
        </>
      }
    >
      {all.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">這裡目前沒有公司同時符合所有條件。</p>
      ) : (
        <ul className="divide-y divide-line/60">
          {list.map((s) => (
            <li key={s.sym} className="flex items-center gap-2 py-2">
              <button onClick={() => onOpenStock(s.sym)} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-1 text-left hover:bg-ink-850">
                <span className="min-w-0 basis-full sm:basis-52 sm:grow">
                  <span className="flex items-baseline gap-1.5">
                    <span className="font-semibold text-white">{s.sym}</span>
                    <span className="truncate text-[11px] text-muted">{s.name}</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] text-muted">
                    <span className="truncate">{byKey[s.ind].name} · 市值 {fmtMoney(s.cap)}</span>
                    {s.r21 > 0.3 && <Tag color="#f59e0b">短線已大漲</Tag>}
                  </span>
                </span>
                <CheckDots q={s.q} />
                <Cell label="營收年增"><span className="num text-fg">{fmtGrowth(s.q.growth)}</span></Cell>
                <Cell label="近一月"><Pct value={s.r21} digits={1} /></Cell>
                <Cell label="日波動" wide><span className="num text-fg">{s.atr == null ? '—' : `${(s.atr * 100).toFixed(1)}%`}</span></Cell>
              </button>
              <WatchButton sym={s.sym} watch={watch} />
            </li>
          ))}
        </ul>
      )}
      {all.length > PAGE && (
        <button onClick={() => setShowAll((v) => !v)} className="mt-2 min-h-9 w-full rounded-lg border border-line text-xs text-muted hover:text-white">
          {showAll ? '收合' : `顯示全部 ${all.length} 檔`}
        </button>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        入選條件：營收年增 10% 以上、近四季有賺錢，其他檢查最多一項不合格；股價在 50 日均線之上，近一月贏過大盤。這是量化篩選，不是買賣建議，進出場請用你的看盤腳本判斷。
      </p>
    </Panel>
  );
}

export function CheckDots({ q }) {
  const text = CHECKS.map((c) => `${c.label}：${{ pass: '合格', fail: '不合格' }[q.checks[c.key]] ?? '不適用或無資料'}`).join('\n');
  return (
    <span className="flex items-center gap-1" title={text} aria-label={`財務檢查 ${q.passed}/${q.known} 合格`}>
      {CHECKS.map((c) => (
        <span key={c.key} className="h-2 w-2 rounded-full" style={{ background: { pass: '#22c55e', fail: '#ef4444' }[q.checks[c.key]] ?? '#2d3644' }} />
      ))}
      <span className="num ml-0.5 text-[11px] text-muted">{q.passed}/{q.known}</span>
    </span>
  );
}

export function WatchButton({ sym, watch, long = false }) {
  const on = watch.set.has(sym);
  return (
    <button
      onClick={() => (on ? watch.remove(sym) : watch.add(sym))}
      aria-pressed={on}
      aria-label={on ? `從自選股移除 ${sym}` : `把 ${sym} 加入自選股`}
      className={`min-h-9 min-w-9 shrink-0 rounded-lg border px-2 text-sm ${on ? 'border-amber-400/60 bg-amber-400/10 text-amber-200' : 'border-line text-muted hover:text-white'}`}
    >
      {on ? '★' : '☆'}{long && (on ? ' 已加入自選' : ' 加入自選')}
    </button>
  );
}

function Cell({ label, children, wide }) {
  return (
    <span className={`w-14 text-right text-xs ${wide ? 'hidden sm:block' : ''}`}>
      <span className="block text-[10px] text-muted">{label}</span>
      {children}
    </span>
  );
}

export function Tag({ color, children }) {
  return <span className="shrink-0 rounded px-1.5 text-[10px] leading-4" style={{ color, background: `${color}1f` }}>{children}</span>;
}
