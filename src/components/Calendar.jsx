import { useMemo, useState } from 'react';
import { agenda, daysUntil, inDays, nextBig, nyDate, taiwanTime } from '../lib/agenda.js';
import { fmtDay, nameOf } from '../lib/intel.js';
import { PageHead, Status, Tabs } from './ui.jsx';
import Logo from './Logo.jsx';

const WEEKDAY = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
const SESSION = { pre: '開盤前公布', post: '收盤後公布' };
const at = (date) => new Date(`${date}T12:00:00Z`);
const monday = (date) => { const d = at(date); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
/** "-6K" → "-0.6 萬" */
const amount = (v) => (v == null ? '—' : /K$/.test(v) ? `${(parseFloat(v.replace(/,/g, '')) / 10).toFixed(1)} 萬` : v);

/** Releases that move the market, earnings of listed stocks, closed days: one line down the page (D-049). */
export default function Calendar({ intel, values, onOpenStock }) {
  const today = nyDate();
  const [kind, setKind] = useState('all');
  const all = useMemo(() => agenda(intel, values, today), [intel, values, today]);
  const count = (t) => all.reduce((n, d) => n + d.items.filter((x) => x.type === t).length, 0);
  const days = kind === 'all' ? all : all.map((d) => ({ ...d, items: d.items.filter((x) => x.type === kind) })).filter((d) => d.items.length);
  const weeks = useMemo(() => {
    const now = monday(today);
    const by = new Map();
    for (const d of days) by.set(monday(d.date), [...(by.get(monday(d.date)) ?? []), d]);
    return [...by].map(([start, list]) => {
      const n = daysUntil(start, now) / 7;
      return { start, list, title: n === 0 ? '這週' : n === 1 ? '下週' : `${Number(start.slice(5, 7))} 月 ${Number(start.slice(8))} 日那週` };
    });
  }, [days, today]);

  return (
    <>
      <PageHead title="行事曆" sub="會影響大盤的數據，和可交易標的的財報。日期是美國時間，時間已換成台灣時間。" />
      <div className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_288px]">
        <div className="min-w-0">
          <Next />
          <Tabs minor label="篩選行事曆" value={kind} onChange={setKind} className="-ml-1 mb-2 mt-6" options={[['all', '全部'], ['macro', `經濟數據 ${count('macro')}`], ['earn', `標的財報 ${count('earn')}`]]} />
          {weeks.map((w) => (
            <section key={w.start} className="mb-2">
              <h2 className="py-3 font-medium">{w.title}</h2>
              <ol>
                {w.list.map((d) => <Day key={d.date} {...d} today={today} onOpenStock={onOpenStock} />)}
              </ol>
            </section>
          ))}
          {!days.length && <p className="card px-6 py-10 text-center text-mute">{kind === 'earn' ? '接下來兩週，可交易標的都沒有要公布財報。' : '接下來五週沒有收錄到事件。'}</p>}
          <p className="mt-6 max-w-[70ch] text-sm text-mute">
            財報只列在可交易標的名單裡的公司，看得到兩週內的日期。經濟數據的日期來自美國勞工統計局、經濟分析局、普查局和聯準會，預估值來自 Nasdaq，可能臨時更改。
          </p>
        </div>
        <Months days={all} today={today} />
      </div>
    </>
  );
}

/** The one thing to remember from this page. */
function Next() {
  const e = nextBig();
  if (!e) return null;
  return (
    <section aria-label="下一個重要數據" className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-ink px-5 py-5 text-white md:px-6">
      <div className="min-w-0 flex-1 basis-72">
        <p className="text-sm text-white/70">下一個重要數據</p>
        <p className="mt-0.5 text-xl font-medium">{e.title}</p>
        <p className="mt-1 text-sm text-white/70">{e.why}</p>
      </div>
      <p className="num text-right max-sm:text-left">
        <span className="block text-xl font-medium">{inDays(daysUntil(e.date))}</span>
        <span className="text-sm text-white/70">{fmtDay(e.date)} {WEEKDAY[at(e.date).getUTCDay()]}，台灣{taiwanTime(e.date, e.time)}</span>
      </p>
    </section>
  );
}

