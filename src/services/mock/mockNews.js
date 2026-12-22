// Mock news generator. Headlines are driven by the mock market data itself, so the
// news feed is consistent with the heatmap / RRG (e.g. the biggest mover gets a story).
// Source is always "模擬新聞" — never impersonates a real outlet.

import { mulberry32, pick, gaussian } from './rng.js';
import { groupByTicker, sectorOfStock } from '../../config/universe.js';

const SRC = '模擬新聞 Mock Wire';

const MACRO = [
  { t: 'Fed 官員：通膨降溫進度「令人鼓舞」，但降息不急', s: 0, sec: ['XLF', 'XLRE', 'XLU'] },
  { t: '{month} 月 CPI 年增 {cpi}%，核心通膨 {core}%，{cpiTone}', s: 'cpi', sec: ['XLK', 'XLRE', 'XLU'] },
  { t: '非農新增 {nfp} 萬人，失業率 {ur}%，市場重新定價降息路徑', s: 0, sec: ['XLF', 'XLI'] },
  { t: '10 年期美債殖利率{yDir}至 {y10}%，成長股估值{yEffect}', s: 'yield', sec: ['XLK', 'IGV', 'XLRE'] },
  { t: 'FedWatch：市場預估下次會議降息機率 {prob}%', s: 0, sec: ['XLF', 'KRE'] },
  { t: '美元指數{dDir}，跨國企業財測匯率風險受關注', s: 0, sec: ['XLK', 'XLP'] },
  { t: 'ISM 製造業 PMI {pmi}，{pmiTone}', s: 'pmi', sec: ['XLI', 'XLB', 'XLE'] },
  { t: 'OPEC+ 維持減產，國際油價{oDir}', s: 'oil', sec: ['XLE'] },
  { t: '褐皮書：多數地區經濟活動「持平至小幅成長」', s: 0, sec: ['XLF', 'XLI'] },
  { t: '美國初領失業金人數 {claims} 萬，勞動市場維持韌性', s: 1, sec: ['XLY', 'XLI'] },
];

const EARN_BEAT = [
  '{name}（{sym}）財報優於預期，營收年增 {g}%，盤後{dir} {mv}%',
  '{name}（{sym}）上調全年財測，管理層對明年需求轉趨樂觀',
  '{name}（{sym}）EPS 超出共識 {beat}%，毛利率創新高',
];
// QA B-06: the AI line only makes sense for tech / communication names.
const EARN_BEAT_TECH = '{name}（{sym}）上調全年財測，管理層看好 AI 需求延續';
const TECH_SECTORS = new Set(['XLK', 'XLC']);
const EARN_MISS = [
  '{name}（{sym}）營收不如預期，下修下季指引，股價{dir} {mv}%',
  '{name}（{sym}）財報利潤率承壓，分析師下調目標價',
];

const MOVER_UP = [
  '{name}（{sym}）大漲 {mv}%，成交量放大至均量 {vx} 倍',
  '{name}（{sym}）獲分析師升評至「買進」，目標價上調 {tp}%',
  '{name}（{sym}）傳獲大型合約，股價跳空走高 {mv}%',
];
const MOVER_DN = [
  '{name}（{sym}）重挫 {mv}%，市場憂心競爭加劇',
  '{name}（{sym}）遭降評至「中立」，股價走弱 {mv}%',
  '{name}（{sym}）監管調查消息拖累，股價下跌 {mv}%',
];

// QA B-05: numbers are signed and relative to SPY, never absolute values dressed up as a direction.
const SECTOR_UP = [
  '資金湧入{name}（{sym}），相對強弱位於領先象限',
  '{name}族群相對走強，{sym} 近一月{r1mTxt}，{relTxt}',
];
const SECTOR_DN = [
  '{name}（{sym}）遭資金撤出，相對強弱落入落後象限',
  '{name}族群動能轉弱，{sym} 近一月{r1mTxt}，{relTxt}',
];
const signedTxt = (x, up, down) => `${x >= 0 ? up : down} ${Math.abs(x * 100).toFixed(1)}%`;

const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
const pct = (x) => Math.abs(x * 100).toFixed(1);

