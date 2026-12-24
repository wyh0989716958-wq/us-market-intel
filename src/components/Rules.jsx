import { useState } from 'react';
import { RULE, halfFrom, stopFrom } from '../quant/strategy.js';
import { fmtNum } from '../lib/format.js';
import { candidates, fmtDay } from '../lib/intel.js';
import { Head, PageHead, Status } from './ui.jsx';

const PCT = Math.round(RULE.trail * 100);
const HALF = Math.round(RULE.half * 100);
// Daily test on all listed US stocks, 2005 to 2026 (PLAN D-051, numbers copied from the raw output of the test). Yearly return and deepest fall of the account.
const TESTS = [
  { name: '這套規則', a: ['9.4%', '36%'], b: ['10.6%', '35%'] },
  { name: '一直抱 SPY', a: ['14.3%', '34%'], b: ['10.6%', '55%'] },
  { name: '一直抱 QQQ', a: ['18.9%', '35%'], b: ['14.7%', '53%'] },
];

/** The current rule in plain words, with today's state next to each condition and a stop calculator. */
export default function Rules({ intel }) {
  const m = intel?.market;
  const at = intel ? candidates(intel).filter((c) => c.s.st === 2).length : 0;
  const buy = [
    ['收盤創歷史新高', '當天收盤價是這檔股票歷史上最高的日收盤價。', intel && <Status color={at ? '#1a9e4b' : '#a39b92'}>{at} 檔站上</Status>],
    ['高於 200 日均線', '收盤高於過去 200 個交易日的平均。', null],
    ['半年漲得比大盤多', '過去 126 個交易日的漲幅大於 SPY。', m && <span className="num">SPY 半年 {(m.r126 * 100).toFixed(1)}%</span>],
    ['大盤在 200 日均線上', 'SPY 收盤高於自己的 200 日均線。不成立時，最多買平常的一半。', m && <Status color={m.up ? '#1a9e4b' : '#c98a00'}>{m.up ? '成立' : '不成立'}，{fmtDay(m.date)}</Status>],
  ];
  return (
    <>
      <PageHead title="買賣規則" sub="和 TradingView 腳本用同一套。網站負責找標的，買賣點看腳本。" />
      <div className="grid items-start gap-x-3 gap-y-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="grid gap-3">
          <section className="card p-5 md:p-6">
            <h2 className="font-medium">買進：前三項都成立才買</h2>
            <p className="mt-1 text-sm text-mute">收盤確認後，隔天開盤買。第四項決定買多少。</p>
            <ol className="mt-2 divide-y divide-hair">
              {buy.map(([t, note, now]) => (
                <li key={t} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-0.5 py-3">
                  <span className="min-w-0 flex-1 basis-64">{t}<span className="block text-sm text-mute">{note}</span></span>
                  {now && <span className="shrink-0 text-sm">{now}</span>}
                </li>
              ))}
            </ol>
          </section>
          <section className="card p-5 md:p-6">
            <h2 className="font-medium">賣出：漲 {HALF}% 先賣一半，其餘從最高價回落 {PCT}% 賣</h2>
            <ul className="mt-2 divide-y divide-hair">
              <li className="py-3">停利：漲到買進價加 {HALF}% 時，先賣一半。<span className="block text-sm text-mute">測試中，每年少賺約 1 個百分點，換到最大回落少約 5 個百分點。</span></li>
              <li className="py-3">停損：價位只會往上移，不會往下。<span className="block text-sm text-mute">股價創新高，停損價就跟著上移；股價下跌，停損價不動。</span></li>
              <li className="py-3">盤中碰到停損價就賣，不等收盤。<span className="block text-sm text-mute">遇到跳空，成交價可能比停損價低。</span></li>
              <li className="py-3">轉弱提醒：收盤跌破 50 日均線，而且 20 日資金流出。<span className="block text-sm text-mute">只提醒，不直接賣。測試中，一轉弱就賣，每年報酬從 10.2% 降到 5.3%。</span></li>
              <li className="py-3">換股提醒：半年漲幅輸給大盤，而且收盤低於 200 日均線。<span className="block text-sm text-mute">只提醒，不直接賣。測試中，一出現就換，每年報酬差不多（9.5% 對 9.4%），最大回落稍大（37% 對 36%）。</span></li>
              <li className="py-3">賣掉後，要收盤再創歷史新高才能買回。</li>
            </ul>
          </section>
        </div>
        <StopCalculator />
      </div>

      <Head title="過去測試的結果" className="mt-10" />
      {/* A phone shows one period under the other, so no column hides behind a scroll. */}
      <div className="grid gap-3 sm:hidden">
        {[['2016–2026 年', 'a'], ['2005–2026 年', 'b']].map(([period, k]) => (
          <table key={k} className="card num w-full border-separate border-spacing-0 px-5 py-2 text-right">
            <thead className="text-sm text-mute">
              <tr>
                <th scope="col" className="py-2 text-left font-normal">{period}</th>
                <th scope="col" className="py-2 font-normal">平均每年</th>
                <th scope="col" className="py-2 font-normal">最大回落</th>
              </tr>
            </thead>
            <tbody>
              {TESTS.map((t) => (
                <tr key={t.name}>
                  <th scope="row" className="border-t border-hair py-2.5 text-left font-medium">{t.name}</th>
                  <td className="border-t border-hair font-medium">{t[k][0]}</td>
                  <td className="border-t border-hair">{t[k][1]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      <div className="card py-1 max-sm:hidden">
        <table className="num w-full min-w-[34rem] table-fixed border-collapse text-right">
          <thead className="text-sm text-mute">
            <tr>
              <th scope="col" rowSpan={2} className="py-2 pl-5 text-left align-bottom font-normal">做法</th>
              <th scope="colgroup" colSpan={2} className="px-3 pt-2 text-center font-normal">2016–2026 年</th>
              <th scope="colgroup" colSpan={2} className="px-3 pt-2 text-center font-normal">2005–2026 年</th>
            </tr>
            <tr>
              <th scope="col" className="px-3 pb-2 font-normal">平均每年</th><th scope="col" className="px-3 pb-2 font-normal">最大回落</th>
              <th scope="col" className="px-3 pb-2 font-normal">平均每年</th><th scope="col" className="px-3 pb-2 pr-5 font-normal">最大回落</th>
            </tr>
          </thead>
          <tbody>
            {TESTS.map((t) => (
              <tr key={t.name} className="border-t border-hair">
                <th scope="row" className="py-3 pl-5 text-left font-medium">{t.name}</th>
                <td className="px-3 font-medium">{t.a[0]}</td><td className="px-3">{t.a[1]}</td>
                <td className="px-3 font-medium">{t.b[0]}</td><td className="px-3 pr-5">{t.b[1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 max-w-[70ch] space-y-1 text-sm text-mute">
        <p>最近十年，這套規則賺得比直接抱大盤指數少，最大回落也沒有比較小。最差的一年是 2022 年，賠 27%，同年 SPY 賠 18%。平均一筆抱約 7 個月，不是幾天的短波段。</p>
        <p>表中數字是大盤偏弱時完全不買。偏弱時改買一半，2016–2026 年平均每年 8.5%，最大回落 28%；2005–2015 年則是報酬變少、回落變大。</p>
        <p>驗證期十次進場約四次賺錢，靠少數大漲的股票把錢賺回來。測試用日線，不含已下市的股票，實際可能更差。這是過去的統計，不是投資建議。</p>
      </div>
    </>
  );
}

function StopCalculator() {
  const [f, setF] = useState({ buy: '100', high: '120', cash: '10000' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [buy, high, cash] = [f.buy, f.high, f.cash].map(Number);
  const ok = buy > 0;
  const top = Math.max(buy, high || 0);
  const stop = stopFrom(top);
  const shares = ok && cash > 0 ? Math.floor(cash / buy) : 0;
  const result = shares * (stop - buy);
  const input = 'num mt-1 block min-h-11 w-full rounded-xl border border-edge bg-canvas px-3 text-right text-base text-ink focus:border-ink';
  return (
    <section className="card p-5 md:p-6 lg:sticky lg:top-20">
      <h2 className="font-medium">算停損和停利</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-mute">
        <label>買進價<input name="buy" autoComplete="off" inputMode="decimal" value={f.buy} onChange={set('buy')} className={input} /></label>
        <label>買進後最高價<input name="high" autoComplete="off" inputMode="decimal" value={f.high} onChange={set('high')} className={input} /></label>
        <label className="col-span-2">投入金額（美元）<input name="cash" autoComplete="off" inputMode="decimal" value={f.cash} onChange={set('cash')} className={input} /></label>
      </div>
      <dl className="mt-4 divide-y divide-hair border-t border-hair" aria-live="polite">
        <Line label="停損價" big>{ok ? fmtNum(stop) : '—'}</Line>
        <Line label="漲到這裡先賣一半">{ok ? fmtNum(halfFrom(buy)) : '—'}</Line>
        <Line label="可以買的股數">{ok ? shares.toLocaleString('en-US') : '—'}</Line>
        <Line label={result >= 0 ? '碰到停損時賺' : '碰到停損時賠'}>{ok ? `${fmtNum(Math.abs(result), 0)} 美元` : '—'}</Line>
      </dl>
      <p className="mt-2 text-sm text-mute">還沒漲過買進價時，最高價填買進價。以全部股數計算，沒有算先賣的一半、手續費和跳空。</p>
    </section>
  );
}

function Line({ label, big = false, children }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-sm text-mute">{label}</dt>
      <dd className={`num font-medium ${big ? 'text-xl' : ''}`}>{children}</dd>
    </div>
  );
}