function Day({ date, items, today, onOpenStock }) {
  const n = daysUntil(date, today);
  const big = items.some((x) => x.top);
  return (
    <li id={`day-${date}`} className="group/day grid grid-cols-[56px_20px_minmax(0,1fr)] md:grid-cols-[76px_24px_minmax(0,1fr)]">
      <time dateTime={date} className="pb-5 pt-0.5">
        <span className="num block whitespace-nowrap text-lg font-medium leading-7">{fmtDay(date)}</span>
        <span className="block whitespace-nowrap text-sm text-mute">{n < 2 ? inDays(n) : WEEKDAY[at(date).getUTCDay()]}</span>
      </time>
      {/* The line runs through every day and stops at the last one of the week. */}
      <span aria-hidden className="relative flex justify-center">
        <span className="absolute inset-y-0 w-px bg-edge group-first/day:top-3 group-last/day:bottom-auto group-last/day:h-3" />
        <span className={`relative mt-2 h-3 w-3 rounded-full border-2 ${big ? 'border-ink bg-ink' : 'border-ink bg-canvas'}`} />
      </span>
      <ul className="min-w-0 space-y-4 pb-7 pl-2 md:pl-3">
        {items.map((x) => <li key={x.sym ?? x.kind ?? x.name}>{x.type === 'earn' ? <Earnings x={x} onOpen={onOpenStock} /> : x.type === 'macro' ? <Release x={x} /> : <Shut x={x} />}</li>)}
      </ul>
    </li>
  );
}

function Release({ x }) {
  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h3 className="text-lg font-medium leading-7">{x.title}</h3>
        <span className="text-sm text-mute">台灣{taiwanTime(x.date, x.time)}</span>
      </div>
      <p className="mt-0.5 text-mute">{x.why}</p>
      {x.values.length > 0 && (
        <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-1.5 text-sm">
          {x.values.map((v) => (
            <div key={v.label} className="flex flex-wrap items-baseline gap-x-2.5">
              <dt className="text-mute">{v.label}</dt>
              <dd className="num flex gap-2.5">
                {v.actual && <span>公布 <span className="font-medium">{amount(v.actual)}</span></span>}
                {v.forecast && <span>預估 <span className="font-medium">{amount(v.forecast)}</span></span>}
                {v.previous && <span>上次 <span className="font-medium">{amount(v.previous)}</span></span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

function Earnings({ x, onOpen }) {
  return (
    <button onClick={() => onOpen(x.sym)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-sec">
      <Logo sym={x.sym} />
      <span className="min-w-0">
        <span className="block truncate"><span className="font-medium">{x.sym}</span> {nameOf(x)}</span>
        <span className="flex gap-3 text-sm text-mute">財報{SESSION[x.er.t] ?? '公布'}<Status color={x.s.st === 2 ? '#1a9e4b' : '#2f7de1'}>{x.s.st === 2 ? '已站上新高' : '快到新高'}</Status></span>
      </span>
    </button>
  );
}

const Shut = ({ x }) => (
  <>
    <h3 className="font-medium leading-7">{x.title}</h3>
    <p className="text-sm text-mute">{x.note}</p>
  </>
);

/** This month and the next at a glance; a marked day jumps to its place on the line. */
function Months({ days, today }) {
  const [y, m] = today.split('-').map(Number);
  const marked = new Map(days.map((d) => [d.date, d.items]));
  const go = (date) => document.getElementById(`day-${date}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  return (
    <aside aria-label="月曆" className="card grid gap-6 p-5 max-lg:hidden lg:sticky lg:top-20">
      {[0, 1].map((i) => {
        const first = new Date(Date.UTC(y, m - 1 + i, 1));
        const total = new Date(Date.UTC(y, m + i, 0)).getUTCDate();
        const cells = [...Array(first.getUTCDay()).fill(null), ...Array.from({ length: total }, (_, k) => k + 1)];
        const prefix = first.toISOString().slice(0, 8);
        return (
          <section key={i}>
            <h2 className="num mb-2 font-medium">{first.getUTCFullYear()} 年 {first.getUTCMonth() + 1} 月</h2>
            <div className="num grid grid-cols-7 text-center text-sm">
              {['日', '一', '二', '三', '四', '五', '六'].map((d) => <span key={d} className="pb-1 text-xs text-mute">{d}</span>)}
              {cells.map((d, k) => {
                if (!d) return <span key={k} />;
                const date = prefix + String(d).padStart(2, '0');
                const items = marked.get(date);
                const ring = date === today ? 'outline outline-1 -outline-offset-1 outline-ink' : '';
                if (!items) return <span key={k} className={`flex h-9 items-center justify-center rounded-full ${ring} ${date < today || [0, 6].includes(k % 7) ? 'text-mute' : ''}`}>{d}</span>;
                const big = items.some((x) => x.top);
                return (
                  <button key={k} onClick={() => go(date)} aria-label={`${fmtDay(date)}：${items.map((x) => x.sym ?? x.title).join('、')}`} title={items.map((x) => x.sym ?? x.title).join('、')} className={`flex h-9 items-center justify-center rounded-full font-medium transition-colors ${big ? 'bg-ink text-white hover:bg-[#24292e]' : 'bg-sec2 hover:bg-sec3'} ${ring}`}>{d}</button>
                );
              })}
            </div>
          </section>
        );
      })}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-ink" />重要數據</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-sec3" />其他事件</span>
      </p>
    </aside>
  );
}