export function generateMockNews(analysis, stocks, seed, now = new Date()) {
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const items = [];
  let minutesAgo = 4;
  const nextTime = () => {
    minutesAgo += Math.round(10 + rand() * 75);
    return new Date(now.getTime() - minutesAgo * 60000).toISOString();
  };
  const push = (o) => items.push({ id: `${o.category}-${items.length}`, source: SRC, time: nextTime(), ...o });

  // --- Macro / Fed
  const cpi = (2.4 + gaussian(rand) * 0.3).toFixed(1);
  const macroVars = {
    month: ((now.getMonth() + 11) % 12) + 1, // CPI is released for the previous month
    cpi,
    core: (2.8 + gaussian(rand) * 0.25).toFixed(1),
    cpiTone: Number(cpi) < 2.6 ? '低於預期，美股期貨走高' : '高於預期，降息預期降溫',
    nfp: Math.max(3, Math.round(15 + gaussian(rand) * 5)),
    ur: (4.2 + gaussian(rand) * 0.15).toFixed(1),
    y10: (4.15 + gaussian(rand) * 0.15).toFixed(2),
    yDir: rand() > 0.5 ? '升' : '降',
    prob: Math.round(35 + rand() * 50),
    dDir: rand() > 0.5 ? '走強' : '走弱',
    pmi: (48.5 + gaussian(rand) * 1.5).toFixed(1),
    oDir: rand() > 0.5 ? '上漲' : '回落',
    claims: (22 + gaussian(rand) * 1.2).toFixed(1),
  };
  macroVars.yEffect = macroVars.yDir === '升' ? '承壓' : '獲支撐';
  macroVars.pmiTone = Number(macroVars.pmi) >= 50 ? '重返擴張區間' : '連續處於收縮區間';
  for (const m of MACRO) {
    let sentiment = m.s;
    if (m.s === 'cpi') sentiment = Number(cpi) < 2.6 ? 1 : -1;
    if (m.s === 'yield') sentiment = macroVars.yDir === '升' ? -1 : 1;
    if (m.s === 'pmi') sentiment = Number(macroVars.pmi) >= 50 ? 1 : -1;
    if (m.s === 'oil') sentiment = 0;
    push({ category: 'macro', title: fill(m.t, macroVars), tickers: [], sectors: m.sec, sentiment });
  }

  // --- Earnings & movers: use actual mock stock moves
  const list = Object.values(stocks).sort((a, b) => b.chg1d - a.chg1d);
  const earnPool = [...list].sort(() => rand() - 0.5).slice(0, 8);
  for (const s of earnPool) {
    const beat = s.chg1d >= 0;
    push({
      category: 'earnings',
      title: fill(pick(rand, beat ? (TECH_SECTORS.has(sectorOfStock[s.sym]) ? [...EARN_BEAT, EARN_BEAT_TECH] : EARN_BEAT) : EARN_MISS), {
        name: s.name, sym: s.sym, g: Math.round(5 + rand() * 30), beat: Math.round(2 + rand() * 15),
        dir: beat ? '上漲' : '下跌', mv: pct(s.chg1d),
      }),
      tickers: [s.sym], sectors: [sectorOfStock[s.sym]], sentiment: beat ? 1 : -1,
    });
  }
  const movers = [...list.slice(0, 5), ...list.slice(-5)];
  for (const s of movers) {
    const up = s.chg1d >= 0;
    push({
      category: 'movers',
      title: fill(pick(rand, up ? MOVER_UP : MOVER_DN), {
        name: s.name, sym: s.sym, mv: pct(s.chg1d), vx: (1.5 + rand() * 2.5).toFixed(1), tp: Math.round(8 + rand() * 20),
      }),
      tickers: [s.sym], sectors: [sectorOfStock[s.sym]], sentiment: up ? 1 : -1,
    });
  }

  // --- Sector rotation: driven by RRG quadrant
  for (const g of analysis.groups) {
    if (g.quadrant !== 'leading' && g.quadrant !== 'lagging') continue;
    const up = g.quadrant === 'leading';
    const rel = g.returns['1M'] - (analysis.benchReturns?.['1M'] ?? 0);
    push({
      category: 'sector',
      title: fill(pick(rand, up ? SECTOR_UP : SECTOR_DN), {
        name: g.name,
        sym: g.ticker,
        r1mTxt: signedTxt(g.returns['1M'], '上漲', '下跌'),
        relTxt: signedTxt(rel, '跑贏大盤', '落後大盤'),
      }),
      tickers: [g.ticker], sectors: [g.ticker], sentiment: up ? 1 : -1,
    });
  }

  // Shuffle time ordering across categories, then sort newest first.
  const times = items.map((i) => i.time).sort(() => rand() - 0.5);
  items.forEach((it, i) => { it.time = times[i]; });
  items.sort((a, b) => b.time.localeCompare(a.time));
  return items.map((it) => ({ ...it, sectors: it.sectors.filter((s) => groupByTicker[s]) }));
}
