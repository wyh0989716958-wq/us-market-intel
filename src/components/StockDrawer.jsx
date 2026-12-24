import { CHECKS, checklist, fmtDay, fmtGrowth, fmtMoney, movesEnough, nameOf, phaseInfo, tradingViewUrl } from '../lib/intel.js';
import { fmtNum } from '../lib/format.js';
import { btn, Modal, Pct, Row, Status, WatchButton } from './ui.jsx';
import { halfFrom, shouldSwitch, stopFrom } from '../quant/strategy.js';
import NewsList from './NewsList.jsx';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';

const MARK = { pass: ['check', 'text-good', '合格'], fail: ['cross', 'text-bad', '不合格'] };
const NONE = ['minus', 'text-mute', '沒有資料'];
const SESSION = { pre: '開盤前', post: '收盤後' };

const AVERAGES = [
  ['m20', '20 日均線', '短期強弱'],
  ['m50', '50 日均線', '中期，轉弱看這條'],
  ['m200', '200 日均線', '長期，換股看這條'],
];

/** One company: the four conditions first, then what to know before buying. */
export default function StockDrawer({ sym, intel, news, watch, onOpenGroup, onClose }) {
  const s = intel.stocks[sym];
  const ind = intel.industries[s.ind];
  // The feed only carries stories of candidates and watched stocks, so look at the raw list too.
  const own = [...new Map([...news, ...intel.news].filter((n) => n.tickers.includes(sym)).map((n) => [n.title, n])).values()].slice(0, 6);
  const list = checklist(s, intel);
  const passed = list.filter((c) => c.ok).length;
  const { q } = s;

  return (
    <Modal
      place="side"
      label={`${sym} 詳情`}
      onClose={onClose}
      header={
        <div className="flex items-start gap-4">
          <Logo sym={sym} size="lg" />
          <div className="min-w-0">
            <h2 className="text-xl font-medium">{sym} <span className="text-base font-normal">{nameOf(s)}</span></h2>
            {s.zh && <p lang="en" className="text-sm text-mute">{s.name}</p>}
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <span className="num text-lg font-medium">{fmtNum(s.price)}</span>
              <Pct value={s.r1} />
              <span className="text-sm text-mute">市值 {fmtMoney(s.cap)}</span>
            </div>
          </div>
        </div>
      }
    >

        <div className="mb-6 flex flex-wrap gap-2">
          <a href={tradingViewUrl(sym, s)} target="_blank" rel="noreferrer" className={btn('primary')}>
            在 TradingView 看買賣點 <Icon name="external" />
          </a>
          <WatchButton sym={sym} watch={watch} long />
        </div>

        <H note={s.s.usable ? `${passed} / 4 成立` : null}>策略四項條件</H>
        <ul className="divide-y divide-hair border-y border-hair">
          {list.map((c) => (
            <li key={c.label} className="flex items-start gap-2.5 py-2.5">
              <Icon name={c.ok ? 'check' : 'cross'} className={`mt-0.5 h-5 w-5 ${c.ok ? 'text-good' : 'text-bad'}`} />
              <span className="min-w-0">
                {c.label}<span className="sr-only">{c.ok ? '：成立' : '：不成立'}</span>
                {c.note && <span className="block text-sm text-mute">{c.note}</span>}
              </span>
              <span className="num ml-auto shrink-0 text-right text-sm">{c.value}</span>
            </li>
          ))}
        </ul>
        <p className="mb-6 mt-2 text-sm text-mute">
          {!s.s.usable
            ? '這檔上市不到一年或成交太少，不適用這套策略。'
            : `${passed === 4 ? '四項都成立。收盤確認後，隔天開盤買。' : passed === 3 && !intel.market.up ? '只有大盤不成立。收盤確認後，隔天開盤要買最多買一半。' : '還有 ' + (4 - passed) + ' 項不成立，先不買。'}${movesEnough(s) ? '' : '這檔日波動偏小，所以不在預設名單裡。'}`}
        </p>

        <H note="現價比均線高或低多少">關鍵均線</H>
        <div className="divide-y divide-hair border-y border-hair">
          {AVERAGES.map(([k, name, use]) => (
            <Row key={k} label={<>{name}<span className="block">{use}</span></>}>
              <span className="num font-medium">{s.s[k] == null ? '—' : fmtNum(s.s[k])}</span>
              {s.s[k] != null && <Pct value={s.price / s.s[k] - 1} digits={1} className="block text-sm" />}
            </Row>
          ))}
          <Row label="換股檢查">{switchText(s.s)}</Row>
        </div>
        <p className="mb-6 mt-2 text-sm text-mute">支撐和壓力的價位在 TradingView 腳本上。測試中，股價碰到均線、支撐或壓力後的漲跌和平常日子差不多，只能當參考。</p>

        <H>買進前先知道</H>
        <div className="mb-6 divide-y divide-hair border-y border-hair">
          <Row label="用現價買，停損價會在"><span className="num font-medium">{fmtNum(stopFrom(s.price))}</span></Row>
          <Row label="漲到這裡先賣一半"><span className="num font-medium">{fmtNum(halfFrom(s.price))}</span></Row>
          <Row label="族群">{ind ? <><button onClick={() => onOpenGroup(s.ind)} className="underline decoration-edge underline-offset-4 hover:decoration-ink">{ind.name}</button>　<Status color={phaseInfo(ind).color} className="text-sm text-mute">{phaseInfo(ind).label}</Status></> : '未分類'}</Row>
          <Row label="財報日">{s.er ? <span>{fmtDay(s.er.d)}{s.er.t ? ` ${SESSION[s.er.t]}` : ''}（預計）</span> : '兩週內沒有'}</Row>
          <Row label="每天平均波動"><span className="num">{s.s.vol == null ? '—' : `${(s.s.vol * 100).toFixed(1)}%`}</span></Row>
          <Row label="每天成交金額"><span className="num">{fmtMoney(s.dv)}</span></Row>
          <Row label="近一週"><Pct value={s.r5} digits={1} /></Row>
          <Row label="近一月"><Pct value={s.r21} digits={1} /></Row>
          <Row label="近三月"><Pct value={s.r63} digits={1} /></Row>
        </div>

        <H note={q.asOf ? `財報截至 ${q.asOf}` : '沒有近期財報'}>財務檢查{q.good ? '：好公司' : ''}</H>
        <ul className="mb-6 divide-y divide-hair border-y border-hair">
          {CHECKS.map((c) => {
            const [icon, cls, word] = MARK[q.checks[c.key]] ?? NONE;
            return (
              <li key={c.key} className="flex items-start gap-2.5 py-2">
                <Icon name={icon} className={`mt-0.5 h-5 w-5 ${cls}`} />
                <span className="min-w-0">{c.label}<span className="sr-only">：{word}</span><span className="block text-sm text-mute">{c.rule}</span></span>
                {c.key === 'growth' && <span className="num ml-auto">{fmtGrowth(q.growth)}</span>}
                {c.key === 'margin' && q.margin != null && <span className="num ml-auto">{(q.margin * 100).toFixed(0)}%</span>}
              </li>
            );
          })}
        </ul>

        <H>相關新聞</H>
        {own.length ? <NewsList items={own} /> : <p className="text-sm text-mute">近 5 天沒有收錄到這檔的新聞。</p>}
    </Modal>
  );
}

function switchText(s) {
  if (s.m200 == null || s.r126 == null) return '資料不足';
  if (shouldSwitch(s)) return <><Status color="#c98a00">考慮換股</Status><span className="block text-sm text-mute">輸大盤，也低於 200 日均線</span></>;
  if (!s.strong) return '留意：半年漲幅輸給大盤';
  if (!s.above) return '留意：低於 200 日均線';
  return <Status color="#1a9e4b">不用換</Status>;
}

const H = ({ children, note }) => (
  <h3 className="mb-2 flex items-baseline justify-between gap-3 font-medium">{children}{note && <span className="text-sm font-normal text-mute">{note}</span>}</h3>
);
