import { useState } from 'react';

const SIZE = { xs: 'h-5 w-5 rounded-md text-[0.5625rem]', sm: 'h-7 w-7 rounded-lg text-[0.6875rem]', md: 'h-10 w-10 rounded-xl text-xs', lg: 'h-14 w-14 rounded-2xl text-base' };
const missing = new Set(['CR', 'TPC', 'WAT', 'CPA']); // no logo, or a wrong or distorted picture; filled as requests fail

/** Company logo from Parqet's free service; the first letters of the symbol when there is none (D-048). */
export default function Logo({ sym, size = 'md', className = '' }) {
  const [, redraw] = useState(0);
  const box = `shrink-0 ${SIZE[size]} ${className}`;
  if (missing.has(sym)) {
    return <span aria-hidden className={`flex items-center justify-center bg-sec2 font-medium text-mute ${box}`}>{sym.replace('.', '').slice(0, 2)}</span>;
  }
  return (
    <img
      key={sym}
      src={`https://assets.parqet.com/logos/symbol/${encodeURIComponent(sym.replace('.', '-'))}?format=png&size=112`}
      alt=""
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => { missing.add(sym); redraw((n) => n + 1); }}
      className={`bg-white object-contain outline outline-1 -outline-offset-1 outline-hair ${box}`}
    />
  );
}
