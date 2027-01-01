import { memo, useEffect, useRef, useState, useCallback } from 'react';
import type { IChartApi } from 'lightweight-charts';
import { CandlestickSeries, LineSeries } from 'lightweight-charts';
import { useMarketData } from '../context/MarketDataContext';
import { useTheme } from '../context/ThemeContext';
import { getStockHistory } from '../services/apiService';
import { Maximize2, Minimize2, TrendingUp, Loader2, RefreshCw, Plus, X } from 'lucide-react';
import { clsx } from 'clsx';
import { ChartToolbar } from './ChartToolbar';
import { ChartDrawingOverlay } from './ChartDrawingOverlay';
import type { Drawing, DrawingType } from '../types/chart';

// Types for chart data
interface OHLCData {
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume?: number;
}

// Simple moving average calculation - inline to avoid problematic imports
function calculateSMA(data: { close: number }[], period: number): number[] {
    const sma: number[] = [];
    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            sma.push(NaN);
            continue;
        }
        let sum = 0;
        for (let j = i - period + 1; j <= i; j++) {
            sum += data[j].close;
        }
        sma.push(sum / period);
    }
    return sma;
}

export const MainChart = memo(({ symbol: symbolOverride }: { symbol?: string; compact?: boolean }) => {
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const candlestickSeriesRef = useRef<any>(null);
    const sma20SeriesRef = useRef<any>(null);
    const sma50SeriesRef = useRef<any>(null);
    const comparisonSeriesRefs = useRef<Map<string, any>>(new Map());
    const isDisposedRef = useRef(false); // Track chart disposal state

    const { getSelectedStock, selectedSymbol, comparisonStocks, removeComparisonStock, addComparisonStock } = useMarketData();
    const activeSymbol = symbolOverride || selectedSymbol;

    // Expose for the quick prompt UI
    useEffect(() => {
        (window as any).addComparison = (symbol: string) => addComparisonStock(symbol);
    }, [addComparisonStock]);
    const { themeId } = useTheme();
    const isDark = themeId === 'classic-dark' || themeId === 'bloomberg'; // Simple heuristic for now

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [chartData, setChartData] = useState<OHLCData[]>([]);
    const [comparisonData, setComparisonData] = useState<Map<string, { time: string; value: number }[]>>(new Map());
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [timeframe, setTimeframe] = useState('1y');
    const [showIndicators, setShowIndicators] = useState(true);
    const [drawings, setDrawings] = useState<Drawing[]>([]);
    const [activeTool, setActiveTool] = useState<DrawingType | 'pointer'>('pointer');

    const handleDrawingComplete = (drawing: Drawing) => {
        setDrawings(prev => [...prev, drawing]);
        setActiveTool('pointer'); // Reset to pointer after drawing
    };

    const handleClearDrawings = () => {
        setDrawings([]);
    };

    const stock = getSelectedStock();

    // Timeframe options
    const timeframes = [
        { label: '1D', value: '1d' },
        { label: '1W', value: '5d' },
        { label: '1M', value: '1mo' },
        { label: '3M', value: '3mo' },
        { label: '6M', value: '6mo' },
        { label: '1Y', value: '1y' },
        { label: '2Y', value: '2y' },
        { label: '5Y', value: '5y' },
    ];

    // Fetch chart data
    const fetchChartData = useCallback(async () => {
        if (!activeSymbol) return;

        setLoading(true);
        setError(null);

        try {
            const rangeMap: Record<string, string> = {
                '1d': '1d', '5d': '5d', '1mo': '1mo', '3mo': '3mo',
                '6mo': '6mo', '1y': '1y', '2y': '2y', '5y': '5y',
            };
            const range = rangeMap[timeframe] || '1y';

            // Fetch main stock
            const response: any = await getStockHistory(activeSymbol, range);
            let formattedMain: OHLCData[] = [];

            // Handle both array format (backend returns array) and object with quotes format
            const quotes = Array.isArray(response) ? response : (response?.quotes || []);

            if (quotes.length > 0) {
                formattedMain = quotes
                    .filter((quote: any) => quote.open && quote.high && quote.low && quote.close)
                    .map((quote: any) => ({
                        time: typeof quote.time === 'string'
                            ? quote.time
                            : (typeof quote.date === 'string'
                                ? quote.date.split('T')[0]
                                : new Date(quote.date || quote.time).toISOString().split('T')[0]),
                        open: quote.open,
                        high: quote.high,
                        low: quote.low,
                        close: quote.close,
                        volume: quote.volume
                    }));
            }

            if (formattedMain.length === 0) {
                formattedMain = generateMockData(activeSymbol);
            }

            // Fetch comparison stocks
            const newCompData = new Map<string, { time: string; value: number }[]>();
            for (const symbol of comparisonStocks) {
                try {
                    const compResp: any = await getStockHistory(symbol, range);
                    // Handle both array and object-with-quotes formats
                    const compQuotes = Array.isArray(compResp) ? compResp : (compResp?.quotes || []);
                    if (compQuotes.length > 0) {
                        const data = compQuotes.map((q: any) => ({
                            time: typeof q.time === 'string'
                                ? q.time
                                : (typeof q.date === 'string'
                                    ? q.date.split('T')[0]
                                    : new Date(q.date || q.time).toISOString().split('T')[0]),
                            value: q.close
                        }));
                        newCompData.set(symbol, data);
                    }
                } catch (e) {
                    console.error(`Failed to fetch comparison for ${symbol}`);
                }
            }

            setChartData(formattedMain);
            setComparisonData(newCompData);
        } catch (err) {
            console.error('Failed to fetch chart data:', err);
            setChartData(generateMockData(selectedSymbol));
        } finally {
            setLoading(false);
        }
    }, [activeSymbol, timeframe, comparisonStocks]);

    // Generate mock OHLC data
    const generateMockData = (symbol: string): OHLCData[] => {
        const data: OHLCData[] = [];
        const basePrice = symbol === 'RELIANCE' ? 2500 : 1000;
        let currentPrice = basePrice;

        const days = timeframe === '1d' ? 1 :
            timeframe === '5d' ? 5 :
                timeframe === '1mo' ? 30 :
                    timeframe === '3mo' ? 90 :
                        timeframe === '6mo' ? 180 :
                            timeframe === '1y' ? 252 :
                                timeframe === '2y' ? 504 : 1260;

        const today = new Date();
        for (let i = days; i >= 0; i--) {
            const date = new Date(today);
            date.setDate(date.getDate() - i);

            // Skip weekends
            if (date.getDay() === 0 || date.getDay() === 6) continue;

            const volatility = 0.02;
            const change = (Math.random() - 0.5) * volatility;
            currentPrice = currentPrice * (1 + change);

            const high = currentPrice * (1 + Math.random() * 0.01);
            const low = currentPrice * (1 - Math.random() * 0.01);
            const open = low + Math.random() * (high - low);
            const close = low + Math.random() * (high - low);

            data.push({
                time: date.toISOString().split('T')[0],
                open: parseFloat(open.toFixed(2)),
                high: parseFloat(high.toFixed(2)),
                low: parseFloat(low.toFixed(2)),
                close: parseFloat(close.toFixed(2)),
                volume: Math.floor(Math.random() * 10000000)
            });
        }

        return data;
    };

    // Initialize chart
    useEffect(() => {
        if (!chartContainerRef.current) return;

        // Reset disposal state on mount
        isDisposedRef.current = false;

        let resizeObserver: ResizeObserver | null = null;
        let chartInstance: IChartApi | null = null;

        const loadChart = async () => {
            // Exit early if component was unmounted during async import
            if (isDisposedRef.current) return;

            try {
                const { createChart, ColorType } = await import('lightweight-charts');

                // Exit if disposed during the dynamic import
                if (isDisposedRef.current || !chartContainerRef.current) return;

                // Clean up any existing chart before creating a new one
                if (chartRef.current) {
                    try {
                        chartRef.current.remove();
                    } catch (e) {
                        console.debug('Previous chart already disposed');
                    }
                    chartRef.current = null;
                }

                // Double-check we weren't disposed during cleanup
                if (isDisposedRef.current || !chartContainerRef.current) return;



                const hasComparisons = comparisonStocks.length > 0;

                const chart = createChart(chartContainerRef.current, {
                    layout: {
                        background: { type: ColorType.Solid, color: 'transparent' },
                        textColor: isDark ? '#94a3b8' : '#475569',
                    },
                    grid: {
                        vertLines: { color: isDark ? '#1e293b' : '#e2e8f0' },
                        horzLines: { color: isDark ? '#1e293b' : '#e2e8f0' },
                    },
                    rightPriceScale: {
                        borderColor: isDark ? '#334155' : '#cbd5e1',
                        autoScale: true,
                        // Normalise Y-axis to percentage if comparing
                        mode: hasComparisons ? 2 : 0, // 2 = Percentage, 0 = Normal
                    },
                    timeScale: {
                        borderColor: isDark ? '#334155' : '#cbd5e1',
                        timeVisible: true,
                    },
                    width: chartContainerRef.current.clientWidth,
                    height: chartContainerRef.current.clientHeight,
                });

                chartRef.current = chart;
                chartInstance = chart;

                // Main Series
                if (hasComparisons) {
                    // Use a line series for main stock in comparison mode
                    candlestickSeriesRef.current = chart.addSeries(LineSeries, {
                        color: isDark ? '#fff' : '#000',
                        lineWidth: 2,
                        title: activeSymbol
                    });
                } else {
                    candlestickSeriesRef.current = chart.addSeries(CandlestickSeries, {
                        upColor: '#22c55e', downColor: '#ef4444',
                        borderUpColor: '#22c55e', borderDownColor: '#ef4444',
                        wickUpColor: '#22c55e', wickDownColor: '#ef4444',
                    });
                }

                // Comparison Series
                comparisonSeriesRefs.current.clear();
                const colors = ['#f59e0b', '#ec4899', '#8b5cf6'];
                comparisonStocks.forEach((symbol: string, i: number) => {
                    const series = chart.addSeries(LineSeries, {
                        color: colors[i] || '#64748b',
                        lineWidth: 2,
                        title: symbol
                    });
                    comparisonSeriesRefs.current.set(symbol, series);
                });

                // SMA Indicators (only in normal mode)
                if (!hasComparisons) {
                    sma20SeriesRef.current = chart.addSeries(LineSeries, {
                        color: '#3b82f6', lineWidth: 1, title: 'SMA 20',
                        priceLineVisible: false, lastValueVisible: false,
                    });
                    sma50SeriesRef.current = chart.addSeries(LineSeries, {
                        color: '#f59e0b', lineWidth: 1, title: 'SMA 50',
                        priceLineVisible: false, lastValueVisible: false,
                    });
                }

                // Handle resize
                resizeObserver = new ResizeObserver(entries => {
                    // Guard against disposed chart and unmounted component
                    if (isDisposedRef.current || entries.length === 0 || !chartContainerRef.current || !chartInstance) return;
                    try {
                        const { width, height } = entries[0].contentRect;
                        chartInstance.applyOptions({ width, height });
                    } catch (e) {
                        // Chart may have been disposed between check and operation
                        console.debug('Chart resize skipped - chart disposed');
                    }
                });

                resizeObserver.observe(chartContainerRef.current);

            } catch (error) {
                console.error("Failed to load lightweight-charts:", error);
            }
        };

        loadChart();

        return () => {
            // Mark as disposed BEFORE cleanup to prevent race conditions
            isDisposedRef.current = true;
            if (resizeObserver) resizeObserver.disconnect();
            if (chartInstance) {
                try {
                    chartInstance.remove();
                } catch (e) {
                    console.debug('Chart cleanup - already disposed');
                }
                chartRef.current = null;
            }
        };
    }, [themeId]);

    // Update chart data when data changes
    useEffect(() => {
        if (isDisposedRef.current || !chartRef.current || !candlestickSeriesRef.current || chartData.length === 0) return;

        const hasComparisons = comparisonStocks.length > 0;

        if (hasComparisons) {
            // Percent Change Normalization logic
            const basePrice = chartData[0].close;
            const normalizedMain = chartData.map(d => ({
                time: d.time,
                value: ((d.close - basePrice) / basePrice) * 100
            }));
            candlestickSeriesRef.current.setData(normalizedMain);

            // Comparison Series
            comparisonData.forEach((data, symbol) => {
                const series = comparisonSeriesRefs.current.get(symbol);
                if (series && data.length > 0) {
                    const compBase = data[0].value;
                    const normalizedComp = data.map(d => ({
                        time: d.time,
                        value: ((d.value - compBase) / compBase) * 100
                    }));
                    series.setData(normalizedComp);
                }
            });
        } else {
            // Normal Price Mode
            candlestickSeriesRef.current.setData(chartData);

            // Indicators
            if (showIndicators && chartData.length >= 20) {
                const sma20Values = calculateSMA(chartData, 20);
                const sma20Data = chartData.map((d, i) => ({ time: d.time, value: sma20Values[i] })).filter(d => !isNaN(d.value));
                sma20SeriesRef.current?.setData(sma20Data);

                if (chartData.length >= 50) {
                    const sma50Values = calculateSMA(chartData, 50);
                    const sma50Data = chartData.map((d, i) => ({ time: d.time, value: sma50Values[i] })).filter(d => !isNaN(d.value));
                    sma50SeriesRef.current?.setData(sma50Data);
                } else {
                    sma50SeriesRef.current?.setData([]);
                }
            } else {
                sma20SeriesRef.current?.setData([]);
                sma50SeriesRef.current?.setData([]);
            }
        }

        try {
            if (!isDisposedRef.current && chartRef.current) {
                chartRef.current.timeScale().fitContent();
            }
        } catch (e) {
            console.debug('Chart fitContent skipped - chart disposed');
        }
    }, [chartData, showIndicators, comparisonData, comparisonStocks]);

    // Fetch data when symbol or timeframe changes
    useEffect(() => {
        fetchChartData();
    }, [fetchChartData]);

    // Calculate price change
    const priceChange = chartData.length >= 2
        ? chartData[chartData.length - 1].close - chartData[0].close
        : 0;
    const priceChangePercent = chartData.length >= 2
        ? (priceChange / chartData[0].close) * 100
        : 0;
    const isPositive = priceChange >= 0;

    return (
        <div className={clsx(
            'h-full flex flex-col bg-surface overflow-hidden',
            isFullscreen && 'fixed inset-0 z-50'
        )}>
            {/* Chart Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-700/50">
                <div className="flex items-center gap-3">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-text">
                                {activeSymbol || stock?.symbol || 'RELIANCE'}
                            </span>
                            <span className="text-xs text-muted">
                                {stock?.name || 'Stock'}
                            </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono text-base font-bold text-text">
                                ₹{chartData.length > 0
                                    ? chartData[chartData.length - 1].close.toLocaleString('en-IN', { maximumFractionDigits: 2 })
                                    : stock?.price?.toLocaleString('en-IN') || '2,500.00'
                                }
                            </span>
                            <span className={clsx(
                                'font-mono font-semibold',
                                isPositive ? 'text-success' : 'text-danger'
                            )}>
                                {isPositive ? '+' : ''}{priceChange.toFixed(2)} ({priceChangePercent.toFixed(2)}%)
                            </span>
                        </div>
                    </div>
                </div>

                {/* Timeframe selector */}
                <div className="flex items-center gap-1">
                    {timeframes.map(tf => (
                        <button
                            key={tf.value}
                            onClick={() => setTimeframe(tf.value)}
                            className={clsx(
                                'px-2 py-1 text-[10px] font-medium rounded transition-colors',
                                timeframe === tf.value
                                    ? 'bg-primary text-white'
                                    : 'text-muted hover:text-text hover:bg-slate-800'
                            )}
                        >
                            {tf.label}
                        </button>
                    ))}
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => {
                            const sym = prompt('Enter symbol to compare:');
                            if (sym) {
                                // We'll replace this with a better UI later, 
                                // but for now it hooks into addComparisonStock
                                (window as any).addComparison(sym);
                            }
                        }}
                        className="px-2 py-1 text-xs bg-slate-800 text-slate-300 hover:text-white rounded border border-slate-700 transition-colors flex items-center gap-1 mr-2"
                    >
                        <Plus className="w-3 h-3" />
                        Compare
                    </button>
                    <button
                        onClick={() => setShowIndicators(!showIndicators)}
                        className={clsx(
                            'p-1.5 rounded transition-colors',
                            showIndicators ? 'text-primary bg-primary/20' : 'text-muted hover:text-text hover:bg-slate-800'
                        )}
                        title="Toggle Indicators"
                    >
                        <TrendingUp className="w-4 h-4" />
                    </button>
                    <button
                        onClick={fetchChartData}
                        className="p-1.5 text-muted hover:text-text hover:bg-slate-800 rounded transition-colors"
                        title="Refresh"
                    >
                        <RefreshCw className={clsx('w-4 h-4', loading && 'animate-spin')} />
                    </button>
                    <button
                        onClick={() => setIsFullscreen(!isFullscreen)}
                        className="p-1.5 text-muted hover:text-text hover:bg-slate-800 rounded transition-colors"
                        title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                    >
                        {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                    </button>
                </div>
            </div>

            {/* Comparison Legend */}
            {comparisonStocks.length > 0 && (
                <div className="bg-slate-900/50 border-b border-slate-800 px-3 py-1.5 flex items-center gap-3 overflow-x-auto no-scrollbar">
                    <div className="flex items-center gap-1 text-[10px] font-bold text-white uppercase tracking-wider shrink-0 mr-2">
                        <TrendingUp className="w-3 h-3 text-primary" />
                        Comparing Performance (%)
                    </div>
                    {comparisonStocks.map((symbol: string, i: number) => {
                        const colors = ['#f59e0b', '#ec4899', '#8b5cf6'];
                        return (
                            <div key={symbol} className="flex items-center gap-1.5 px-2 py-0.5 bg-slate-800 rounded border border-slate-700 shrink-0 group">
                                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors[i] || '#64748b' }} />
                                <span className="text-[10px] font-bold text-slate-300">{symbol}</span>
                                <button
                                    onClick={() => removeComparisonStock(symbol)}
                                    className="p-0.5 hover:text-danger text-slate-500 transition-colors"
                                >
                                    <X className="w-2.5 h-2.5" />
                                </button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Chart Container */}
            <div className="flex-1 relative group">
                {/* Professional HUD Overlay */}
                <div className="absolute top-4 left-4 z-10 pointer-events-none flex gap-6">
                    <div className="bg-slate-950/40 backdrop-blur-md border border-white/5 rounded-lg p-3 ring-1 ring-white/10">
                        <div className="flex flex-col">
                            <span className="text-[10px] text-muted font-bold uppercase tracking-widest mb-1">Session High</span>
                            <span className="text-sm font-mono font-bold text-white">₹{chartData.length > 0 ? Math.max(...chartData.map(d => d.high)).toLocaleString('en-IN') : '0.00'}</span>
                        </div>
                    </div>
                    <div className="bg-slate-950/40 backdrop-blur-md border border-white/5 rounded-lg p-3 ring-1 ring-white/10">
                        <div className="flex flex-col">
                            <span className="text-[10px] text-muted font-bold uppercase tracking-widest mb-1">Session Low</span>
                            <span className="text-sm font-mono font-bold text-white">₹{chartData.length > 0 ? Math.min(...chartData.map(d => d.low)).toLocaleString('en-IN') : '0.00'}</span>
                        </div>
                    </div>
                    <div className="bg-slate-950/40 backdrop-blur-md border border-white/5 rounded-lg p-3 ring-1 ring-white/10">
                        <div className="flex flex-col">
                            <span className="text-[10px] text-muted font-bold uppercase tracking-widest mb-1">Volatility</span>
                            <span className="text-sm font-mono font-bold text-blue-400">
                                {chartData.length > 2 ? ((Math.max(...chartData.map(d => d.high)) - Math.min(...chartData.map(d => d.low))) / chartData[0].close * 100).toFixed(2) : '0.00'}%
                            </span>
                        </div>
                    </div>
                </div>

                {loading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/50 z-20">
                        <div className="flex flex-col items-center gap-2">
                            <Loader2 className="w-8 h-8 text-primary animate-spin" />
                            <span className="text-[10px] font-bold text-muted uppercase">Syncing Ticker...</span>
                        </div>
                    </div>
                )}

                {error && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/50 z-10">
                        <div className="text-center">
                            <p className="text-danger text-sm mb-2">{error}</p>
                            <button
                                onClick={fetchChartData}
                                className="text-xs text-primary hover:underline"
                            >
                                Try Again
                            </button>
                        </div>
                    </div>
                )}

                <ChartToolbar
                    activeTool={activeTool}
                    onToolSelect={setActiveTool}
                    onClearAll={handleClearDrawings}
                />

                <div className="w-full h-full relative">
                    <div
                        ref={chartContainerRef}
                        className="w-full h-full"
                    />
                    <ChartDrawingOverlay
                        chart={chartRef.current}
                        series={candlestickSeriesRef.current}
                        drawings={drawings}
                        activeTool={activeTool}
                        onDrawingComplete={handleDrawingComplete}
                    />
                </div>
            </div>

            {/* Indicator Legend */}
            {showIndicators && (
                <div className="flex items-center gap-4 px-3 py-1.5 border-t border-slate-700/50 text-[10px]">
                    <div className="flex items-center gap-1">
                        <div className="w-3 h-0.5 bg-blue-500 rounded" />
                        <span className="text-muted">SMA 20</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <div className="w-3 h-0.5 bg-amber-500 rounded" />
                        <span className="text-muted">SMA 50</span>
                    </div>
                </div>
            )}
        </div>
    );
});
