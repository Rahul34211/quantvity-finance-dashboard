import { Suspense, lazy, useEffect, useRef, useState } from 'react';
// @ts-ignore
import * as ReactGridLayout from 'react-grid-layout';
const Responsive = ReactGridLayout.Responsive;

import 'react-grid-layout/css/styles.css';
import 'react-resizable/css/styles.css';
import { Loader2 } from 'lucide-react';
import { WidgetWrapper } from './WidgetWrapper';
import { ErrorBoundary } from './ErrorBoundary';
import { Watchlist } from './Watchlist';
import { MainChart } from './MainChartV2';
import { AnalysisPanel } from './AnalysisPanel';
import { NewsFeed } from './NewsFeed';
import { CryptoPanel } from './CryptoPanel';
import { PortfolioTracker } from './PortfolioTracker';
import MarketPredictionsTable from './MarketPredictionsTable';
import { WorkspaceService } from '../services/workspaceService';

// Lazy components
const MasterAnalysisPanel = lazy(() => import('./MasterAnalysisPanel').then(m => ({ default: m.MasterAnalysisPanel })));
const SentimentGauge = lazy(() => import('./SentimentGauge').then(m => ({ default: m.SentimentGauge })));

import { useMarketData } from '../context/MarketDataContext';

interface DashboardGridProps {
    activeTab: 'analysis' | 'predictions';
    onLayoutChange: (layout: any, layouts: any) => void;
}

export function DashboardGrid({ activeTab, onLayoutChange }: DashboardGridProps) {
    const { getSelectedStock } = useMarketData();
    const stock = getSelectedStock();
    const workspace = WorkspaceService.getActiveWorkspace();
    const containerRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(1200);

    const layouts = workspace.layouts || {
        lg: [
            // Row 1: Main content (12 columns total)
            { i: 'watchlist', x: 0, y: 0, w: 2, h: 12, minW: 2, minH: 6 },     // Left sidebar
            { i: 'chart', x: 2, y: 0, w: 6, h: 8, minW: 4, minH: 5 },          // Main chart
            { i: 'analysis', x: 8, y: 0, w: 4, h: 6, minW: 3, minH: 4 },       // Right panel top
            { i: 'intelligence', x: 8, y: 6, w: 4, h: 6, minW: 3, minH: 4 },   // Right panel bottom
            // Row 2: Bottom panels (below chart, not overlapping)
            { i: 'news', x: 2, y: 8, w: 3, h: 4, minW: 2, minH: 3 },           // Bottom left
            { i: 'crypto', x: 5, y: 8, w: 3, h: 4, minW: 2, minH: 3 }          // Bottom right
        ],
        md: [
            { i: 'watchlist', x: 0, y: 0, w: 2, h: 12, minW: 2, minH: 6 },
            { i: 'chart', x: 2, y: 0, w: 5, h: 7, minW: 4, minH: 5 },
            { i: 'analysis', x: 7, y: 0, w: 3, h: 6, minW: 2, minH: 4 },
            { i: 'intelligence', x: 7, y: 6, w: 3, h: 6, minW: 2, minH: 4 },
            { i: 'news', x: 2, y: 7, w: 2, h: 5, minW: 2, minH: 3 },
            { i: 'crypto', x: 4, y: 7, w: 3, h: 5, minW: 2, minH: 3 }
        ],
        sm: [
            { i: 'watchlist', x: 0, y: 0, w: 6, h: 5, minW: 3, minH: 4 },
            { i: 'chart', x: 0, y: 5, w: 6, h: 7, minW: 4, minH: 5 },
            { i: 'analysis', x: 0, y: 12, w: 3, h: 5, minW: 2, minH: 4 },
            { i: 'intelligence', x: 3, y: 12, w: 3, h: 5, minW: 2, minH: 4 },
            { i: 'news', x: 0, y: 17, w: 3, h: 4, minW: 2, minH: 3 },
            { i: 'crypto', x: 3, y: 17, w: 3, h: 4, minW: 2, minH: 3 }
        ]
    };

    useEffect(() => {
        if (!containerRef.current) return;

        const resizeObserver = new ResizeObserver((entries) => {
            for (const entry of entries) {
                setWidth(entry.contentRect.width);
            }
        });

        resizeObserver.observe(containerRef.current);

        return () => {
            resizeObserver.disconnect();
        };
    }, []);

    return (
        <div ref={containerRef} className="w-full h-full overflow-y-auto overflow-x-hidden">
            <Responsive
                className="layout"
                layouts={layouts}
                breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
                cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
                rowHeight={50}
                onLayoutChange={onLayoutChange}
                margin={[8, 8] as [number, number]}
                width={width}
                {...{ preventCollision: true, compactType: "vertical" } as any}
            >
                {/* 1. WATCHLIST & HOLDINGS */}
                <div key="watchlist">
                    <WidgetWrapper id="watchlist" title="Market Watch">
                        <div className="h-full flex flex-col p-2 space-y-2">
                            <div className="flex-1 overflow-hidden">
                                <Watchlist />
                            </div>
                            <div className="h-1/3 border-t border-slate-800 pt-2">
                                <h4 className="text-[9px] font-bold text-slate-500 uppercase mb-1">My Holdings</h4>
                                <PortfolioTracker />
                            </div>
                        </div>
                    </WidgetWrapper>
                </div>

                {/* 2. MAIN CHART */}
                <div key="chart" className="h-full">
                    <WidgetWrapper id="chart" title="Technical Chart" className="h-full">
                        <div className="h-full w-full overflow-hidden">
                            <ErrorBoundary componentName="MainChart">
                                <MainChart />
                            </ErrorBoundary>
                        </div>
                    </WidgetWrapper>
                </div>

                {/* 3. NEWS FEED */}
                <div key="news">
                    <WidgetWrapper id="news" title="Market Pulse">
                        <NewsFeed />
                    </WidgetWrapper>
                </div>

                {/* 4. CRYPTO PANEL */}
                <div key="crypto">
                    <WidgetWrapper id="crypto" title="Crypto Hub">
                        <CryptoPanel />
                    </WidgetWrapper>
                </div>

                {/* 5. ANALYSIS / PREDICTIONS */}
                <div key="analysis">
                    <WidgetWrapper id="analysis" title={activeTab === 'analysis' ? "Fundamental Analysis" : "AI Predictions"}>
                        <div className="h-full p-2 overflow-auto custom-scrollbar">
                            {activeTab === 'analysis' ? <AnalysisPanel /> : <MarketPredictionsTable />}
                        </div>
                    </WidgetWrapper>
                </div>

                {/* 6. INTELLIGENCE (Master Analysis + Sentiment) */}
                <div key="intelligence">
                    <WidgetWrapper id="intelligence" title="Terminal Intelligence">
                        <div className="h-full flex flex-col">
                            <div className="flex-1 overflow-auto custom-scrollbar">
                                <Suspense fallback={<div className="h-full flex items-center justify-center"><Loader2 className="animate-spin text-primary" /></div>}>
                                    <MasterAnalysisPanel stock={stock} />
                                </Suspense>
                            </div>
                            <div className="h-40 border-t border-slate-800">
                                <Suspense fallback={<div className="h-full animate-pulse bg-slate-800/20" />}>
                                    <SentimentGauge />
                                </Suspense>
                            </div>
                        </div>
                    </WidgetWrapper>
                </div>
            </Responsive>
        </div>
    );
}
