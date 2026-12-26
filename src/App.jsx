import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMarketData } from './hooks/useMarketData.js';
import { SettingsProvider } from './lib/settings.jsx';
import { useWatchlist } from './lib/watchlist.js';
import { useRoute } from './lib/route.js';
import { candidates, isIntraday, mergeNews } from './lib/intel.js';
import { MoreSheet, PhoneBar, PhoneTop, SideNav } from './components/Nav.jsx';
import Today from './components/Today.jsx';
import Candidates from './components/Candidates.jsx';
import Etfs from './components/Etfs.jsx';
import Groups from './components/Groups.jsx';
import Rules from './components/Rules.jsx';
import NewsFeed from './components/NewsFeed.jsx';
import Watchlist from './components/Watchlist.jsx';
import Insights from './components/Insights.jsx';
import RRGChart from './components/RRGChart.jsx';
import RankingTable from './components/RankingTable.jsx';
import Heatmap from './components/Heatmap.jsx';
import StockDrawer from './components/StockDrawer.jsx';
import SectorDrawer from './components/SectorDrawer.jsx';
import SourcePanel from './components/SourcePanel.jsx';
import SearchDialog from './components/SearchDialog.jsx';
import GateChart from './components/GateChart.jsx';
import Ticker from './components/Ticker.jsx';
import Calendar from './components/Calendar.jsx';
import { useCalendar } from './hooks/useCalendar.js';
import { Block, PageHead, Tabs } from './components/ui.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

const NAMES = { today: '今天', groups: '資金流向', cands: '可交易標的', etf: 'ETF 強弱', rules: '買賣規則', news: '新聞時事', calendar: '行事曆', more: '大盤與板塊', watch: '自選股' };

const TOAST = {
  snapshot: (d) => `已載入最近一次自動更新的資料（資料日 ${d}）`,
  kept: (d) => `現在連不到新資料，先保留 ${d} 的資料。請檢查網路後再試一次。`,
  mock: () => '找不到真實資料，目前顯示模擬數據。執行 npm run fetch-data 就能產生真實資料。',
  live: () => '已從即時 API 更新',
  busy: () => '更新進行中…',
};

export default function App() {
  return (
    <SettingsProvider>
      <Dashboard />
    </SettingsProvider>
  );
}

