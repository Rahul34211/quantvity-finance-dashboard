import { useState, useCallback, useEffect, useRef } from 'react';
import { Activity, Play, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import { getBacktestData } from '../services/apiService';
import { LineSeries, createChart, ColorType } from 'lightweight-charts';

// Use server response types
interface BacktestMetrics {
    totalReturn: string;
    cagr: string;
    maxDrawdown: string;
    winRate: string;
    trades: number;
    alpha: string;
}

interface BacktestResponse {
    symbol: string;
    strategy: string;
    period: string;
    metrics: BacktestMetrics;
    equityCurve: { date: string; value: number; price: number }[];
    benchmarkReturn: string;
}

const STRATEGIES = [
    { id: 'quant', name: 'Quantitative Momentum', description: 'Multi-factor momentum and trend following' },
    { id: 'master', name: 'Master AI Consensus', description: 'Combined signals from all 5 legendary strategies' },
    // Server currently supports simple proxies for these in backtestService.js
    // Ideally we expand backtestService to support them fully
];

const PERIODS = [
    { id: '1y', name: '1 Year' },
    { id: '2y', name: '2 Years' },
    { id: '5y', name: '5 Years' },
];

export function BacktestingModule() {
    const [symbol, setSymbol] = useState('RELIANCE');
    const [strategy, setStrategy] = useState('quant');
    const [period, setPeriod] = useState('2y');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<BacktestResponse | null>(null);
    const [error, setError] = useState<string | null>(null);

    const chartContainerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<any>(null);

    const runBacktest = useCallback(async () => {
        setLoading(true);
        setResult(null);
        setError(null);

        try {
            const data = await getBacktestData(symbol, strategy, period);
            setResult(data as BacktestResponse);
        } catch (error: any) {
            console.error('Backtest error:', error);
            setError(error.message || 'Failed to run backtest');
        }
        setLoading(false);
    }, [symbol, strategy, period]);

    // Chart Effect
    useEffect(() => {
        if (!result || !chartContainerRef.current) return;

        if (chartRef.current) {
            chartRef.current.remove();
        }

        const chart = createChart(chartContainerRef.current, {
            layout: {
                background: { type: ColorType.Solid, color: 'transparent' },
                textColor: '#94a3b8',
            },
            grid: {
                vertLines: { color: 'rgba(30, 41, 59, 0.5)' },
                horzLines: { color: 'rgba(30, 41, 59, 0.5)' },
            },
            width: chartContainerRef.current.clientWidth,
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

        const data = result.equityCurve.map(p => ({
            time: p.date.split('T')[0],
            value: p.value
        }));

        lineSeries.setData(data);
        chart.timeScale().fitContent();

        chartRef.current = chart;

        const handleResize = () => {
            if (chartRef.current && chartContainerRef.current) {
                chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth });
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [result]);

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <Activity className="w-4 h-4" />
                    Backtesting Module
                </h2>
            </div>

            {/* Configuration */}
            <div className="p-3 border-b border-slate-700/50 bg-slate-800/30 space-y-3">
                <div className="grid grid-cols-3 gap-2">
                    <div>
                        <label className="text-[10px] text-muted block mb-1">Symbol</label>
                        <input
                            type="text"
                            value={symbol}
                            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                            className="w-full px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs"
                            placeholder="RELIANCE"
                        />
                    </div>
                    <div>
                        <label className="text-[10px] text-muted block mb-1">Strategy</label>
                        <select
                            value={strategy}
                            onChange={(e) => setStrategy(e.target.value)}
                            className="w-full px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs"
                        >
                            {STRATEGIES.map(s => (
                                <option key={s.id} value={s.id}>{s.name}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] text-muted block mb-1">Period</label>
                        <select
                            value={period}
                            onChange={(e) => setPeriod(e.target.value)}
                            className="w-full px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs"
                        >
                            {PERIODS.map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <button
                    onClick={runBacktest}
                    disabled={loading}
                    className="w-full py-2 bg-primary text-white rounded text-xs font-medium hover:bg-primary/90 flex items-center justify-center gap-2"
                >
                    {loading ? (
                        <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Running Backtest...
                        </>
                    ) : (
                        <>
                            <Play className="w-4 h-4" />
                            Run Backtest
                        </>
                    )}
                </button>
            </div>

            {/* Error Message */}
            {error && (
                <div className="p-4 text-center text-red-400 text-xs">
                    {error}
                </div>
            )}

            {/* Results */}
            <div className="flex-1 overflow-auto">
                {result ? (
                    <div className="p-3 space-y-4">
                        {/* Summary Stats */}
                        <div className="grid grid-cols-4 gap-2">
                            <MetricBox
                                label="Total Return"
                                value={`${parseFloat(result.metrics.totalReturn) >= 0 ? '+' : ''}${result.metrics.totalReturn}%`}
                                color={parseFloat(result.metrics.totalReturn) >= 0 ? 'text-emerald-400' : 'text-red-400'}
                            />
                            <MetricBox
                                label="Win Rate"
                                value={`${result.metrics.winRate}%`}
                                color="text-blue-400"
                            />
                            <MetricBox
                                label="Max Drawdown"
                                value={`-${result.metrics.maxDrawdown}%`}
                                color="text-red-400"
                            />
                            <MetricBox
                                label="Alpha"
                                value={`${result.metrics.alpha}%`}
                                color="text-purple-400"
                            />
                        </div>

                        {/* Chart */}
                        <div className="h-64 w-full bg-slate-900/50 rounded border border-slate-800 p-2">
                            <div ref={chartContainerRef} className="w-full h-full" />
                        </div>

                        {/* Trades Count */}
                        <div className="flex items-center justify-between p-2 bg-slate-800/30 rounded">
                            <span className="text-xs text-muted">Total Trades Executed</span>
                            <span className="text-sm font-medium">{result.metrics.trades}</span>
                        </div>

                        <div className="text-[10px] text-muted text-center pt-2">
                            * Backtest simulates trading based on simplified logic for strategy verification.
                        </div>
                    </div>
                ) : (
                    !loading && (
                        <div className="flex flex-col items-center justify-center h-full text-muted p-4">
                            <Activity className="w-12 h-12 mb-3 opacity-30" />
                            <p className="text-sm">Configure and run a backtest</p>
                        </div>
                    )
                )}
            </div>
        </div>
    );
}

function MetricBox({ label, value, color }: { label: string, value: string, color: string }) {
    return (
        <div className="bg-slate-800/50 rounded-lg p-3 text-center">
            <div className="text-[10px] text-muted uppercase tracking-wider">{label}</div>
            <div className={clsx("text-sm font-bold font-mono mt-1", color)}>
                {value}
            </div>
        </div>
    );
}
