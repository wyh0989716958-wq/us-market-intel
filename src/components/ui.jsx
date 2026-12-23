// Shared UI primitives. QA B-09: tap targets ≥ 32px and aria-pressed on toggles.
import { useLayoutEffect, useRef } from 'react';
import { useSettings } from '../lib/settings.jsx';
import { fmtPct } from '../lib/format.js';
import Icon from './Icon.jsx';

export function Seg({ value, onChange, options, label, className = '' }) {
  return (
    <div role="group" aria-label={label} className={`flex shrink-0 rounded-lg border border-line bg-ink-950 p-0.5 text-sm ${className}`}>
      {options.map(([v, text]) => (
        <button
          key={v}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`min-h-9 flex-1 whitespace-nowrap rounded-md px-3 transition-colors ${value === v ? 'bg-ink-800 text-white' : 'text-muted hover:text-fg'}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Panel({ title, sub, actions, children, className = '', bodyClass = '' }) {
  return (
    <section className={`panel flex min-w-0 flex-col p-3 sm:p-4 ${className}`}>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="mr-auto text-lg font-semibold text-white">
          {title} {sub && <span className="text-sm font-normal text-muted">{sub}</span>}
        </h2>
        {actions}
      </div>
      <div className={`min-h-0 flex-1 ${bodyClass}`}>{children}</div>
    </section>
  );
}

export function Pct({ value, digits = 2, className = '' }) {
  const { tone } = useSettings();
  return <span className={`num ${value == null ? 'text-muted' : tone(value).text} ${className}`}>{fmtPct(value, digits)}</span>;
}

/** Small status label. Always carries text, never colour alone. */
export function Tag({ color, children }) {
  return <span className="inline-block shrink-0 whitespace-nowrap rounded px-1.5 text-xs leading-5" style={{ color, background: `${color}1f` }}>{children}</span>;
}

/** Filter chip: an on/off button. */
export function Chip({ on, onClick, children, title, className = '' }) {
  return (
    <button
      aria-pressed={on}
      onClick={onClick}
      title={title}
      className={`min-h-9 shrink-0 whitespace-nowrap rounded-lg border px-3 text-sm transition-colors ${on ? 'border-accent bg-accent/10 text-white' : 'border-line text-muted hover:border-line-strong hover:text-fg'} ${className}`}
    >
      {children}
    </button>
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
      className={`inline-flex min-h-9 min-w-9 shrink-0 items-center justify-center gap-1.5 rounded-lg text-sm ${long ? 'border px-3' : ''} ${on ? 'border-amber-400/60 text-amber-300' : 'border-line text-muted hover:text-white'}`}
    >
      <Icon name="star" filled={on} className="h-5 w-5" />
      {long && (on ? '已加入自選' : '加入自選')}
    </button>
  );
}

const PLACE = {
  side: 'top-auto bottom-0 ml-auto max-h-[88dvh] w-full max-w-full rounded-t-2xl sm:top-0 sm:h-dvh sm:max-h-none sm:max-w-lg sm:rounded-none sm:border-y-0 sm:border-r-0',
  center: 'm-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg rounded-xl',
};

/** Native dialog: keyboard focus stays inside, Esc or a click outside closes it, and focus goes back to the opener. */
export function Modal({ label, header, side = false, onClose, children }) {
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
      className={`scroll-thin fixed overflow-y-auto overscroll-contain border border-line bg-ink-900 text-fg backdrop:bg-black/60 ${PLACE[side ? 'side' : 'center']}`}
    >
      <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
        <div className="mb-4 flex items-start gap-3">
          <div className="min-w-0 flex-1">{header}</div>
          <button onClick={onClose} aria-label="關閉" className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-ink-800 hover:text-white"><Icon name="cross" className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** Horizontal rule-of-thumb: labels left, numbers right (DESIGN.md). */
export function Row({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-right text-fg">{children}</span>
    </div>
  );
}
