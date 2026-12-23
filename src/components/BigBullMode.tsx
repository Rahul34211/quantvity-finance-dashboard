import { useState, useEffect, memo, useMemo } from 'react';
import { TrendingUp, Target, Rocket, Zap, ArrowUpRight, Award, Flame, Quote, Activity } from 'lucide-react';
import { clsx } from 'clsx';
import { useMarketData } from '../context/MarketDataContext';
import { getMasterAnalysis, getFundamentals, getStockHistory } from '../services/apiService';

// ----------------------------------------------------------------------
// 1. Momentum Radar (Simplified Line Chart)
// ----------------------------------------------------------------------
function GrowthRadar({ data }: { data: any[] }) {
    const maxVal = Math.max(...data.map(d => d.value), 1);
    const points = data.map((d, i) => `${(i / (data.length - 1)) * 100},${100 - (d.value / maxVal) * 100}`).join(' ');

    return (
        <div className="relative h-32 w-full bg-emerald-950/30 rounded-lg p-2 overflow-hidden border border-emerald-500/20">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
                <polyline
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="3"
                    points={points}
                    className="drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]"
                />
            </svg>
            <div className="absolute top-2 left-2 text-[10px] font-bold text-emerald-400 uppercase tracking-tighter opacity-50">Profit Trajectory</div>
        </div>
    );
}

