// V3 watchlist: persisted in localStorage. Limited to tracked symbols (PLAN D-019).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SECTORS, ALL_GROUPS, INDICES, sectorOfStock } from '../config/universe.js';

const KEY = 'umi:watchlist';
const DEFAULT = ['NVDA', 'AAPL', 'MSFT', 'JPM', 'SMH'];

/** Every symbol the snapshot carries, for the search box. */
export const WATCHABLE = [
  ...SECTORS.flatMap((s) => s.members.map(([sym, name]) => ({ sym, name, kind: 'stock', sector: s.ticker }))),
  ...ALL_GROUPS.map((g) => ({ sym: g.ticker, name: `${g.name} ETF`, kind: 'etf', sector: g.ticker })),
  ...INDICES.map((i) => ({ sym: i.ticker, name: i.name, kind: 'index', sector: null })),
].filter((x, i, arr) => arr.findIndex((y) => y.sym === x.sym) === i);

export const watchableBySym = Object.fromEntries(WATCHABLE.map((w) => [w.sym, w]));

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(v) ? v.filter((s) => watchableBySym[s]) : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function useWatchlist() {
  const [list, setList] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {
      /* best effort */
    }
  }, [list]);

  /** Returns an error message, or null on success. */
  const add = useCallback(
    (raw) => {
      const sym = raw.trim().toUpperCase().replace('-', '.');
      if (!sym) return '請輸入代號';
      if (!watchableBySym[sym]) return `目前未追蹤 ${sym}（可加入 88 檔權重股、19 檔板塊／族群 ETF 與 7 檔指數）`;
      if (list.includes(sym)) return `${sym} 已在自選股中`;
      setList((l) => [...l, sym]);
      return null;
    },
    [list],
  );
  const remove = useCallback((sym) => setList((l) => l.filter((s) => s !== sym)), []);
  const has = useCallback((sym) => list.includes(sym), [list]);

  const set = useMemo(() => new Set(list), [list]);
  return { list, set, add, remove, has };
}

/** Does a news item concern the watchlist? Direct ticker mention, or a sector tag of a watched ETF. */
export function newsMatchesWatchlist(n, set) {
  if (n.tickers.some((t) => set.has(t))) return true;
  return n.sectors.some((s) => set.has(s));
}

export const sectorOf = (sym) => sectorOfStock[sym] ?? watchableBySym[sym]?.sector ?? null;
