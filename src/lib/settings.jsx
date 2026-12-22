// User preferences (QA B-08): up/down color convention, persisted in localStorage.
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const GREEN = { rgb: [34, 197, 94], text: 'text-emerald-400', bg: 'bg-emerald-500', hex: '#22c55e' };
const RED = { rgb: [239, 68, 68], text: 'text-red-400', bg: 'bg-red-500', hex: '#ef4444' };

const Ctx = createContext(null);

export function SettingsProvider({ children }) {
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem('umi:colorMode') || 'us';
    } catch {
      return 'us';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('umi:colorMode', mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  const value = useMemo(() => {
    const up = mode === 'us' ? GREEN : RED; // 'us' = 綠漲紅跌, 'tw' = 紅漲綠跌
    const down = mode === 'us' ? RED : GREEN;
    return {
      mode,
      toggleMode: () => setMode((m) => (m === 'us' ? 'tw' : 'us')),
      up,
      down,
      tone: (x) => (x >= 0 ? up : down),
    };
  }, [mode]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useSettings = () => useContext(Ctx);
