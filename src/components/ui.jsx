// Shared UI primitives. QA B-09: tap targets ≥ 32px and aria-pressed on toggles.
import { useSettings } from '../lib/settings.jsx';
import { fmtPct } from '../lib/format.js';

export function Seg({ value, onChange, options, label }) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 rounded-lg border border-line bg-ink-950 p-0.5 text-xs">
      {options.map(([v, text]) => (
        <button
          key={v}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`min-h-8 rounded-md px-2.5 transition-colors ${value === v ? 'bg-ink-800 text-white shadow-inner' : 'text-muted hover:text-fg'}`}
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
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-sm font-semibold text-white">
          {title} {sub && <span className="font-normal text-muted">{sub}</span>}
        </h2>
        {actions}
      </div>
      <div className={`min-h-0 flex-1 ${bodyClass}`}>{children}</div>
    </section>
  );
}

export function Pct({ value, digits = 2, className = '' }) {
  const { tone } = useSettings();
  return <span className={`num ${tone(value).text} ${className}`}>{fmtPct(value, digits)}</span>;
}
