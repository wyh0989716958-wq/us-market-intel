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
  refresh: 'M20 11a8 8 0 0 0-14.3-4L3 10M3 4.5V10h5.5M4 13a8 8 0 0 0 14.3 4L21 14M21 19.5V14h-5.5',
  search: 'M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4.5 4.5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  home: 'M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z',
  target: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z',
  flow: 'M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4',
  rules: 'M4 6.5l1.5 1.5L8 5M4 12.5L5.5 14 8 11M4 18.5L5.5 20 8 17M11.5 7H20M11.5 13H20M11.5 19H20',
  news: 'M5 5h14v14H5zM8 9h8M8 12.5h8M8 16h5',
  calendar: 'M5 6h14v13H5zM5 10h14M9 3.5V7M15 3.5V7',
  market: 'M5 20V11M12 20V4M19 20v-6',
  data: 'M5 7c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zM5 7v10c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3',
};

export default function Icon({ name, className = 'h-4 w-4', filled = false }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Brand mark: a line that breaks out to a new high. */
export function Mark({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#0a0a0a" />
      <path d="M7.5 20.5l5.5-5 4 3.5 7.5-8.5" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
