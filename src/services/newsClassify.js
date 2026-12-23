// Rule-based news classifier (Data & Quant). Shared by the browser adapters and the CI fetch script.
import { SECTORS, groupByTicker, sectorOfStock } from '../config/universe.js';

const RULES = [
  { cat: 'macro', re: /\b(fed|fomc|powell|rate cuts?|rate hikes?|interest rates?|inflation|cpi|pce|ppi|jobs report|payrolls?|unemployment|jobless|treasur(y|ies)|(bond|treasury|10-year|2-year) yields?|gdp|recession|tariffs?|central bank|economy|economic|consumer confidence|retail sales|housing starts|boj|ecb)\b/i },
  { cat: 'earnings', re: /\b(earnings|quarterly|q[1-4]|fiscal|revenue|eps|guidance|outlook|results|profit|beats?|miss(es|ed)?|forecasts?)\b/i },
  { cat: 'sector', re: /\b(sector|sectors|semiconductors?|chipmakers?|chip stocks|bank stocks|banks|energy stocks|utilities|rotation|etfs?|inflows?|outflows?|industry|tech stocks|small caps?)\b/i },
];

// QA-3 Q-01: classify on the headline only. RSS descriptions are long and mention the Fed,
// yields etc. in passing, which pushed single-stock stories into "macro".
// V5: the bullish/bearish label is gone. Keyword guessing was often wrong, and a wrong label costs money (D-031).
export function classify(headline) {
  const text = headline;
  return RULES.find((r) => r.re.test(text))?.cat ?? 'movers';
}

// ---------- Chinese headlines (PLAN D-031) ----------
const ZH_MACRO = /聯準會|Fed\b|FOMC|降息|升息|通膨|CPI|PCE|PPI|非農|失業率|GDP|衰退|關稅|美債|公債|殖利率|消費者信心|零售銷售|政府關門|〈[^〉]*(美股|匯市|能源|貴金屬|債)[^〉]*〉|三大指數/i;
const ZH_EARNINGS = /財報|營收|獲利|EPS|每股盈餘|財測|法說|毛利|[上本下]季|Q[1-4]|第[一二三四]季/i;
const ZH_SECTOR = /類股|板塊|族群|ETF|(晶片|半導體|科技|能源|銀行|金融|軟體|生技|國防|電力|公用事業)股/i;
/** World news only stays if it can move US stocks. */
const ZH_RELEVANT = /美股|美國|華爾街|道瓊|標普|那斯達克|費半|經濟|貿易|制裁|管制|禁令|晶片|半導體|AI|人工智慧|資料中心|供電|能源|原油|油價|黃金|美元|匯|比特幣|川普|白宮|國會|眾院|參院|停火|戰爭|伊朗|以色列|俄|烏克蘭|稀土/i;

/** tickers: US symbols the source attached to the story. Returns null for stories that do not concern US stocks. */
export function classifyZh(headline, tickers = []) {
  const macro = ZH_MACRO.test(headline);
  if (!tickers.length && !macro && !ZH_RELEVANT.test(headline)) return null;
  if (macro) return 'macro';
  if (ZH_EARNINGS.test(headline)) return 'earnings';
  if (ZH_SECTOR.test(headline)) return 'sector';
  return tickers.length ? 'movers' : 'macro';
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

// Stock-picking columns, valuation pieces and routine price recaps fill more than half of the English
// per-stock feeds. They are not news, so they are left out (D-033).
const NOT_NEWS = new RegExp(
  [
    '\\?', // question headlines are opinion
    '\\b\\d+ (?:[\\w&-]+ ){0,5}(?:stocks?|reasons|takeaways|companies|funds|etfs|shares)\\b',
    'undervalued|overvalued|fair value|at a discount|trades below|bull case|bear case|price strength|recent strength',
    'zacks|jim cramer|broader market|momentum stock|(?:strong|better|top) (?:buy|stock|value|pick)|buy now|upgraded to (?:strong )?buy|hold or fold',
    'should (?:retain|hold|buy|sell|know)|investors? (?:should|need to)|long-term investors|(?:out|under)perform(?:s|ing) (?:the|its)',
    "here'?s (?:how|what|why)|what (?:makes|you|happened)|how much|history says|decade ago|years? ago today|most excited|to own in|could (?:reach|be \\d|gain)",
    'top (?:analyst|stock) (?:reports?|picks?)|news of the day|game changer|playing a bigger game|loading up|retirees|narrative$',
    'some information for|key facts$|than (?:the )?market|compared to other|sector update|\\$[\\d,.]+ (?:in|a month|a year|a quarter)\\b',
    '\\((?:cse|tsx-?v|cve|otc\\w*|fse|fra):', // promotional releases of small foreign listings, tagged onto US tickers
  ].join('|'),
  'i',
);
export const isNews = (headline) => !NOT_NEWS.test(headline.replace(/[‘’]/g, "'"));
