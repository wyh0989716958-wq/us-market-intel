import { Mark } from './Icon.jsx';
import Icon from './Icon.jsx';
import { Modal } from './ui.jsx';

// `short` is used under the icons of the tablet rail and in the phone's bottom bar.
const GROUPS = [
  { items: [{ key: 'today', label: '今天', short: '今天', icon: 'home' }] },
  { title: '策略', items: [
    { key: 'groups', label: '資金流向', short: '資金', icon: 'flow' },
    { key: 'cands', label: '可交易標的', short: '標的', icon: 'target' },
    { key: 'rules', label: '買賣規則', short: '規則', icon: 'rules' },
  ] },
  { title: '市場', items: [
    { key: 'calendar', label: '行事曆', short: '行事曆', icon: 'calendar' },
    { key: 'news', label: '新聞時事', short: '新聞', icon: 'news' },
    { key: 'more', label: '大盤與板塊', short: '大盤', icon: 'market' },
  ] },
  { title: '我的', items: [{ key: 'watch', label: '自選股', short: '自選', icon: 'star' }] },
];
const ITEMS = GROUPS.flatMap((g) => g.items);
/** A real link, so it can be opened in a new tab; a plain click stays in this page. */
function NavLink({ to, onTab, on, className, children }) {
  return (
    <a
      href={`#${to}`}
      aria-current={on ? 'page' : undefined}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onTab(to);
      }}
      className={className}
    >
      {children}
    </a>
  );
}

// The ETF list is the second view of the candidates page (D-057).
const isOn = (tab, key) => tab === key || (key === 'cands' && tab === 'etf');

const PHONE = ['today', 'groups', 'cands', 'news'];

/** Left menu from 768px (icons with short names) and in full from 1240px. */
export function SideNav({ tab, onTab, counts, updated, onOpenSource, onRefresh, loading }) {
  return (
    <aside className="scroll-thin sticky top-0 hidden h-dvh flex-col overflow-y-auto bg-surface md:flex">
      <p className="flex min-h-16 items-center justify-center gap-2.5 font-medium nav:justify-start nav:px-6"><Mark /><span className="hidden nav:inline">美股情報局</span></p>
      <nav aria-label="主選單" className="px-2 nav:px-3">
        {GROUPS.map((g, i) => (
          <div key={i} className="border-hair not-first:mt-2 not-first:border-t not-first:pt-2 nav:not-first:mt-0 nav:not-first:border-0 nav:not-first:pt-3.5">
            {g.title && <h2 className="mb-0.5 hidden px-3 text-xs text-mute nav:block">{g.title}</h2>}
            {g.items.map((t) => {
              const on = isOn(tab, t.key);
              const n = counts[t.key];
              return (
                <NavLink
                  key={t.key}
                  to={t.key}
                  onTab={onTab}
                  on={on}
                  className={`relative flex w-full flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-xs transition-colors nav:min-h-10 nav:flex-row nav:gap-3 nav:rounded-full nav:px-3 nav:py-1 nav:text-base ${on ? 'bg-sec2 font-medium' : 'hover:bg-hair'}`}
                >
                  <Icon name={t.icon} className={`h-5 w-5 ${on ? 'text-ink' : 'text-mute'}`} />
                  <span className="nav:hidden">{t.short}</span>
                  <span className="hidden nav:inline">{t.label}</span>
                  {n > 0 && (
                    <span className="num absolute right-1.5 top-0.5 min-w-5 rounded-full bg-ink px-1.5 text-center text-xs font-medium text-white nav:static nav:ml-auto">
                      {n}<span className="sr-only"> 檔剛站上新高</span>
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="mt-auto px-2 pb-4 pt-6 nav:px-3">
        <button onClick={onOpenSource} className="flex w-full flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-xs text-mute transition-colors hover:bg-hair hover:text-ink nav:items-start nav:px-3 nav:text-left">
          <Icon name="data" className="h-5 w-5 nav:hidden" />
          <span className="nav:hidden">資料</span>
          <span className="hidden nav:inline">{updated}</span>
        </button>
        <button onClick={onRefresh} disabled={loading} aria-label="重新整理" className="mt-1 flex w-full flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-xs transition-colors hover:bg-hair disabled:opacity-50 nav:mt-2 nav:min-h-9 nav:flex-row nav:gap-2 nav:rounded-full nav:bg-sec2 nav:text-sm nav:font-medium nav:hover:bg-sec3">
          <Icon name="refresh" className={`h-5 w-5 nav:h-4 nav:w-4 ${loading ? 'animate-spin' : ''}`} />
          <span className="nav:hidden">更新</span>
          <span className="hidden nav:inline">{loading ? '更新中…' : '重新整理'}</span>
        </button>
      </div>
    </aside>
  );
}

export function PhoneTop({ onSearch, onRefresh, loading }) {
  return (
    <header className="flex min-h-14 items-center gap-2.5 bg-canvas pl-4 pr-2 md:hidden">
      <Mark /> <span className="mr-auto font-medium">美股情報局</span>
      <button onClick={onRefresh} disabled={loading} aria-label="重新整理" className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-sec active:bg-sec2 disabled:opacity-50"><Icon name="refresh" className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} /></button>
      <button onClick={onSearch} aria-label="找股票或族群" className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-sec active:bg-sec2"><Icon name="search" className="h-5 w-5" /></button>
    </header>
  );
}

export function PhoneBar({ tab, onTab, onMore }) {
  const cls = (on) => `flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs transition-colors active:bg-sec ${on ? 'font-medium text-ink' : 'text-mute'}`;
  return (
    <nav aria-label="主選單" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-hair bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden">
      {PHONE.map((k) => ITEMS.find((t) => t.key === k)).map((t) => (
        <NavLink key={t.key} to={t.key} onTab={onTab} on={isOn(tab, t.key)} className={cls(isOn(tab, t.key))}>
          <Icon name={t.icon} className="h-5 w-5" filled={false} />{t.short}
        </NavLink>
      ))}
      <button onClick={onMore} aria-haspopup="dialog" className={cls(!PHONE.some((k) => isOn(tab, k)))}><Icon name="menu" className="h-5 w-5" />更多</button>
    </nav>
  );
}

/** The rest of the menu on phones. */
export function MoreSheet({ tab, onTab, onOpenSource, updated, onClose }) {
  const row = 'flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left transition-colors hover:bg-sec';
  return (
    <Modal label="更多" place="side" onClose={onClose} header={<h2 className="font-medium">更多</h2>}>
      <div className="-mx-3 -mt-2">
        {ITEMS.filter((t) => !PHONE.includes(t.key)).map((t) => (
          <NavLink key={t.key} to={t.key} onTab={onTab} on={isOn(tab, t.key)} className={`${row} ${isOn(tab, t.key) ? 'bg-sec2 font-medium' : ''}`}>
            <Icon name={t.icon} className="h-5 w-5 text-mute" />{t.label}
          </NavLink>
        ))}
        <button onClick={onOpenSource} className={row}><Icon name="data" className="h-5 w-5 text-mute" /><span>資料來源與設定<span className="block text-sm text-mute">{updated}</span></span></button>
      </div>
    </Modal>
  );
}
