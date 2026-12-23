// One stroke style for every icon (DESIGN.md). Decorative by default: put the meaning in text or aria-label.
const PATHS = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  cross: 'M6 6l12 12M18 6L6 18',
  minus: 'M6 12h12',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  external: 'M9 6h9v9M18 6L7 17',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  chevron: 'M7 10l5 5 5-5',
  alert: 'M12 4l9 16H3zM12 10v4.5M12 17.2v.1',
  pause: 'M9 7v10M15 7v10',
  up: 'M4 17l5-5 4 4 7-8M15 8h5v5',
  down: 'M4 8l5 5 4-4 7 8M15 17h5v-5',
  arrow: 'M5 12h14M13 6l6 6-6 6',
};

export default function Icon({ name, className = 'h-4 w-4', filled = false }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
