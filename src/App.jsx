import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMarketData } from './hooks/useMarketData.js';
import { SettingsProvider } from './lib/settings.jsx';
import { useWatchlist } from './lib/watchlist.js';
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
import Radar from './components/Radar.jsx';
import StockDrawer from './components/StockDrawer.jsx';
import { mergeNews } from './lib/intel.js';
import { Seg } from './components/ui.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';

// Mobile bottom navigation (QA B-01). On ≥lg the first, second and last are main views switched at the
// top; watchlist and news are always visible on the right.
const TABS = [
  { key: 'radar', label: '雷達', icon: 'M12 12l6-6M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5' },
  { key: 'rotation', label: '輪轉', icon: 'M4 12a8 8 0 1 0 8-8M12 4v4M4 12H8' },
  { key: 'watch', label: '自選', icon: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z' },
  { key: 'news', label: '新聞', icon: 'M5 5h14v14H5zM8 9h8M8 13h8M8 17h5' },
  { key: 'more', label: '更多', icon: 'M5 20V10M12 20V4M19 20v-7' },
];
const VIEWS = [['radar', '資金雷達'], ['rotation', '板塊輪動'], ['more', '排行與熱力圖']];

const TOAST = {
  snapshot: (d) => `已載入最近一次自動更新的資料（資料日 ${d}）`,
  mock: () => '找不到每日快照，顯示模擬數據。執行 npm run fetch-data 即可產生真實數據。',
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
  const [stock, setStock] = useState(null);
  const news = useMemo(() => mergeNews(snapshot.news, snapshot.sources.news === 'mock' ? null : intel, watch.set), [snapshot.news, snapshot.sources.news, intel, watch.set]);
  const [showSource, setShowSource] = useState(false);
  const [selected, setSelected] = useState(null);
  const [newsSector, setNewsSector] = useState(null);
  const [watchOnly, setWatchOnly] = useState(false);
  const [tab, setTab] = useState('radar');
  const [view, setView] = useState('radar'); // desktop main view; follows the mobile tab
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // QA B-07: the refresh button always gives feedback.
  const onRefresh = useCallback(async () => {
    const res = await refresh();
    setToast(TOAST[res](analysis.asOfDate));
  }, [refresh, analysis.asOfDate]);

  const goTab = useCallback((key) => {
    setTab(key);
    if (VIEWS.some(([v]) => v === key)) setView(key);
    window.scrollTo({ top: 0 });
  }, []);

  const filterNews = useCallback(
    (ticker) => {
      setNewsSector(ticker);
      setSelected(null);
      goTab('news');
    },
    [goTab],
  );

  const showWatchNews = useCallback(() => {
    setWatchOnly(true);
    setNewsSector(null);
    goTab('news');
  }, [goTab]);

  const main = (key) => `${tab === key ? 'flex' : 'hidden'} ${view === key ? 'lg:flex' : 'lg:hidden'}`;
  const side = (key) => (tab === key ? 'flex' : 'hidden lg:flex');
  const selectedGroup = analysis.groups.find((g) => g.ticker === selected);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted" role="status">
        <span className="mr-2 h-2 w-2 animate-pulse rounded-full bg-accent" /> 載入市場數據…
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20 lg:pb-6">
      <header className="sticky top-0 z-30 border-b border-line bg-ink-950/90 backdrop-blur">
        <Header snapshot={snapshot} analysis={analysis} loading={loading} progress={progress} onRefresh={onRefresh} onOpenSource={() => setShowSource(true)} />
        <TickerTape indices={analysis.indices} />
      </header>

      {(snapshot.sources.prices === 'mock' || snapshot.warnings.length > 0) && (
        <div className="mx-auto max-w-[1680px] px-3 pt-3 sm:px-4">
          <button
            onClick={() => setShowSource(true)}
            className="w-full rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-left text-xs text-amber-200 hover:bg-amber-500/10"
          >
            {snapshot.sources.prices === 'mock' ? (
              <>⚠ 目前顯示<b>模擬數據</b>（非真實行情）。點此查看如何產生真實數據 →</>
            ) : (
              <>⚠ {snapshot.warnings[0]}</>
            )}
          </button>
        </div>
      )}

      {analysis.error ? (
        <div className="m-4 panel p-6 text-red-300">資料計算失敗：{analysis.error}</div>
      ) : (
        <main className="mx-auto grid max-w-[1680px] grid-cols-1 gap-4 p-3 sm:p-4 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-8 xl:col-span-9">
            <div className="hidden lg:flex">
              <Seg label="主要畫面" value={view} onChange={goTab} options={VIEWS} />
            </div>
            <div className={`${main('radar')} min-w-0 flex-col gap-4`}>
              <ErrorBoundary name="資金雷達">
                <Radar intel={intel} watch={watch} onOpenStock={setStock} />
              </ErrorBoundary>
            </div>
            <div className={`${main('rotation')} min-w-0 flex-col gap-4`}>
              <div className="grid min-w-0 items-start gap-4 xl:grid-cols-5">
                <div className="min-w-0 xl:col-span-2">
              <ErrorBoundary name="輪轉摘要">
                <Insights insights={analysis.insights} groups={analysis.groups} onSelect={setSelected} />
              </ErrorBoundary>
                </div>
                <div className="min-w-0 xl:col-span-3">
              <ErrorBoundary name="RRG">
                <RRGChart groups={analysis.groups} onSelect={setSelected} />
              </ErrorBoundary>
                </div>
              </div>
            </div>
            <div className={`${main('more')} min-w-0 flex-col gap-4`}>
              <ErrorBoundary name="排行">
                <RankingTable groups={analysis.groups} onSelect={setSelected} />
              </ErrorBoundary>
              <ErrorBoundary name="熱力圖">
                <Heatmap stocks={snapshot.stocks} groups={analysis.groups} onSelect={setSelected} watchSet={watch.set} />
              </ErrorBoundary>
            </div>
          </div>

          {/* Right column: watchlist on top, news fills the rest; sticky on desktop. */}
          <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-24 lg:col-span-4 lg:h-[calc(100vh-7.5rem)] lg:self-start xl:col-span-3">
            <div className={`${side('watch')} min-h-0 flex-col lg:max-h-[38%] lg:shrink-0`}>
              <ErrorBoundary name="自選股">
                <Watchlist
                  watch={watch}
                  snapshot={snapshot}
                  news={news}
                  intel={intel}
                  onOpenStock={setStock}
                  groups={analysis.groups}
                  onSelect={setSelected}
                  onShowNews={showWatchNews}
                  className="min-h-0 lg:h-full"
                />
              </ErrorBoundary>
            </div>
            <div className={`${side('news')} min-h-0 flex-1 flex-col`}>
              <ErrorBoundary name="新聞">
                <NewsFeed
                  news={news}
                  intel={intel}
                  sector={newsSector}
                  onSectorChange={setNewsSector}
                  watchOnly={watchOnly}
                  onWatchOnlyChange={setWatchOnly}
                  watchSet={watch.set}
                  isMock={snapshot.sources.news === 'mock'}
                  className="h-[calc(100dvh-11rem)] lg:h-full"
                />
              </ErrorBoundary>
            </div>
          </div>
        </main>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-ink-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {TABS.map((t) => (
          <button
            key={t.key}
            aria-pressed={tab === t.key}
            onClick={() => goTab(t.key)}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${tab === t.key ? 'text-accent' : 'text-muted'}`}
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d={t.icon} />
            </svg>
            {t.label}
          </button>
        ))}
      </nav>

      {toast && (
        <div role="status" className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md rounded-lg border border-line-strong bg-ink-800 px-4 py-2.5 text-sm text-fg shadow-xl lg:bottom-6">
          {toast}
        </div>
      )}

      {showSource && <SourcePanel snapshot={snapshot} intel={intel} onClose={() => setShowSource(false)} />}
      {stock && intel?.stocks[stock] && <StockDrawer sym={stock} intel={intel} watch={watch} onClose={() => setStock(null)} />}
      {selectedGroup && (
        <SectorDrawer
          group={selectedGroup}
          stocks={snapshot.stocks}
          news={news}
          benchReturns={analysis.benchReturns}
          onClose={() => setSelected(null)}
          onFilterNews={filterNews}
        />
      )}
    </div>
  );
}
