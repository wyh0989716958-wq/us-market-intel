// Watchlist: persisted in localStorage only, never uploaded.
// V4: any stock in market.json can be added, not just the 88 heatmap names (PLAN D-025).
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
    return Array.isArray(v) ? v.filter((s) => typeof s === 'string' && /^[A-Z][A-Z.]{0,7}$/.test(s)) : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

export function useWatchlist(intel) {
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
      if (!watchableBySym[sym] && !intel?.stocks[sym]) return intel ? `找不到 ${sym}。可加入市值 10 億美元以上、每日成交 1,500 萬美元以上的美股，以及板塊與指數 ETF` : `全市場資料暫時無法使用，目前只能加入權重股與 ETF`;
      if (list.includes(sym)) return `${sym} 已在自選股中`;
      setList((l) => [...l, sym]);
      return null;
    },
    [list, intel],
  );
  const remove = useCallback((sym) => setList((l) => l.filter((s) => s !== sym)), []);
  /** Undo of remove: back to where it was. */
  const restore = useCallback((sym, at) => setList((l) => (l.includes(sym) ? l : [...l.slice(0, at), sym, ...l.slice(at)])), []);
  const has = useCallback((sym) => list.includes(sym), [list]);

  const set = useMemo(() => new Set(list), [list]);
  return { list, set, add, remove, restore, has };
}

/** Does a news item concern the watchlist? Direct ticker mention, or a sector tag of a watched ETF. */
export function newsMatchesWatchlist(n, set) {
  if (n.tickers.some((t) => set.has(t))) return true;
  return n.sectors.some((s) => set.has(s));
}

export const sectorOf = (sym) => sectorOfStock[sym] ?? watchableBySym[sym]?.sector ?? null;
