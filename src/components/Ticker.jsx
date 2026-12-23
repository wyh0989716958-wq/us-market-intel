import { useEffect, useRef, useState } from 'react';
import { Facts, Pct } from './ui.jsx';

// The index prices are 24-hour contracts that follow the index, because the exchanges do not allow the index itself
// in free widgets. VIX is left out: its contract is several points away from the real one.
const SYMBOLS = [
  ['FOREXCOM:SPXUSD', 'S&P 500'],
  ['FOREXCOM:NSXUSD', '那斯達克 100'],
  ['FOREXCOM:DJI', '道瓊工業'],
  ['NASDAQ:SOXX', '半導體 SOXX'],
  ['COINBASE:BTCUSD', '比特幣'],
  ['COINBASE:ETHUSD', '以太幣'],
  ['COINBASE:SOLUSD', 'Solana'],
  ['TVC:GOLD', '黃金'],
  ['FX_IDC:USDTWD', '美元兌台幣'],
];

/** Live prices on every page, from TradingView's free widget; it stays at the top while the page scrolls (D-047). */
export default function Ticker({ indices }) {
  const box = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    const inner = document.createElement('div');
    inner.className = 'tradingview-widget-container__widget';
    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js';
    script.async = true;
    script.textContent = JSON.stringify({
      symbols: SYMBOLS.map(([proName, title]) => ({ proName, title })),
      showSymbolLogo: true, isTransparent: true, displayMode: 'compact', colorTheme: 'light', locale: 'zh_TW',
    });
    // The frame loads empty and fills in a moment later; the hourly numbers stay until then.
    let timer;
    script.onload = () => el.querySelector('iframe')?.addEventListener('load', () => { timer = setTimeout(() => setReady(true), 2500); }, { once: true });
    // One tick later, so a mount that is undone at once never starts the widget.
    const start = setTimeout(() => el.append(inner, script), 0);
    return () => {
      clearTimeout(start);
      clearTimeout(timer);
      el.replaceChildren();
    };
  }, []);

  return (
    <section aria-label="即時行情" className="sticky top-0 z-20 h-[72px] overflow-hidden border-b border-hair bg-canvas">
      <div ref={box} className={`tradingview-widget-container h-full ${ready ? '' : 'invisible'}`} />
      {/* Until the widget is there, or when something blocks it: the hourly numbers. */}
      {!ready && <Facts className="no-scrollbar absolute inset-0 flex-nowrap! items-center overflow-x-auto whitespace-nowrap px-4 md:px-7 nav:px-10" items={indices.map((i) => [i.name, <Pct key={i.ticker} value={i.chg} />])} />}
    </section>
  );
}
