import { useState, useEffect, useRef } from 'react';
import { TrendingUp, AlertTriangle, CheckCircle2, Loader2, BarChart3 } from 'lucide-react';
import type { IChartApi, ISeriesApi } from 'lightweight-charts';
import { getBacktestData } from '../services/apiService';
import { clsx } from 'clsx';

interface BacktestPanelProps {
    symbol: string;
    strategy?: string;
}

export default function BacktestPanel({ symbol, strategy = 'buffett' }: BacktestPanelProps) {
    const [loading, setLoading] = useState(false);
    const [backtestData, setBacktestData] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const lineSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);

    const fetchBacktest = async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await getBacktestData(symbol, strategy, '2y');
            setBacktestData(data);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (symbol) fetchBacktest();
    }, [symbol, strategy]);

    useEffect(() => {
        if (!backtestData || !chartContainerRef.current) return;

        let chart: IChartApi | null = null;
        let resizeObserver: ResizeObserver | null = null;

        const initChart = async () => {
            try {
                const { createChart, ColorType, LineSeries } = await import('lightweight-charts');

                if (!chartContainerRef.current) return;

                // Cleanup previous chart
                if (chartRef.current) {
                    chartRef.current.remove();
                    chartRef.current = null;
                }

                chart = createChart(chartContainerRef.current, {
                    layout: {
                        background: { type: ColorType.Solid, color: 'transparent' },
                        textColor: '#94a3b8',
                    },
                    grid: {
                        vertLines: { color: 'rgba(30, 41, 59, 0.5)' },
                        horzLines: { color: 'rgba(30, 41, 59, 0.5)' },
                    },
                    width: chartContainerRef.current.clientWidth || 400,
                    height: 250,
                    timeScale: {
                        borderColor: 'rgba(30, 41, 59, 1)',
                    },
                    rightPriceScale: {
                        borderColor: 'rgba(30, 41, 59, 1)',
                    }
                });

                const lineSeries = chart.addSeries(LineSeries, {
                    color: '#3b82f6',
                    lineWidth: 2,
                    title: 'Strategy Equity',
                });

                const data = backtestData.equityCurve.map((p: any) => ({
                    time: p.date.split('T')[0],
                    value: p.value
                }));

                lineSeries.setData(data);
                chart.timeScale().fitContent();

                chartRef.current = chart;
                lineSeriesRef.current = lineSeries;

                resizeObserver = new ResizeObserver(entries => {
                    if (chart && entries.length > 0) {
                        const { width } = entries[0].contentRect;
                        chart.applyOptions({ width });
                    }
                });
                resizeObserver.observe(chartContainerRef.current);
            } catch (e) {
                console.error("Failed to load chart", e);
            }
        };

        initChart();

        return () => {
            if (resizeObserver) resizeObserver.disconnect();
            if (chart) {
                chart.remove();
                chartRef.current = null;
            }
        };
    }, [backtestData]);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center p-12 bg-slate-900/50 rounded-xl border border-slate-800">
                <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-4" />
                <p className="text-slate-400">Simulating ${strategy.toUpperCase()} strategy for ${symbol}...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-12 bg-slate-900/50 rounded-xl border border-red-900/30 text-center">
                <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-4" />
                <p className="text-red-400">${error}</p>
                <button
                    onClick={fetchBacktest}
                    className="mt-4 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors"
                >
                    Retry Simulation
                </button>
            </div>
        );
    }

    if (!backtestData) return null;

    const metrics = backtestData.metrics;
    const isProfitable = parseFloat(metrics.totalReturn) > 0;

    return (
        <div className="bg-slate-900/40 rounded-xl border border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-500/10 rounded-lg">
                        <TrendingUp className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                        <h3 className="text-sm font-semibold text-white">Backtest Results</h3>
                        <p className="text-xs text-slate-400">{strategy.toUpperCase()} Strategy • 2 Year Historical</p>
                    </div>
                </div>
                <div className={clsx(
                    "px-3 py-1 rounded-full text-xs font-bold",
                    isProfitable ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
                )}>
                    {isProfitable ? '+' : ''}{metrics.totalReturn}% Total Return
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 border-b border-slate-800">
                <MetricBox label="CAGR" value={`${metrics.cagr}%`} color="text-blue-400" />
                <MetricBox label="Max Drawdown" value={`${metrics.maxDrawdown}%`} color="text-red-400" />
                <MetricBox label="Win Rate" value={`${metrics.winRate}%`} color="text-emerald-400" />
                <MetricBox label="Alpha vs NIFTY" value={`${metrics.alpha}%`} color="text-purple-400" />
            </div>

            <div className="p-4">
                <div ref={chartContainerRef} className="w-full" />
            </div>

            <div className="p-4 bg-slate-900/60 border-t border-slate-800 flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5 text-slate-400">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>{metrics.trades} Trades executed</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-400">
                    <BarChart3 className="w-4 h-4 text-blue-500" />
                    <span>Equity Peak: ₹{Math.max(...backtestData.equityCurve.map((p: any) => p.value)).toLocaleString()}</span>
                </div>
            </div>
        </div>
    );
}

function MetricBox({ label, value, color }: { label: string, value: string, color: string }) {
    return (
        <div className="p-3 bg-slate-800/30 rounded-lg border border-slate-800/50">
            <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">{label}</p>
            <p className={clsx("text-lg font-bold font-mono", color)}>{value}</p>
        </div>
    );
}
