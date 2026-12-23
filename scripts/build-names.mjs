// One-off helper: writes scripts/names-zh.json, the Chinese company names shown on the site.
// Run by hand (node scripts/build-names.mjs) after `npm run fetch-data` when many new companies have listed.
// Source 1: cnyes quotes (names used in Taiwan). Source 2: Wikidata labels (CC0), converted to Taiwan characters.
// A name is taken only when the English name of the source matches ours, because symbols get reused.
import { readFile, writeFile } from 'node:fs/promises';
import * as OpenCC from 'opencc-js';
import { get, mapLimit } from './lib.mjs';

const HAN = /[\u4e00-\u9fff]/;
const toTW = OpenCC.Converter({ from: 'cn', to: 'twp' });
const file = new URL('./names-zh.json', import.meta.url);
const { stocks } = JSON.parse(await readFile(new URL('../public/data/market.json', import.meta.url)));
const syms = Object.keys(stocks);

const words = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '').split(' ').filter((w) => w && !['the', 'inc', 'corp', 'co', 'ltd', 'plc', 'class', 'a', 'holdings', 'group', 'company'].includes(w));
const same = (a, b) => {
  const [x, y] = [words(a), words(b)];
  return x.length > 0 && y.length > 0 && (x[0] === y[0] || x.join('').startsWith(y.join('')) || y.join('').startsWith(x.join('')));
};
/** "蘋果公司" → "蘋果": the legal ending adds nothing on a small screen. */
const tidy = (n) => n.replace(/\s*[（(].*?[)）]\s*/g, '').replace(/(股份)?有限公司$|控股公司$|集團公司$|公司$/, '').replace(/ADR$/, '').trim();

// Names Taiwanese media use, where the sources have a mainland or outdated one.
const FIXED = {
  PANW: '帕羅奧圖網路', SANM: '新美亞', TKO: '世界摔角娛樂 TKO', GM: '通用汽車', NVDA: '輝達',
  ONC: '百濟神州', LH: '徠博科', SOLV: '舒萬諾', CR: '克瑞', PAG: '潘世奇汽車', BATRK: '亞特蘭大勇士', BATRA: '亞特蘭大勇士', FWONK: '自由媒體 F1', FWONA: '自由媒體 F1',
};

const names = {};
const batches = [];
for (let i = 0; i < syms.length; i += 50) batches.push(syms.slice(i, i + 50));
await mapLimit(batches, 4, async (b) => {
  const r = await get(`https://ws.api.cnyes.com/ws/api/v1/quote/quotes/${b.map((s) => `USS:${s.replace('.', '-')}:STOCK`).join(',')}?column=N`);
  for (const q of r.data ?? []) {
    const sym = (q['200010'] ?? '').replace('-', '.');
    if (stocks[sym] && HAN.test(q['200009'] ?? '') && same(q['200024'] ?? '', stocks[sym].name) && !/ETF$/.test(q['200009'])) names[sym] = tidy(q['200009']);
  }
});
const first = Object.keys(names).length;

// Only companies with their own article in the Chinese Wikipedia: plain labels are often machine translations.
const query = `PREFIX schema: <http://schema.org/> SELECT ?t ?en ?zh WHERE { VALUES ?ex { wd:Q13677 wd:Q82059 } ?c p:P414 ?s . ?s ps:P414 ?ex ; pq:P249 ?t .
  ?c rdfs:label ?en FILTER(lang(?en)="en") ?a schema:about ?c ; schema:isPartOf <https://zh.wikipedia.org/> ; schema:name ?zh }`;
const wiki = await get(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, { timeout: 60000 });
const added = [];
for (const b of wiki.results.bindings) {
  const sym = b.t.value.replace(/[ -]/, '.');
  const raw = b.zh.value;
  if (!raw || !HAN.test(raw) || !stocks[sym] || names[sym] || !same(b.en.value, stocks[sym].name)) continue;
  const n = tidy(toTW(raw));
  if (!HAN.test(n)) continue; // "ADP公司" says no more than ADP
  names[sym] = n;
  added.push(sym);
}
Object.assign(names, Object.fromEntries(Object.entries(FIXED).filter(([k]) => stocks[k])));
await writeFile(file, `${JSON.stringify(Object.fromEntries(Object.entries(names).sort()), null, 1)}\n`);
console.log(`${syms.length} stocks: ${first} from cnyes, ${added.length} from Wikidata`);
if (process.argv[2] === 'show') console.log(added.map((s) => `${s} ${stocks[s].name}=${names[s]}`).join(' | '));
const cands = syms.filter((s) => stocks[s].s.st);
console.log(`candidates with a Chinese name: ${cands.filter((s) => names[s]).length} of ${cands.length}. Without:`, cands.filter((s) => !names[s]).map((s) => `${s} ${stocks[s].name}`).join(' | '));
