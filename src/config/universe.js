// Ticker universe, defined by Data & Quant (PLAN.md D-005).

export const BENCHMARK = 'SPY';

// Broad market strip shown in the header ticker tape.
export const INDICES = [
  { ticker: 'SPY', name: 'S&P 500' },
  { ticker: 'QQQ', name: 'Nasdaq 100' },
  { ticker: 'DIA', name: 'Dow 30' },
  { ticker: 'IWM', name: 'Russell 2000' },
  { ticker: 'TLT', name: '20Y+ 美債' },
  { ticker: 'GLD', name: '黃金' },
  { ticker: 'UUP', name: '美元指數' },
];

// The 11 GICS sectors via SPDR ETFs. `color` is the RRG dot color.
// `beta` / `vol` / `cyc` shape the mock generator (cyc = cyclical phase offset).
export const SECTORS = [
  { ticker: 'XLK', name: '科技', en: 'Technology', color: '#2563eb', beta: 1.2, vol: 1.5, cyc: 0.0,
    members: [['AAPL', 'Apple', 14], ['MSFT', 'Microsoft', 13], ['NVDA', 'NVIDIA', 14], ['AVGO', 'Broadcom', 6], ['ORCL', 'Oracle', 3], ['CRM', 'Salesforce', 2], ['AMD', 'AMD', 2], ['ADBE', 'Adobe', 2]] },
  { ticker: 'XLF', name: '金融', en: 'Financials', color: '#b45309', beta: 1.05, vol: 1.1, cyc: 1.2,
    members: [['BRK.B', 'Berkshire', 12], ['JPM', 'JPMorgan', 10], ['V', 'Visa', 8], ['MA', 'Mastercard', 6], ['BAC', 'BofA', 4], ['WFC', 'Wells Fargo', 3], ['GS', 'Goldman', 3], ['MS', 'Morgan Stanley', 2]] },
  { ticker: 'XLV', name: '醫療保健', en: 'Health Care', color: '#0f8a5f', beta: 0.75, vol: 0.9, cyc: 3.6,
    members: [['LLY', 'Eli Lilly', 12], ['UNH', 'UnitedHealth', 7], ['JNJ', 'J&J', 6], ['ABBV', 'AbbVie', 6], ['MRK', 'Merck', 4], ['TMO', 'Thermo Fisher', 3], ['ABT', 'Abbott', 3], ['ISRG', 'Intuitive', 3]] },
  { ticker: 'XLY', name: '非必需消費', en: 'Cons. Discretionary', color: '#d6337c', beta: 1.15, vol: 1.4, cyc: 0.6,
    members: [['AMZN', 'Amazon', 22], ['TSLA', 'Tesla', 14], ['HD', 'Home Depot', 6], ['MCD', "McDonald's", 4], ['BKNG', 'Booking', 3], ['LOW', "Lowe's", 3], ['TJX', 'TJX', 3], ['NKE', 'Nike', 2]] },
  { ticker: 'XLP', name: '必需消費', en: 'Cons. Staples', color: '#5c8a0a', beta: 0.55, vol: 0.7, cyc: 3.9,
    members: [['COST', 'Costco', 10], ['WMT', 'Walmart', 10], ['PG', 'P&G', 9], ['KO', 'Coca-Cola', 6], ['PEP', 'PepsiCo', 5], ['PM', 'Philip Morris', 5], ['MDLZ', 'Mondelez', 3], ['CL', 'Colgate', 2]] },
  { ticker: 'XLE', name: '能源', en: 'Energy', color: '#d9540b', beta: 0.9, vol: 1.6, cyc: 2.2,
    members: [['XOM', 'Exxon', 23], ['CVX', 'Chevron', 16], ['COP', 'Conoco', 7], ['EOG', 'EOG', 4], ['SLB', 'Schlumberger', 4], ['MPC', 'Marathon Pet.', 4], ['PSX', 'Phillips 66', 3], ['OXY', 'Occidental', 3]] },
  { ticker: 'XLI', name: '工業', en: 'Industrials', color: '#64748b', beta: 1.0, vol: 1.1, cyc: 1.6,
    members: [['GE', 'GE Aerospace', 5], ['CAT', 'Caterpillar', 5], ['RTX', 'RTX', 4], ['UBER', 'Uber', 4], ['HON', 'Honeywell', 3], ['UNP', 'Union Pacific', 3], ['ETN', 'Eaton', 3], ['BA', 'Boeing', 3]] },
  { ticker: 'XLB', name: '原物料', en: 'Materials', color: '#8b3fd1', beta: 1.0, vol: 1.2, cyc: 2.0,
    members: [['LIN', 'Linde', 17], ['SHW', 'Sherwin-Williams', 7], ['APD', 'Air Products', 5], ['ECL', 'Ecolab', 5], ['FCX', 'Freeport', 5], ['NEM', 'Newmont', 5], ['CTVA', 'Corteva', 4], ['DOW', 'Dow', 3]] },
  { ticker: 'XLU', name: '公用事業', en: 'Utilities', color: '#0e8aa3', beta: 0.5, vol: 0.9, cyc: 4.4,
    members: [['NEE', 'NextEra', 13], ['SO', 'Southern', 8], ['DUK', 'Duke', 8], ['CEG', 'Constellation', 7], ['VST', 'Vistra', 5], ['AEP', 'AEP', 5], ['SRE', 'Sempra', 4], ['D', 'Dominion', 4]] },
  { ticker: 'XLRE', name: '房地產', en: 'Real Estate', color: '#a16f00', beta: 0.85, vol: 1.1, cyc: 4.8,
    members: [['PLD', 'Prologis', 9], ['AMT', 'American Tower', 9], ['EQIX', 'Equinix', 7], ['WELL', 'Welltower', 7], ['SPG', 'Simon', 5], ['O', 'Realty Income', 4], ['PSA', 'Public Storage', 4], ['DLR', 'Digital Realty', 4]] },
  { ticker: 'XLC', name: '通訊服務', en: 'Communication', color: '#4f46e5', beta: 1.1, vol: 1.3, cyc: 5.4,
    members: [['META', 'Meta', 22], ['GOOGL', 'Alphabet A', 12], ['GOOG', 'Alphabet C', 10], ['NFLX', 'Netflix', 5], ['TMUS', 'T-Mobile', 4], ['DIS', 'Disney', 4], ['VZ', 'Verizon', 4], ['T', 'AT&T', 4]] },
];

