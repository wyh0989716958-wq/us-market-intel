// Shared UI primitives (DESIGN.md).
import { useLayoutEffect, useRef } from 'react';
import { useSettings } from '../lib/settings.jsx';
import { fmtPct } from '../lib/format.js';
import Icon from './Icon.jsx';

const BTN = {
  primary: 'bg-ink text-white hover:bg-[#24292e]',
  secondary: 'bg-sec text-ink hover:bg-sec2',
  onCard: 'bg-sec2 text-ink hover:bg-sec3',
  quiet: 'bg-transparent text-ink hover:bg-hair',
};
/** Pill button classes, for links too. 44px high; `small` is 36px. */
export const btn = (kind = 'secondary', small = false) =>
  `inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-colors active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${small ? 'min-h-9 px-4 text-sm' : 'min-h-11 px-5 text-sm'} ${BTN[kind]}`;

/** One choice out of a few. The black one is the current view; `minor` is the quieter version for filters. */
export function Tabs({ value, onChange, options, label, minor = false, className = '' }) {
  return (
    <div role="group" aria-label={label} className={`no-scrollbar flex gap-1 overflow-x-auto p-0.5 ${className}`}>
      {options.map(([v, text]) => {
        const on = value === v;
        const look = minor ? (on ? 'bg-sec2 text-ink' : 'text-ink hover:bg-sec') : on ? 'bg-ink text-white' : 'bg-sec text-ink hover:bg-sec2';
        return (
          <button key={v} aria-pressed={on} onClick={() => onChange(v)} className={`num min-h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-medium transition-colors ${look}`}>
            {text}
          </button>
        );
      })}
    </div>
  );
}

/** On/off filter with a visible tick box. */
export function Check({ on, onChange, children }) {
  return (
    <label className="flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-sec pl-3 pr-4 text-sm font-medium transition-colors hover:bg-sec2 has-checked:bg-sec2">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-ink" />
      {children}
    </label>
  );
}

/** Title of a page, with its actions on the right. */
export function PageHead({ title, sub, children, hero = false }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-4 pb-5 ${hero ? 'pt-6 md:pt-9' : 'pt-6 md:pt-8'}`}>
      <div className="mr-auto min-w-0">
        <h1 className={hero ? 'text-[clamp(2rem,min(7.4vh,9.4vw),3.75rem)] leading-none font-[450] tracking-[-0.01em]' : 'text-[clamp(2rem,min(6.2vh,9.4vw),3rem)] leading-[1.05] font-medium tracking-[-0.01em]'}>{title}</h1>
        {sub && <p className="mt-3 text-mute">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

/** A heading above a block, with a link or filter on the right. */
export function Head({ title, note, children, className = '' }) {
  return (
    <div className={`mb-3 flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      <h2 className="mr-auto font-medium">{title}{note && <span className="ml-2 text-sm font-normal text-mute">{note}</span>}</h2>
      {children}
    </div>
  );
}

/** A titled card. `flush` lets a table reach the card's edges. */
export function Block({ title, note, actions, flush = false, children }) {
  return (
    <section className="min-w-0">
      <Head title={title} note={note}>{actions}</Head>
      <div className={`card ${flush ? 'py-1' : 'p-4 md:p-5'}`}>{children}</div>
    </section>
  );
}

export function Pct({ value, digits = 2, className = '' }) {
  const { tone } = useSettings();
  const flat = value == null || Number((value * 100).toFixed(digits)) === 0; // "0.0%" is neither up nor down
  return <span className={`num ${flat ? 'text-mute' : tone(value).text} ${className}`}>{fmtPct(value, digits)}</span>;
}

/** Status: a coloured dot plus words, never colour alone. */
export function Status({ color, children, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
      {children}
    </span>
  );
}

export function Tag({ color, children }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-sec2 px-2.5 align-middle text-xs">
      {color && <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />}
      {children}
    </span>
  );
}

/** Label on the left, number right next to it: the summary line under a page title. */
export function Facts({ items, className = '' }) {
  return (
    <dl className={`flex flex-wrap gap-x-8 gap-y-1 ${className}`}>
      {items.map(([k, v]) => (
        <div key={k} className="flex items-baseline gap-2">
          <dt className="text-sm text-mute">{k}</dt>
          <dd className="num font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function WatchButton({ sym, watch, long = false }) {
  const on = watch.set.has(sym);
  return (
    <button
      onClick={(e) => {
        e.stopPropagation(); // rows are clickable as a whole
        if (on) watch.remove(sym);
        else watch.add(sym);
      }}
      aria-pressed={on}
      aria-label={on ? `從自選股移除 ${sym}` : `把 ${sym} 加入自選股`}
      className={long ? btn('secondary') : `inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-sec2 ${on ? 'text-ink' : 'text-mute'}`}
    >
      <Icon name="star" filled={on} className="h-5 w-5" />
      {long && (on ? '已加入自選' : '加入自選')}
    </button>
  );
}

const PLACE = {
  side: 'side top-auto bottom-0 ml-auto max-h-[88dvh] w-full max-w-full rounded-t-2xl sm:top-0 sm:h-dvh sm:max-h-none sm:max-w-lg sm:rounded-none sm:rounded-l-2xl',
  center: 'm-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg rounded-2xl',
  top: 'mx-auto mt-[12dvh] mb-auto max-h-[76dvh] w-[calc(100%-2rem)] max-w-xl rounded-2xl',
};

/** Native dialog: keyboard focus stays inside, Esc or a click outside closes it, and focus goes back to the opener. */
export function Modal({ label, header, place = 'center', onClose, children }) {
  const ref = useRef(null);
  // Layout effect: the cleanup must run while the element is still in the page, or focus is not restored.
  useLayoutEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`scroll-thin fixed overflow-y-auto overscroll-contain bg-canvas text-ink ${PLACE[place]}`}
    >
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        {header && (
          <div className="mb-5 flex items-start gap-3">
            <div className="min-w-0 flex-1">{header}</div>
            <button onClick={onClose} aria-label="關閉" className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mute transition-colors hover:bg-sec hover:text-ink"><Icon name="cross" className="h-5 w-5" /></button>
          </div>
        )}
        {children}
      </div>
    </dialog>
  );
}

/** Label left, value right. */
export function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <span className="text-sm text-mute">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}
