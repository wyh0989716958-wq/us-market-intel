// Rule-based news classifier (Data & Quant). Shared by the browser adapters and the CI fetch script.
import { SECTORS, groupByTicker, sectorOfStock } from '../config/universe.js';

const RULES = [
  { cat: 'macro', re: /\b(fed|fomc|powell|rate cuts?|rate hikes?|interest rates?|inflation|cpi|pce|ppi|jobs report|payrolls?|unemployment|jobless|treasur(y|ies)|(bond|treasury|10-year|2-year) yields?|gdp|recession|tariffs?|central bank|economy|economic|consumer confidence|retail sales|housing starts|boj|ecb)\b/i },
  { cat: 'earnings', re: /\b(earnings|quarterly|q[1-4]|fiscal|revenue|eps|guidance|outlook|results|profit|beats?|miss(es|ed)?|forecasts?)\b/i },
  { cat: 'sector', re: /\b(sector|sectors|semiconductors?|chipmakers?|chip stocks|bank stocks|banks|energy stocks|utilities|rotation|etfs?|inflows?|outflows?|industry|tech stocks|small caps?)\b/i },
];
const POS = /\b(surg(e|es|ed|ing)|soar(s|ed|ing)?|jump(s|ed)?|rall(y|ies|ied)|beats?|record high|upgrad(e|es|ed)|gains?|rises?|rose|climbs?|strong|tops|boosts?|higher)\b/i;
const NEG = /\b(plung(e|es|ed)|tumbl(e|es|ed)|slump(s|ed)?|falls?|fell|drops?|dropped|miss(es|ed)?|downgrad(e|es|ed)|weak(er|ness)?|loss(es)?|slid(e|es)?|sinks?|sank|probe|lawsuit|declin(e|es|ed)|lower|cuts? (jobs|guidance|outlook))\b/i;

// QA-3 Q-01: classify on the headline only. RSS descriptions are long and mention the Fed,
// yields etc. in passing, which pushed single-stock stories into "macro".
export function classify(headline) {
  const text = headline;
  const cat = RULES.find((r) => r.re.test(text))?.cat ?? 'movers';
  const p = POS.test(text);
  const n = NEG.test(text);
  return { cat, sentiment: p && !n ? 1 : n && !p ? -1 : 0 };
}

// Company-name aliases for matching headlines to tickers ("Alphabet A" -> "Alphabet").
// QA-3 Q-02: company names match case-insensitively ("Nvidia" vs "NVIDIA");
// symbols stay case-sensitive and need ≥2 letters so words like "a"/"t"/"v" never match.
const ALIASES = SECTORS.flatMap((s) =>
  s.members.map(([sym, name]) => {
    const clean = name.replace(/\s+[A-C]$/, '').replace(/\.$/, '');
    return {
      sym,
      name: new RegExp(`\\b${escape(clean)}\\b`, 'i'),
      ticker: sym.length >= 2 ? new RegExp(`(^|[^A-Za-z])${escape(sym)}(?![A-Za-z])`) : null,
    };
  }),
);
function escape(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Find tracked tickers mentioned in a headline. */
export function tickersInText(text) {
  return [...new Set(ALIASES.filter((a) => a.name.test(text) || a.ticker?.test(text)).map((a) => a.sym))];
}

export function sectorsForTickers(tickers) {
  return [...new Set(tickers.map((t) => sectorOfStock[t] ?? (groupByTicker[t] ? t : null)).filter(Boolean))];
}