// Thematic groups (key industry clusters the CEO tracks).
export const THEMES = [
  { ticker: 'SMH', name: '半導體', en: 'Semiconductors', color: '#1d4ed8', beta: 1.5, vol: 2.0, cyc: 0.3 },
  { ticker: 'AIQ', name: 'AI 人工智慧', en: 'Artificial Intelligence', color: '#0a7f95', beta: 1.35, vol: 1.8, cyc: 0.1 },
  { ticker: 'IGV', name: '軟體', en: 'Software', color: '#7c3aed', beta: 1.25, vol: 1.6, cyc: 5.9 },
  { ticker: 'CIBR', name: '網路安全', en: 'Cybersecurity', color: '#0f8478', beta: 1.15, vol: 1.5, cyc: 5.6 },
  { ticker: 'XBI', name: '生技', en: 'Biotech', color: '#0a8a5c', beta: 1.2, vol: 2.1, cyc: 3.1 },
  { ticker: 'KRE', name: '區域銀行', en: 'Regional Banks', color: '#96700a', beta: 1.2, vol: 1.9, cyc: 1.4 },
  { ticker: 'ITA', name: '國防航太', en: 'Aerospace & Defense', color: '#475569', beta: 0.9, vol: 1.2, cyc: 2.6 },
  { ticker: 'URA', name: '核能 / 鈾', en: 'Uranium & Nuclear', color: '#557d0b', beta: 1.3, vol: 2.3, cyc: 2.9 },
];

// Broad funds that only the ETF list shows, next to the sectors and themes (D-057). No bonds, currencies or leveraged funds.
export const BROAD = [
  { ticker: 'QQQ', name: '納斯達克 100' },
  { ticker: 'SPY', name: '標普 500' },
  { ticker: 'SPMO', name: '標普 500 強勢股' },
  { ticker: 'IWM', name: '小型股' },
  { ticker: 'GLD', name: '黃金' },
];

export const ALL_GROUPS = [...SECTORS, ...THEMES];
export const ETFS = [...BROAD, ...ALL_GROUPS];
export const ALL_TICKERS = [...new Set([BENCHMARK, ...INDICES.map((i) => i.ticker), ...ETFS.map((g) => g.ticker)])];

export const groupByTicker = Object.fromEntries(ALL_GROUPS.map((g) => [g.ticker, g]));

// Stock -> sector lookup (used to link news to sectors).
export const sectorOfStock = Object.fromEntries(
  SECTORS.flatMap((s) => s.members.map(([sym]) => [sym, s.ticker])),
);
