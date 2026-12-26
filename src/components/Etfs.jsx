import { fmtDay } from '../lib/intel.js';
import { fmtNum } from '../lib/format.js';
import { PageHead, Pct } from './ui.jsx';

/** Which ETFs are strong now, from the money's point of view (D-057). A ranking, not a rotation strategy: that one lost to holding QQQ. */
export default function Etfs({ etfs, date, intraday, views, onSelect }) {
  const { strong, rest } = etfs;
  return (
    <>
      <PageHead title="可交易標的" sub={`${strong.length} 檔 ETF 目前比較強，${intraday ? '盤中' : '收盤'}資料 ${fmtDay(date)}。`} />
      {views}
      {strong.length + rest.length === 0 ? (
        <p className="card px-6 py-10 text-center text-mute">目前沒有 ETF 資料。下次自動更新成功後會恢復。</p>
      ) : (
        <div className="card pb-2">
          <table className="w-full border-collapse">
            <thead>
              <tr className="whitespace-nowrap border-b border-hair text-right text-sm text-mute">
                <th scope="col" className="py-2 pl-4 pr-2 text-left font-normal md:pl-5">ETF</th>
                <th scope="col" className="px-2 py-2 font-normal">現價</th>
                <th scope="col" className="px-2 py-2 font-normal max-sm:pr-4">近半年</th>
                <th scope="col" className="hidden px-2 py-2 font-normal sm:table-cell">近三個月</th>
                <th scope="col" className="hidden px-2 py-2 font-normal sm:table-cell sm:pr-5 lg:pr-2">離 200 日均線</th>
                <th scope="col" className="hidden px-2 py-2 pr-5 font-normal lg:table-cell">離一年最高</th>
              </tr>
            </thead>
            <Section title="目前比較強" note="站上 200 日均線，而且近半年上漲" empty="目前沒有 ETF 符合條件。" rows={strong} onSelect={onSelect} />
            <Section title="先不考慮" note="跌破 200 日均線，或近半年下跌" rows={rest} onSelect={onSelect} />
          </table>
        </div>
      )}
      <div className="mt-4 max-w-[70ch] space-y-1 text-sm text-mute">
        <p>照近半年漲幅排，越上面代表最近漲得越多。漲跌含股息。</p>
        <p>排第一不代表接下來會漲。用這份名單回測，每個月底換成最強的 2 檔，2016 到 2026 年平均每年賺 6.9%，一直抱 QQQ 是 19.0%；2005 到 2015 年是 3.9% 和 10.8%。回測含股息，已扣交易成本。這是條件篩選，不是買賣建議。</p>
      </div>
    </>
  );
}

function Section({ title, note, empty, rows, onSelect }) {
  if (!rows.length && !empty) return null;
  return (
    <tbody>
      <tr>
        <th scope="rowgroup" colSpan={6} className="px-4 pb-2 pt-5 text-left font-medium md:px-5">
          {title} <span className="num font-normal text-mute">{rows.length}</span>
          <span className="ml-2 text-sm font-normal text-mute max-sm:ml-0 max-sm:block">{note}</span>
        </th>
      </tr>
      {!rows.length && <tr><td colSpan={6} className="border-t border-hair px-4 py-4 text-mute md:px-5">{empty}</td></tr>}
      {rows.map((e) => (
        <tr key={e.ticker} onClick={() => onSelect(e.ticker)} className="cursor-pointer border-t border-hair text-right transition-colors hover:bg-sec">
          <td className="py-2.5 pl-4 pr-2 text-left md:pl-5">
            <button onClick={(ev) => { ev.stopPropagation(); onSelect(e.ticker); }} className="text-left sm:flex sm:items-baseline sm:gap-2">
              <span className="block font-medium">{e.name}</span>
              <span className="block text-sm text-mute">{e.ticker}</span>
            </button>
          </td>
          <td className="num px-2 py-2.5">{fmtNum(e.price)}<Pct value={e.r1} digits={1} className="block text-sm" /></td>
          <td className="px-2 py-2.5 max-sm:pr-4"><Pct value={e.r126} digits={1} className="font-medium" /></td>
          <td className="hidden px-2 py-2.5 sm:table-cell"><Pct value={e.r63} digits={1} /></td>
          <td className="hidden px-2 py-2.5 sm:table-cell sm:pr-5 lg:pr-2"><Pct value={e.toM200} digits={1} /></td>
          <td className="hidden px-2 py-2.5 pr-5 lg:table-cell"><Pct value={e.offHigh} digits={1} /></td>
        </tr>
      ))}
    </tbody>
  );
}
