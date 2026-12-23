import { marketStatus } from '../lib/format.js';
import { isIntraday } from '../lib/intel.js';
import { useSettings } from '../lib/settings.jsx';
import Icon from './Icon.jsx';

const SOURCE_STYLE = {
  live: { label: 'LIVE', long: 'LIVE 即時', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  snapshot: { label: '真實', long: '真實 · 收盤快照', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' },
  cache: { label: '快取', long: '快取數據', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40' },
  mock: { label: '模擬', long: '模擬數據', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
  partial: { label: '部分模擬', long: '部分模擬', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' },
};

export function overallSource(sources) {
  const vals = Object.values(sources);
  if (vals.every((v) => v === 'live')) return 'live';
  if (vals.every((v) => v === 'mock')) return 'mock';
  if (vals.includes('mock')) return 'partial';
  if (vals.includes('cache')) return 'cache';
  return 'snapshot';
}

export default function Header({ snapshot, analysis, loading, progress, onRefresh, onOpenSource }) {
  const { mode, toggleMode } = useSettings();
  const status = marketStatus();
  const kind = overallSource(snapshot.sources);
  // Data fetched before the 16:00 close is not a closing snapshot.
  const intraday = kind === 'snapshot' && isIntraday(snapshot.asOf, analysis.asOfDate);
  const time = new Date(snapshot.asOf).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const src = intraday ? { label: '盤中', long: '真實 · 盤中快照', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/40' } : SOURCE_STYLE[kind];
  const dot = { open: 'bg-emerald-400', pre: 'bg-sky-400', post: 'bg-violet-400', closed: 'bg-zinc-500' }[status.key];

  return (
    <div className="mx-auto flex max-w-[1680px] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
          <rect width="32" height="32" rx="7" fill="#0d1117" stroke="#1f2630" />
          <path d="M5 22l7-7 5 5 10-11" stroke="#22c55e" strokeWidth="3" fill="none" strokeLinecap="round" />
        </svg>
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold tracking-wide text-white">美股情報局</h1>
          <p className="hidden truncate text-xs leading-tight text-muted sm:block">符合策略的標的、族群與新聞</p>
        </div>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5 text-sm sm:gap-2">
        <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1.5 md:flex" title="依紐約時間判斷">
          <span className={`h-2 w-2 rounded-full ${dot} ${status.key === 'open' ? 'animate-pulse' : ''}`} />
          {status.label}
        </span>
        <span className="hidden text-muted lg:inline" title={`行情到美東 ${analysis.asOfDate}`}>更新 <span className="num">{time}</span></span>
        <button
          onClick={onOpenSource}
          title="看資料來源與更新時間"
          className={`min-h-9 rounded-full border px-2.5 font-medium ${src.cls}`}
        >
          <span className="sm:hidden">{src.label}</span>
          <span className="hidden sm:inline">{src.long}</span>
        </button>
        <button
          onClick={toggleMode}
          title="切換漲跌顏色"
          aria-label={`目前${mode === 'us' ? '綠漲紅跌' : '紅漲綠跌'}，點擊切換`}
          className="flex min-h-9 items-center gap-1 rounded-lg border border-line px-2 hover:bg-ink-800"
        >
          <Icon name="up" className={`h-4 w-4 ${mode === 'us' ? 'text-emerald-400' : 'text-red-400'}`} />
          <Icon name="down" className={`h-4 w-4 ${mode === 'us' ? 'text-red-400' : 'text-emerald-400'}`} />
        </button>
        <button
          onClick={onRefresh}
          disabled={loading}
          aria-label="重新整理"
          className="flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 hover:bg-ink-800 disabled:opacity-60"
        >
          <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
            <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="hidden sm:inline">{loading ? (progress != null ? `${Math.round(progress * 100)}%` : '更新中') : '重新整理'}</span>
        </button>
      </div>
    </div>
  );
}
