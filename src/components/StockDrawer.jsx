import { CHECKS, STATES, checklist, fmtDay, fmtGrowth, fmtMoney, movesEnough, tradingViewUrl, translateUrl } from '../lib/intel.js';
import { fmtNum, timeAgo } from '../lib/format.js';
import { btn, Modal, Pct, Row, Status, WatchButton } from './ui.jsx';
import { stopFrom } from '../quant/strategy.js';
import Icon from './Icon.jsx';

const MARK = { pass: ['check', 'text-good', '合格'], fail: ['cross', 'text-bad', '不合格'] };
const NONE = ['minus', 'text-mute', '沒有資料'];
const SESSION = { pre: '開盤前', post: '收盤後' };

/** One company: the four conditions first, then what to know before buying. */
export default function StockDrawer({ sym, intel, news, watch, onClose }) {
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
        <>
            <h2 className="text-xl font-medium">{sym} <span className="text-base font-normal text-mute">{s.name}</span></h2>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
              <span className="num text-lg font-medium">{fmtNum(s.price)}</span>
              <Pct value={s.r1} />
              <span className="text-sm text-mute">市值 {fmtMoney(s.cap)}</span>
            </div>
        </>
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
            : `${passed === 4 ? '四項都成立。等 1 小時收盤站上才買，停損看腳本。' : '還有 ' + (4 - passed) + ' 項不成立，先不買。'}${movesEnough(s) ? '' : '這檔日波動偏小，所以不在預設名單裡。'}`}
        </p>

        <H>買進前先知道</H>
        <div className="mb-6 divide-y divide-hair border-y border-hair">
          <Row label="用現價買，停損價會在"><span className="num font-medium">{fmtNum(stopFrom(s.price))}</span></Row>
          <Row label="族群">{ind ? <>{ind.name}　<Status color={STATES[ind.state].color} className="text-sm text-mute">{STATES[ind.state].label}</Status></> : '未分類'}</Row>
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
        {own.length ? (
          <ul className="divide-y divide-hair border-y border-hair">
            {own.map((n) => (
              <li key={n.id} className="py-2.5">
                <a href={n.url} target="_blank" rel="noreferrer" lang={n.lang === 'zh' ? 'zh-Hant' : 'en'} className="underline-offset-4 hover:underline">{n.title}</a>
                <span className="mt-0.5 flex gap-3 text-sm text-mute">
                  {timeAgo(n.time)}，{n.source}
                  {n.lang !== 'zh' && <a href={translateUrl(n.title)} target="_blank" rel="noreferrer" className="text-ink underline decoration-edge underline-offset-4 hover:decoration-ink">翻成中文</a>}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-mute">近 5 天沒有收錄到這檔的新聞。</p>
        )}
    </Modal>
  );
}

const H = ({ children, note }) => (
  <h3 className="mb-2 flex items-baseline justify-between gap-3 font-medium">{children}{note && <span className="text-sm font-normal text-mute">{note}</span>}</h3>
);
