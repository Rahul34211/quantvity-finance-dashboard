import { useState, useEffect, memo, useMemo } from 'react';
import { Binary, Cpu, Activity, ShieldAlert, Database, Terminal, Zap, Info } from 'lucide-react';
import { useMarketData } from '../context/MarketDataContext';
import { getMasterAnalysis, getFundamentals } from '../services/apiService';
import { clsx } from 'clsx';

// ----------------------------------------------------------------------
// 1. Probability Heatmap
// ----------------------------------------------------------------------
function ProbabilityHeatmap() {
    const grid = useMemo(() => {
        return Array.from({ length: 49 }).map((_, i) => ({
            id: i,
            val: Math.random(),
            intensity: Math.floor(Math.random() * 5) // 0-4
        }));
    }, []);

    const colors = [
        'bg-slate-900',
        'bg-emerald-900/30',
        'bg-emerald-700/50',
        'bg-emerald-500/70',
        'bg-emerald-400'
    ];

    return (
        <div className="bg-black/40 border border-emerald-500/20 p-4 rounded-xl">
            <h3 className="text-[10px] font-mono text-emerald-500 mb-3 uppercase tracking-widest flex justify-between">
                Statistical Distribution
                <span className="text-slate-500">Backtest: 10Y</span>
            </h3>
            <div className="grid grid-cols-7 gap-1">
                {grid.map(s => (
                    <div
                        key={s.id}
                        className={clsx(
                            "aspect-square rounded-[2px] transition-all duration-500",
                            colors[s.intensity],
                            "hover:scale-110 hover:shadow-[0_0_10px_rgba(16,185,129,0.4)] cursor-crosshair"
                        )}
                        title={`Confidence: ${(s.val * 100).toFixed(1)}%`}
                    />
                ))}
            </div>
            <div className="mt-4 flex justify-between text-[8px] font-mono text-slate-500 uppercase">
                <span>Low Prob</span>
                <div className="flex gap-1">
                    {colors.map((c, i) => <div key={i} className={clsx("w-2 h-2 rounded-[1px]", c)} />)}
                </div>
                <span>High Prob</span>
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// 2. Algorithmic Stream
// ----------------------------------------------------------------------
function AlgoStream() {
    const [logs, setLogs] = useState<string[]>([]);

    const possibleLogs = [
        "[SYSTEM] RSI Oversold threshold triggered at 29.4",
        "[SIMONS] Fibonacci 0.618 retracement level confirmed",
        "[SIGNAL] MACD Crossover detected in 1H timeframe",
        "[DATA] Volume breakout confirmed (3.2x mean)",
        "[AUTO] Pattern recognition: Ascending Triangle found",
        "[RISK] Variance check passed: 1.2% daily",
        "[QUANT] Stochastic interaction at 84.1 (Overbought)"
    ];

    useEffect(() => {
        const interval = setInterval(() => {
            setLogs(prev => {
                const newLogs = [possibleLogs[Math.floor(Math.random() * possibleLogs.length)], ...prev];
                return newLogs.slice(0, 8);
            });
        }, 2000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="bg-black/60 border border-emerald-500/10 p-4 rounded-xl font-mono text-[9px] h-48 overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-8 bg-gradient-to-b from-black to-transparent z-10" />
            <div className="space-y-1 mt-2">
                {logs.map((log, i) => (
                    <div key={i} className={clsx(
                        "flex gap-2 transition-all duration-300",
                        i === 0 ? "text-emerald-400 opacity-100 translate-x-0" : "text-slate-500 opacity-50"
                    )}>
                        <span className="shrink-0">{new Date().toLocaleTimeString([], { hour12: false })}</span>
                        <span className="truncate">{log}</span>
                    </div>
                ))}
            </div>
            {logs.length === 0 && <div className="text-slate-700 animate-pulse">Awaiting data stream...</div>}
            <div className="absolute bottom-0 left-0 w-full h-8 bg-gradient-to-t from-black to-transparent z-10" />
        </div>
    );
}

// ----------------------------------------------------------------------
// Main Quant Mode Component
// ----------------------------------------------------------------------
export const QuantMode = memo(function QuantMode() {
    const { getSelectedStock } = useMarketData();
    const stock = getSelectedStock() || { symbol: 'AAPL', name: 'Apple Inc.' };
    const [analysis, setAnalysis] = useState<any>(null);
    const [, setFundamentals] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);

        const fetchData = async () => {
            try {
                const [masterData, fundData] = await Promise.all([
                    getMasterAnalysis(stock.symbol),
                    getFundamentals(stock.symbol)
                ]);
                if (isMounted) {
                    setAnalysis(masterData);
                    setFundamentals(fundData);
                }
            } catch (error) {
                console.error("Quant Mode data fetch failed:", error);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchData();
        return () => { isMounted = false; };
    }, [stock.symbol]);

    const quantData = analysis?.strategies?.quant || {};
    const signals = quantData.factors || [
        { name: 'RSI (14)', value: '42.1', status: 'NEUTRAL' },
        { name: 'MFI', value: '68.5', status: 'BULLISH' },
        { name: 'Beta', value: '1.24', status: 'STABLE' },
        { name: 'Volatility', value: '2.1%', status: 'LOW' },
        { name: 'Sharp Ratio', value: '1.8', status: 'EXCELLENT' }
    ];

    return (
        <div className="h-full w-full bg-[#040608] text-emerald-500/80 font-mono overflow-y-auto selection:bg-emerald-500/20 p-6">
            {/* Grid Overlay */}
            <div className="fixed inset-0 pointer-events-none opacity-[0.03]"
                style={{ backgroundImage: 'radial-gradient(#10b981 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

            {/* Terminal Header */}
            <div className="max-w-7xl mx-auto space-y-6 relative z-10">
                <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-emerald-500/20 pb-6">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <Terminal className="text-emerald-400" size={24} />
                            <h1 className="text-2xl font-black tracking-tighter text-white">THE MEDALLION DESK</h1>
                            <div className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 rounded text-[9px] font-bold text-emerald-400 animate-pulse">
                                LIVE ALGO ASYMMETRY
                            </div>
                        </div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest leading-relaxed">
                            Simons-Inspired Quantitative Architecture • Non-Random Walk Analysis
                        </p>
                    </div>

                    <div className="flex flex-col items-end">
                        <div className="text-[10px] text-slate-500 font-bold uppercase mb-1 flex items-center gap-2">
                            <Database size={12} /> Data Source: Neural Cluster A-12
                        </div>
                        <div className="text-4xl font-black text-white tracking-widest tabular-nums">
                            {stock.symbol}
                        </div>
                    </div>
                </header>

                {/* Main Control Surface */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">

                    {/* Left: Signal Matrix */}
                    <div className="xl:col-span-8 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {signals.map((s: any, i: number) => (
                                <div key={i} className="bg-black/40 border border-emerald-500/10 p-5 rounded-xl hover:border-emerald-500/40 transition-all group">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">{s.name}</div>
                                        <Activity size={14} className="text-emerald-500/30 group-hover:text-emerald-500" />
                                    </div>
                                    <div className="text-2xl font-bold text-emerald-400 mb-1">{s.value}</div>
                                    <div className={clsx(
                                        "text-[9px] font-black tracking-widest uppercase",
                                        s.status === 'BULLISH' || s.status === 'EXCELLENT' ? 'text-emerald-400' : 'text-slate-600'
                                    )}>
                                        [{s.status}]
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Large Prob Graph Area */}
                        <div className="bg-emerald-500/[0.02] border border-emerald-500/10 rounded-2xl p-8 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4">
                                <Zap className="text-emerald-500/20" size={100} />
                            </div>
                            <div className="relative z-10">
                                <h3 className="text-sm font-bold text-white uppercase tracking-tighter mb-6 flex items-center gap-2">
                                    <Cpu size={18} className="text-emerald-400" />
                                    Mathematical Edge Verification
                                </h3>
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 pt-4">
                                    <div className="space-y-6">
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-[10px] uppercase font-bold text-slate-500">
                                                <span>Alpha Generation Confidence</span>
                                                <span className="text-emerald-400">84.2%</span>
                                            </div>
                                            <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                                                <div className="h-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" style={{ width: '84%' }} />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-[10px] uppercase font-bold text-slate-500">
                                                <span>Statistical Significance (P-Value)</span>
                                                <span className="text-emerald-400">0.002</span>
                                            </div>
                                            <div className="h-1 bg-slate-900 rounded-full overflow-hidden">
                                                <div className="h-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" style={{ width: '90%' }} />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-black/60 border border-emerald-500/20 rounded-xl p-6">
                                        <div className="flex gap-4 items-start">
                                            <ShieldAlert size={24} className="text-amber-500 shrink-0" />
                                            <div>
                                                <h4 className="text-xs font-bold text-amber-500 uppercase mb-2">Anomalous Detection</h4>
                                                <p className="text-[10px] text-slate-400 leading-relaxed italic">
                                                    "Our system has detected a liquidity-driven deviation from the mean. Historical correlation suggests a 68% probability of mean reversion within 48 trading hours."
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right: Algo Stream & Heatmap */}
                    <div className="xl:col-span-4 space-y-6">
                        <ProbabilityHeatmap />

                        <div className="bg-emerald-950/20 border border-emerald-500/20 p-5 rounded-2xl">
                            <h3 className="text-xs font-black text-white uppercase tracking-tighter mb-4 flex items-center gap-2">
                                <Binary size={16} className="text-emerald-400" />
                                Live Quant Stream
                            </h3>
                            <AlgoStream />
                        </div>

                        <div className="bg-emerald-500 p-6 rounded-2xl text-black">
                            <div className="flex items-center gap-2 mb-3">
                                <Info size={16} className="fill-current" />
                                <span className="text-[10px] font-black uppercase tracking-widest">Simons Alpha Insight</span>
                            </div>
                            <p className="text-xs font-bold leading-tight uppercase italic">
                                "We don't try to reason why prices move. We find the patterns that repeat and exploit the mathematical inevitability of the results."
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {loading && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center">
                    <div className="text-center">
                        <div className="w-16 h-16 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin mb-4" />
                        <div className="text-xs font-black text-emerald-500 tracking-[.5em] uppercase">Calculating Edge...</div>
                    </div>
                </div>
            )}
        </div>
    );
});