function Dashboard() {
  const { snapshot, intel, analysis, ready, loading, refresh } = useMarketData();
  const watch = useWatchlist(intel);
  const releases = useCalendar(intel?.generatedAt);
  const news = useMemo(() => mergeNews(snapshot.news, snapshot.sources.news === 'mock' ? null : intel, watch.set), [snapshot.news, snapshot.sources.news, intel, watch.set]);
  const [dialog, setDialog] = useState(null); // 'source' | 'search' | 'menu'
  const [newsSector, setNewsSector] = useState(null);
  const [newsScope, setNewsScope] = useState('all');
  const [group, setGroup] = useState(null); // industry filter of the candidate list
  const [focus, setFocus] = useState(null); // { key, at }: industry to open on the money-flow page, and when it was asked for
  const { tab, open, setTab, openPanel, closePanel } = useRoute();
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), toast.undo ? 8000 : Math.max(3200, toast.text.length * 160));
    return () => clearTimeout(t);
  }, [toast]);
  const notify = useCallback((text, undo) => setToast({ text, undo }), []);

  // QA B-07: the refresh button always gives feedback.
  const onRefresh = useCallback(async () => {
    const res = await refresh();
    notify(TOAST[res](analysis.asOfDate));
  }, [refresh, notify, analysis.asOfDate]);

  const goTab = useCallback((key) => {
    setDialog(null);
    setFocus(null);
    setTab(key);
    window.scrollTo({ top: 0 });
  }, [setTab]);

  const openGroup = useCallback((key) => {
    goTab('groups');
    setFocus({ key, at: Date.now() }); // the time makes the same group open and scroll again
  }, [goTab]);

  useEffect(() => {
    document.title = `${NAMES[tab]}｜美股情報局`;
  }, [tab]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDialog((d) => (d === 'search' ? null : 'search'));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filterNews = useCallback((ticker) => {
    setNewsSector(ticker);
    setNewsScope('all');
    goTab('news');
  }, [goTab]);
  const showWatchNews = useCallback(() => {
    setNewsScope('watch');
    setNewsSector(null);
    goTab('news');
  }, [goTab]);

  const openFund = analysis.groups.find((g) => g.ticker === open) ?? analysis.broad.find((g) => g.ticker === open);
  const counts = useMemo(() => ({ cands: intel ? candidates(intel).filter((c) => c.s.isNew).length : 0 }), [intel]);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-mute" role="status">載入市場資料…</div>
    );
  }

  const mock = snapshot.sources.prices === 'mock';
  const views = <Tabs label="標的種類" value={tab} onChange={goTab} options={[['cands', `個股${intel ? ` ${candidates(intel).length}` : ''}`], ['etf', `ETF${mock ? '' : ` ${analysis.etfs.strong.length}`}`]]} className="-ml-0.5 mb-4" />;
  const intraday = !mock && isIntraday(snapshot.asOf, analysis.asOfDate);
  const time = new Date(snapshot.asOf).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  const updated = mock ? '目前是模擬資料' : `${intraday ? '盤中' : '收盤'}行情，${time} 更新`;

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[84px_minmax(0,1fr)] nav:grid-cols-[224px_minmax(0,1fr)]">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main').focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:text-white">跳到主要內容</a>
      <PhoneTop onSearch={() => setDialog('search')} onRefresh={onRefresh} loading={loading} />
      <SideNav tab={tab} onTab={goTab} counts={counts} updated={updated} onOpenSource={() => setDialog('source')} onRefresh={onRefresh} loading={loading} />

      <div className="min-w-0">
        {(mock || snapshot.warnings.length > 0) && (
          <button onClick={() => setDialog('source')} className="flex min-h-11 w-full items-center gap-3 bg-ink px-4 py-2 text-left text-sm text-white md:px-7 nav:px-10">
            <span className="font-medium">{mock ? '模擬資料' : '注意'}</span>
            <span className="text-white/70">{mock ? '不是真實行情，點這裡看怎麼產生真實資料。' : snapshot.warnings[0]}</span>
          </button>
        )}
        <Ticker indices={analysis.indices} />
        <main id="main" tabIndex={-1} className="mx-auto max-w-[1312px] px-4 pb-28 outline-none md:px-7 md:pb-12 nav:px-10">
          {analysis.error ? (
            <p className="card mt-8 p-6 text-bad">資料計算失敗：{analysis.error}</p>
          ) : (
            <ErrorBoundary key={tab} name={NAMES[tab]}>
              {tab === 'today' && <Today {...{ intel, watch, updated }} etfs={mock ? null : analysis.etfs.strong} onOpenStock={openPanel} onOpenGroup={openGroup} onTab={goTab} onSearch={() => setDialog('search')} />}
              {tab === 'cands' && (intel ? <Candidates {...{ intel, watch, group, views }} onGroupChange={setGroup} onOpenStock={openPanel} onShowGroups={() => goTab('groups')} onShowRules={() => goTab('rules')} onToast={notify} /> : <NoMarketData title={NAMES.cands} />)}
              {tab === 'etf' && (mock ? <NoMarketData title={NAMES.cands} /> : <Etfs etfs={analysis.etfs} date={analysis.asOfDate} {...{ intraday, views }} onSelect={openPanel} />)}
              {tab === 'groups' && (intel ? <Groups key={focus?.at} {...{ intel, watch, news }} focus={focus?.key} onOpenStock={openPanel} onShowCandidates={(key) => { setGroup(key); goTab('cands'); }} /> : <NoMarketData title={NAMES.groups} />)}
              {tab === 'rules' && <Rules intel={intel} />}
              {tab === 'news' && (
                <NewsFeed
                  {...{ news, intel }}
                  sector={newsSector}
                  onSectorChange={setNewsSector}
                  scope={newsScope}
                  onScopeChange={setNewsScope}
                  watchSet={watch.set}
                  updated={snapshot.asOf}
                  onOpenStock={openPanel}
                  isMock={snapshot.sources.news === 'mock'}
                />
              )}
              {tab === 'calendar' && <Calendar intel={intel} values={releases} onOpenStock={openPanel} />}
              {tab === 'watch' && <Watchlist {...{ watch, snapshot, news, intel }} onOpenStock={openPanel} onSelect={openPanel} onShowNews={showWatchNews} onToast={notify} />}
              {tab === 'more' && (
                <>
                  <PageHead title={NAMES.more} sub="大盤走勢，還有各板塊 ETF 的價格強弱。" />
                  <div className="grid min-w-0 gap-9">
                    {intel?.market.history && <Block title="SPY 和 200 日均線" note="大盤條件看這兩條線"><GateChart history={intel.market.history} since={intel.market.since} up={intel.market.up} /></Block>}
                    <div className="grid min-w-0 items-start gap-x-6 gap-y-9 lg:grid-cols-5">
                      <div className="min-w-0 lg:col-span-3"><ErrorBoundary name="相對輪動圖"><RRGChart groups={analysis.groups} onSelect={openPanel} /></ErrorBoundary></div>
                      <div className="min-w-0 lg:col-span-2"><ErrorBoundary name="輪轉摘要"><Insights insights={analysis.insights} groups={analysis.groups} onSelect={openPanel} /></ErrorBoundary></div>
                    </div>
                    <ErrorBoundary name="排行"><RankingTable groups={analysis.groups} onSelect={openPanel} /></ErrorBoundary>
                    <ErrorBoundary name="熱力圖"><Heatmap stocks={snapshot.stocks} groups={analysis.groups} intel={intel} onSelect={openPanel} onOpenStock={openPanel} watchSet={watch.set} /></ErrorBoundary>
                  </div>
                </>
              )}
            </ErrorBoundary>
          )}
        </main>
      </div>

      <PhoneBar tab={tab} onTab={goTab} onMore={() => setDialog('menu')} />

      {/* Always in the page, so screen readers announce new messages. */}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-20 z-50 mx-auto max-w-md md:bottom-6">
        {toast && (
          <div className="pointer-events-auto flex min-h-12 items-center gap-3 rounded-2xl bg-ink py-2 pl-5 pr-2 text-sm text-white">
            <span className="min-w-0 flex-1 py-1">{toast.text}</span>
            {toast.undo && <button onClick={() => { toast.undo(); setToast(null); }} className="min-h-9 shrink-0 rounded-full bg-white/15 px-4 font-medium hover:bg-white/25">復原</button>}
          </div>
        )}
      </div>

      {dialog === 'source' && <SourcePanel snapshot={snapshot} intel={intel} onClose={() => setDialog(null)} />}
      {dialog === 'menu' && <MoreSheet tab={tab} onTab={goTab} updated={updated} onOpenSource={() => setDialog('source')} onClose={() => setDialog(null)} />}
      {dialog === 'search' && <SearchDialog intel={intel} onOpen={(sym) => { setDialog(null); openPanel(sym); }} onOpenGroup={openGroup} onClose={() => setDialog(null)} />}
      {!openFund && intel?.stocks[open] && <StockDrawer sym={open} intel={intel} news={news} watch={watch} onOpenGroup={openGroup} onClose={closePanel} />}
      {openFund && (
        <SectorDrawer
          group={openFund}
          stocks={snapshot.stocks}
          news={news}
          benchReturns={analysis.benchReturns}
          onClose={closePanel}
          onFilterNews={filterNews}
          onOpenStock={openPanel}
        />
      )}
    </div>
  );
}

/** Never replaced by mock data: an invented candidate could be taken for a real one (D-024). */
function NoMarketData({ title }) {
  return (
    <>
      <PageHead title={title} />
      <p className="card px-6 py-10 text-center text-mute">目前沒有全市場資料，所以列不出標的。下次自動更新成功後會恢復。</p>
    </>
  );
}
