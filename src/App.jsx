import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMarketData } from './hooks/useMarketData.js';
import { SettingsProvider } from './lib/settings.jsx';
import { useWatchlist } from './lib/watchlist.js';
import { useRoute } from './lib/route.js';
import Header from './components/Header.jsx';
import TickerTape from './components/TickerTape.jsx';
import RRGChart from './components/RRGChart.jsx';
import RankingTable from './components/RankingTable.jsx';
import Heatmap from './components/Heatmap.jsx';
import NewsFeed from './components/NewsFeed.jsx';
import Insights from './components/Insights.jsx';
import Watchlist from './components/Watchlist.jsx';
import SourcePanel from './components/SourcePanel.jsx';
import SectorDrawer from './components/SectorDrawer.jsx';
import MarketGate from './components/MarketGate.jsx';
import Candidates from './components/Candidates.jsx';
import Groups from './components/Groups.jsx';
import StockDrawer from './components/StockDrawer.jsx';
import { mergeNews } from './lib/intel.js';
import { Panel, Seg } from './components/ui.jsx';
import Icon from './components/Icon.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

// Mobile bottom navigation (QA B-01). On ≥lg the first, second and last are main views on the left;
// news and the watchlist share the right column.
const TABS = [
  { key: 'cands', label: '標的', icon: 'M4 17l5-5 4 4 7-8M15 8h5v5' },
  { key: 'groups', label: '族群', icon: 'M4 5h7v6H4zM13 5h7v6h-7zM4 13h7v6H4zM13 13h7v6h-7z' },
  { key: 'watch', label: '自選', icon: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z' },
  { key: 'news', label: '新聞', icon: 'M5 5h14v14H5zM8 9h8M8 13h8M8 17h5' },
  { key: 'more', label: '更多', icon: 'M5 20V10M12 20V4M19 20v-7' },
];
const VIEWS = [['cands', '可交易標的'], ['groups', '可交易族群'], ['more', '大盤與板塊']];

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
  const { snapshot, intel, analysis, ready, loading, progress, refresh } = useMarketData();
  const watch = useWatchlist(intel);
  const news = useMemo(() => mergeNews(snapshot.news, snapshot.sources.news === 'mock' ? null : intel, watch.set), [snapshot.news, snapshot.sources.news, intel, watch.set]);
  const [showSource, setShowSource] = useState(false);
  const [newsSector, setNewsSector] = useState(null);
  const [newsScope, setNewsScope] = useState('all');
  const [group, setGroup] = useState(null); // industry filter of the candidate list
  const { tab, open, setTab, openPanel, closePanel } = useRoute();
  const [view, setView] = useState('cands'); // desktop left and right columns; both follow the tab
  const [side, setSide] = useState('news');
  useEffect(() => (VIEWS.some(([v]) => v === tab) ? setView(tab) : setSide(tab)), [tab]);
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
    setTab(key);
    if (VIEWS.some(([v]) => v === key)) window.scrollTo({ top: 0 });
  }, [setTab]);

  const filterNews = useCallback(
    (ticker) => {
      setNewsSector(ticker);
      setNewsScope('all');
      goTab('news');
    },
    [goTab],
  );

  const showWatchNews = useCallback(() => {
    setNewsScope('watch');
    setNewsSector(null);
    goTab('news');
  }, [goTab]);

  const show = (key) => `${tab === key ? 'flex' : 'hidden'} ${view === key || side === key ? 'lg:flex' : 'lg:hidden'}`;
  const openGroup = analysis.groups.find((g) => g.ticker === open);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted" role="status">
        <span className="mr-2 h-2 w-2 animate-pulse rounded-full bg-accent" /> 載入市場數據…
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20 lg:pb-6">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main').focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-ink-800 focus:px-4 focus:py-2 focus:text-white">跳到主要內容</a>
      <header className="sticky top-0 z-30 border-b border-line bg-ink-950">
        <Header snapshot={snapshot} analysis={analysis} loading={loading} progress={progress} onRefresh={onRefresh} onOpenSource={() => setShowSource(true)} />
        <TickerTape indices={analysis.indices} />
      </header>

      {(snapshot.sources.prices === 'mock' || snapshot.warnings.length > 0) && (
        <div className="mx-auto max-w-[1680px] px-3 pt-3 sm:px-4">
          <button
            onClick={() => setShowSource(true)}
            className="w-full rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-left text-sm text-amber-200 hover:bg-amber-500/10"
          >
            <Icon name="alert" className="mr-1.5 inline h-4 w-4 align-[-2px]" />
            {snapshot.sources.prices === 'mock' ? (
              <>目前顯示<b>模擬數據</b>，不是真實行情。點這裡看怎麼產生真實數據。</>
            ) : (
              snapshot.warnings[0]
            )}
          </button>
        </div>
      )}

      {analysis.error ? (
        <div className="m-4 panel p-6 text-red-300">資料計算失敗：{analysis.error}</div>
      ) : (
        <main id="main" tabIndex={-1} className="mx-auto grid outline-none max-w-[1680px] grid-cols-1 gap-4 p-3 sm:p-4 lg:grid-cols-12">
          <div className={`${VIEWS.some(([v]) => v === tab) ? 'flex' : 'hidden lg:flex'} min-w-0 flex-col gap-4 lg:col-span-8 xl:col-span-9`}>
            <div className="hidden lg:flex">
              <Seg label="主要畫面" value={view} onChange={goTab} options={VIEWS} />
            </div>
            <div className={`${show('cands')} min-w-0 flex-col gap-4`}>
              {intel ? (
                <>
                  <ErrorBoundary name="大盤燈號">
                    <MarketGate intel={intel} />
                  </ErrorBoundary>
                  <ErrorBoundary name="可交易標的">
                    <Candidates intel={intel} watch={watch} group={group} onGroupChange={setGroup} onOpenStock={openPanel} onShowGroups={() => goTab('groups')} onToast={notify} />
                  </ErrorBoundary>
                </>
              ) : (
                <NoMarketData title="可交易標的" />
              )}
            </div>
            <div className={`${show('groups')} min-w-0 flex-col gap-4`}>
              {intel ? (
                <ErrorBoundary name="可交易族群">
                  <Groups intel={intel} watch={watch} onOpenStock={openPanel} onShowCandidates={(key) => { setGroup(key); goTab('cands'); }} />
                </ErrorBoundary>
              ) : (
                <NoMarketData title="可交易族群" />
              )}
            </div>
            <div className={`${show('more')} min-w-0 flex-col gap-4`}>
              <div className="grid min-w-0 items-start gap-4 xl:grid-cols-5">
                <div className="min-w-0 xl:col-span-2">
                  <ErrorBoundary name="輪轉摘要">
                    <Insights insights={analysis.insights} groups={analysis.groups} onSelect={openPanel} />
                  </ErrorBoundary>
                </div>
                <div className="min-w-0 xl:col-span-3">
                  <ErrorBoundary name="RRG">
                    <RRGChart groups={analysis.groups} onSelect={openPanel} />
                  </ErrorBoundary>
                </div>
              </div>
              <ErrorBoundary name="排行">
                <RankingTable groups={analysis.groups} onSelect={openPanel} />
              </ErrorBoundary>
              <ErrorBoundary name="熱力圖">
                <Heatmap stocks={snapshot.stocks} groups={analysis.groups} intel={intel} onSelect={openPanel} onOpenStock={openPanel} watchSet={watch.set} />
              </ErrorBoundary>
            </div>
          </div>

          {/* Right column: news or watchlist at full height; sticky on desktop. */}
          <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:col-span-4 lg:h-[calc(100vh-7.5rem)] lg:self-start xl:col-span-3">
            <div className="hidden lg:flex">
              <Seg label="右側欄" value={side} onChange={goTab} options={[['news', '新聞時事'], ['watch', `自選股 ${watch.list.length}`]]} className="w-full" />
            </div>
            <div className={`${show('watch')} min-h-0 flex-1 flex-col`}>
              <ErrorBoundary name="自選股">
                <Watchlist
                  watch={watch}
                  snapshot={snapshot}
                  news={news}
                  intel={intel}
                  onOpenStock={openPanel}
                  onSelect={openPanel}
                  onShowNews={showWatchNews}
                  onToast={notify}
                  className="min-h-0 lg:h-full"
                />
              </ErrorBoundary>
            </div>
            <div className={`${show('news')} min-h-0 flex-1 flex-col`}>
              <ErrorBoundary name="新聞">
                <NewsFeed
                  news={news}
                  intel={intel}
                  sector={newsSector}
                  onSectorChange={setNewsSector}
                  scope={newsScope}
                  onScopeChange={setNewsScope}
                  watchSet={watch.set}
                  updated={snapshot.asOf}
                  onOpenStock={openPanel}
                  isMock={snapshot.sources.news === 'mock'}
                  className="h-[calc(100dvh-11rem)] lg:h-full"
                />
              </ErrorBoundary>
            </div>
          </div>
        </main>
      )}

      <nav aria-label="主要分頁" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-ink-950 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.map((t) => (
          <button
            key={t.key}
            aria-current={tab === t.key ? 'page' : undefined}
            onClick={() => goTab(t.key)}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${tab === t.key ? 'text-accent' : 'text-muted'}`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={t.icon} />
            </svg>
            {t.label}
          </button>
        ))}
      </nav>

      {/* Always in the page, so screen readers announce new messages. */}
      <div role="status" className="pointer-events-none fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md lg:bottom-6">
        {toast && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-line-strong bg-ink-800 px-4 py-2.5 text-sm text-fg">
            <span className="min-w-0 flex-1">{toast.text}</span>
            {toast.undo && <button onClick={() => { toast.undo(); setToast(null); }} className="min-h-9 shrink-0 px-2 font-medium text-accent hover:underline">復原</button>}
          </div>
        )}
      </div>

      {showSource && <SourcePanel snapshot={snapshot} intel={intel} onClose={() => setShowSource(false)} />}
      {!openGroup && intel?.stocks[open] && <StockDrawer sym={open} intel={intel} news={news} watch={watch} onClose={closePanel} />}
      {openGroup && (
        <SectorDrawer
          group={openGroup}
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
    <Panel title={title}>
      <p className="py-8 text-center text-muted">目前沒有全市場資料，所以列不出標的。下次自動更新成功後會恢復。</p>
    </Panel>
  );
}
