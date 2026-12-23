import { useMemo, useState } from 'react';
import { ALL_GROUPS } from '../config/universe.js';
import { nameOf, phaseInfo, standing } from '../lib/intel.js';
import { Modal, Status } from './ui.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';

const MAX = 8;

/** Ctrl+K: jump to any stock, industry or sector fund by symbol or name. */
export default function SearchDialog({ intel, onOpen, onOpenGroup, onClose }) {
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const pool = useMemo(
    () => [
      ...Object.entries(intel?.industries ?? {}).map(([key, i]) => ({ sym: i.name, name: '族群', dv: Infinity, key, status: phaseInfo(i) })),
      ...ALL_GROUPS.map((g) => ({ sym: g.ticker, name: `${g.name}（板塊 ETF）`, dv: Infinity })),
      ...Object.entries(intel?.stocks ?? {}).map(([sym, x]) => ({ sym, name: nameOf(x), en: x.name, ind: intel.industries[x.ind]?.name, dv: x.dv, status: standing(x) })),
    ],
    [intel],
  );
  const needle = q.trim().toLowerCase();
  const list = useMemo(() => {
    if (!needle) return [];
    const rank = (p) => {
      const s = p.sym.toLowerCase();
      if (s === needle) return 0;
      if (s.startsWith(needle)) return 1;
      if (p.name.toLowerCase().includes(needle) || p.en?.toLowerCase().includes(needle)) return 2;
      return p.ind?.toLowerCase().includes(needle) ? 3 : 9;
    };
    return pool.map((p) => [rank(p), p]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || b[1].dv - a[1].dv).slice(0, MAX).map(([, p]) => p);
  }, [needle, pool]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((i) => (list.length ? (i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length : 0));
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing && list[at]) {
      e.preventDefault();
      go(list[at]);
    }
  };
  const go = (p) => (p.key ? onOpenGroup(p.key) : onOpen(p.sym));

  return (
    <Modal label="找股票或族群" place="top" onClose={onClose}>
      <div className="-mx-1 -mt-1 flex items-center gap-3 border-b border-hair pb-1 focus-within:border-ink">
        <Icon name="search" className="h-5 w-5 text-mute" />
        <input
          autoFocus // the dialog exists only to type here
          name="find"
          value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0); }}
          onKeyDown={onKeyDown}
          placeholder="代號、公司或族群，例如 MU、半導體…"
          aria-label="找股票或族群"
          role="combobox"
          aria-expanded={list.length > 0}
          aria-controls="search-results"
          aria-activedescendant={list[at] ? `found-${at}` : undefined}
          autoComplete="off"
          spellCheck={false}
          className="min-h-11 min-w-0 flex-1 bg-transparent outline-none"
        />
        <button onClick={onClose} aria-label="關閉" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mute transition-colors hover:bg-sec hover:text-ink"><Icon name="cross" className="h-5 w-5" /></button>
      </div>
      {needle && (
        <ul id="search-results" role="listbox" aria-label="結果" className="-mx-3 mt-3">
          {list.map((p, i) => {
            const s = p.status;
            return (
              <li key={p.sym} id={`found-${i}`} role="option" aria-selected={i === at} onClick={() => go(p)} onPointerMove={() => setAt(i)} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 ${i === at ? 'bg-sec' : ''}`}>
                {p.key ? <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sec2"><Icon name="flow" /></span> : <Logo sym={p.sym} size="sm" />}
                <span className="min-w-0 flex-1 truncate"><span className="font-medium">{p.sym}</span> <span className="text-mute">{p.name}</span></span>
                {s && <Status color={s.color} className="shrink-0 text-sm text-mute">{s.text}</Status>}
              </li>
            );
          })}
          {!list.length && <li className="px-3 py-6 text-center text-mute">找不到「{q.trim()}」。這裡只收市值 10 億美元以上、成交夠大的美股。</li>}
        </ul>
      )}
    </Modal>
  );
}