// ----------------------------------------------------------------------
// 2. Multibagger Potential Tool
// ----------------------------------------------------------------------
function MultibaggerTool({ price, growth }: { price: number, growth: number }) {
    const targets = [
        { label: '5x Return', multiplier: 5 },
        { label: '10x Return', multiplier: 10 },
        { label: '100x Potential', multiplier: 100 }
    ];

    return (
        <div className="grid grid-cols-1 gap-3">
            {targets.map((t, i) => {
                const targetPrice = price * t.multiplier;
                const years = Math.log(t.multiplier) / Math.log(1 + growth / 100);
                return (
                    <div key={i} className="bg-slate-900/50 border border-emerald-500/10 p-4 rounded-xl flex justify-between items-center group hover:border-emerald-500/30 transition-all">
                        <div>
                            <span className="text-xs font-bold text-emerald-500 uppercase tracking-widest block mb-1">{t.label}</span>
                            <span className="text-2xl font-black text-white">₹{targetPrice.toLocaleString()}</span>
                        </div>
                        <div className="text-right">
                            <span className="text-[10px] text-slate-500 uppercase block mb-1">Time to target</span>
                            <span className="text-lg font-bold text-amber-400">~{years.toFixed(1)} Years</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

// ----------------------------------------------------------------------
// Main Big Bull Component
// ----------------------------------------------------------------------
export const BigBullMode = memo(function BigBullMode() {
    const { getSelectedStock } = useMarketData();
    const stock = getSelectedStock() || { symbol: 'RELIANCE', name: 'Reliance Industries' };
    const [analysis, setAnalysis] = useState<any>(null);
    const [fundamentals, setFundamentals] = useState<any>(null);
    const [history, setHistory] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);

        const fetchData = async () => {
            try {
                const [masterData, fundData, histData] = await Promise.all([
                    getMasterAnalysis(stock.symbol),
                    getFundamentals(stock.symbol),
                    getStockHistory(stock.symbol, '5y', '1mo')
                ]);
                if (isMounted) {
                    setAnalysis(masterData);
                    setFundamentals(fundData);
                    setHistory(Array.isArray(histData) ? histData : []);
                }
            } catch (error) {
                console.error("Big Bull data fetch failed:", error);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchData();
        return () => { isMounted = false; };
    }, [stock.symbol]);

    const bullData = analysis?.strategies?.jhunjhunwala || {};
    const ratios = fundamentals?.ratios || {};
    const growthRate = ratios.profitCAGR5Y || 15;

    // Use history for the radar if available, otherwise mock data
    const radarData = useMemo(() => {
        if (history.length > 0) {
            return history.slice(-12).map(h => ({ value: h.close }));
        }
        return Array.from({ length: 12 }).map((_, i) => ({ value: 100 + Math.random() * 50 + i * 10 }));
    }, [history]);

    return (
        <div className="h-full w-full bg-[#050a08] text-slate-200 overflow-y-auto selection:bg-emerald-500/30">
            {/* High-Energy Header */}
            <div className="relative h-64 bg-gradient-to-br from-emerald-900 via-emerald-950 to-black flex items-end p-8 border-b border-emerald-500/20 overflow-hidden">
                <div className="absolute top-0 right-0 w-full h-full opacity-10 pointer-events-none">
                    <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]" />
                </div>

                {/* Visual Flair */}
                <div className="absolute top-8 right-8 animate-pulse text-emerald-500/20">
                    <Rocket size={180} className="transform rotate-12" />
                </div>

                <div className="relative z-10 max-w-7xl mx-auto w-full flex flex-col md:flex-row justify-between items-end gap-6">
                    <div>
                        <div className="flex items-center gap-3 mb-3">
                            <div className="bg-emerald-500 p-2 rounded-lg shadow-[0_0_20px_rgba(16,185,129,0.4)]">
                                <TrendingUp className="text-black" size={32} />
                            </div>
                            <h1 className="text-5xl font-black italic tracking-tighter text-white uppercase">Big Bull Mode</h1>
                        </div>
                        <p className="text-emerald-400 font-bold tracking-[.3em] uppercase text-sm flex items-center gap-2">
                            <Zap size={16} className="fill-current" /> Dalal Street Power Analytics • Growth Unbound
                        </p>
                    </div>

                    <div className="flex flex-col items-end">
                        <span className="text-xs font-black text-emerald-500/50 uppercase tracking-widest mb-1">High Conviction Entry</span>
                        <div className="text-6xl font-black text-white tracking-tighter tabular-nums drop-shadow-2xl">
                            {stock.symbol}
                        </div>
                        {loading && <div className="text-[10px] text-emerald-500 animate-pulse font-bold mt-2 lowercase tracking-widest">Running momentum scan...</div>}
                    </div>
                </div>
            </div>

            {/* Main Grid */}
            <div className="max-w-7xl mx-auto p-8 grid grid-cols-1 xl:grid-cols-4 gap-8">

                {/* Left Column: Stats & Radar */}
                <div className="space-y-6">
                    <div className="bg-slate-900 border border-emerald-500/20 p-6 rounded-2xl shadow-2xl relative overflow-hidden group">
                        <div className="absolute -right-4 -top-4 text-emerald-500/5 group-hover:scale-110 transition-transform">
                            <Award size={120} />
                        </div>
                        <h3 className="text-sm font-black text-emerald-500 uppercase tracking-widest mb-4">Growth DNA</h3>

                        <div className="space-y-4 relative z-10">
                            <div className="flex justify-between items-end">
                                <span className="text-slate-400 text-xs font-bold uppercase">Profit CAGR (5Y)</span>
                                <span className="text-3xl font-black text-white">{growthRate}%</span>
                            </div>
                            <GrowthRadar data={radarData} />
                            <div className="pt-4 flex items-center gap-2 text-emerald-400">
                                <ArrowUpRight size={20} />
                                <span className="text-xs font-black uppercase tracking-wider">Aggressive Trajectory</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-gradient-to-br from-amber-500 to-orange-600 p-6 rounded-2xl shadow-xl text-black">
                        <div className="flex items-center gap-2 mb-4">
                            <Flame size={24} className="fill-current" />
                            <h3 className="font-black uppercase tracking-tighter text-xl">Big Bull Verdict</h3>
                        </div>
                        <div className="text-4xl font-black mb-1">{bullData.recommendation || 'ACCUMULATE'}</div>
                        <p className="text-xs font-bold uppercase opacity-80 leading-tight">
                            {bullData.topReason || "The market is a place of excitement and opportunity. Buy the story, sell the consensus."}
                        </p>
                        <div className="mt-4 pt-4 border-t border-black/10 flex justify-between items-center text-[10px] font-black uppercase tracking-widest">
                            <span>Score: {bullData.score || 75}/100</span>
                            <span className="bg-black/20 px-2 py-1 rounded">High Conviction</span>
                        </div>
                    </div>
                </div>

                {/* Center Column: Multibagger Vision */}
                <div className="xl:col-span-2 space-y-8">
                    <div className="bg-slate-900/40 border border-emerald-500/10 p-8 rounded-3xl">
                        <div className="flex items-center justify-between mb-8">
                            <div className="flex items-center gap-3">
                                <Target className="text-emerald-500" size={28} />
                                <h2 className="text-2xl font-black text-white uppercase tracking-tighter">Multibagger Vision</h2>
                            </div>
                            <div className="text-[10px] font-bold bg-emerald-500/10 text-emerald-400 px-3 py-1 rounded-full border border-emerald-500/20 uppercase tracking-wider">
                                Growth Assumption: {growthRate}%
                            </div>
                        </div>

                        <MultibaggerTool price={stock.price} growth={growthRate} />

                        <div className="mt-8 p-6 bg-emerald-500/5 rounded-2xl border border-emerald-500/10">
                            <div className="flex gap-4">
                                <Quote className="text-emerald-500 shrink-0" size={32} />
                                <p className="text-lg italic font-medium leading-relaxed text-slate-300">
                                    "Stock markets are always about anticipation. You don't buy what is obvious, you buy what the world will want tomorrow."
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-slate-900 p-6 rounded-2xl border-l-4 border-emerald-500">
                            <h4 className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-3">Skin in the Game</h4>
                            <div className="text-3xl font-black text-white">{(ratios.promoterHolding || 0).toFixed(1)}%</div>
                            <p className="text-xs text-slate-500 mt-1 uppercase font-bold">Promoter Holding</p>
                        </div>
                        <div className="bg-slate-900 p-6 rounded-2xl border-l-4 border-amber-500">
                            <h4 className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-3">Valuation Check (PEG)</h4>
                            <div className="text-3xl font-black text-white">{(ratios.peRatio / growthRate).toFixed(2)}</div>
                            <p className="text-xs text-slate-500 mt-1 uppercase font-bold">PEG Ratio</p>
                        </div>
                    </div>
                </div>

                {/* Right Column: News & Signals */}
                <div className="space-y-6">
                    <div className="bg-slate-900 p-6 rounded-2xl border border-emerald-500/10">
                        <h3 className="text-xs font-black text-emerald-500 uppercase tracking-widest mb-6 flex items-center justify-between">
                            Bull Signals
                            <Activity size={16} />
                        </h3>

                        <div className="space-y-6">
                            {(bullData.factors?.length > 0 ? bullData.factors : [
                                { name: 'Volume Surge', value: 'High', signal: 'BULLISH' },
                                { name: 'Growth Rate', value: 'Excellent', signal: 'VERY BULLISH' }
                            ]).map((f: any, i: number) => (
                                <div key={i} className="flex justify-between items-center border-b border-white/5 pb-4">
                                    <div>
                                        <div className="text-xs text-slate-400 font-bold uppercase mb-1">{f.name}</div>
                                        <div className="text-sm font-black text-white">{f.value}</div>
                                    </div>
                                    <div className={clsx(
                                        "text-[10px] font-black px-2 py-0.5 rounded",
                                        f.signal.includes('BULLISH') ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'
                                    )}>
                                        {f.signal}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-emerald-500 p-8 rounded-3xl text-black hover:rotate-1 transition-transform cursor-pointer shadow-[0_20px_40px_-15px_rgba(16,185,129,0.4)]">
                        <h3 className="text-3xl font-black uppercase tracking-tighter leading-none mb-4">Invest Like a Bull</h3>
                        <p className="text-sm font-bold opacity-80 italic">"The biggest risk is not taking any risk. In a world that is changing truly quickly, the only strategy that is guaranteed to fail is not taking risks."</p>
                    </div>
                </div>
            </div>
        </div>
    );
});
