import { useState, useEffect, memo } from 'react';
import { Eye, Zap, AlertTriangle, TrendingUp, TrendingDown, Activity, Shield } from 'lucide-react';
import { useMarketData } from '../context/MarketDataContext';
import { clsx } from 'clsx';

// ----------------------------------------------------------------------
// 1. Reflexivity Feedback Loop Visualizer
// ----------------------------------------------------------------------
function ReflexivityLoop() {
    return (
        <div className="relative h-64 w-full bg-slate-950/50 rounded-2xl border border-indigo-500/20 overflow-hidden group">
            <div className="absolute inset-0 opacity-20 pointer-events-none">
                <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path
                        d="M 10 50 Q 50 10 90 50 Q 50 90 10 50"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="0.5"
                        className="text-indigo-500 animate-[spin_10s_linear_infinite]"
                    />
                    <path
                        d="M 20 50 Q 50 20 80 50 Q 50 80 20 50"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="0.5"
                        className="text-purple-500 animate-[spin_7s_linear_infinite_reverse]"
                    />
                </svg>
            </div>

            <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center group-hover:scale-110 transition-transform duration-700">
                    <div className="text-[10px] text-indigo-400 font-bold uppercase tracking-[.3em] mb-2">Market Reflexivity</div>
                    <div className="text-4xl font-black text-white tracking-tighter">BOOM / BUST</div>
                    <div className="mt-4 flex gap-4 justify-center">
                        <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-bold">
                            <Zap size={10} /> POSITIVE FEEDBACK
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-rose-400 font-bold">
                            <AlertTriangle size={10} /> MARKET SKEW
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// 2. The Theory of Reflexivity Metrics
// ----------------------------------------------------------------------
function ReflexivityMetrics({ symbol }: { symbol: string }) {
    const metrics = [
        { label: "Market Sentiment Bias", value: "+24%", color: "text-emerald-400", desc: `Prevailing bias for ${symbol} is currently reinforcing the trend.` },
        { label: "Reality Divergence", value: "High", color: "text-amber-400", desc: `${symbol} price significantly decoupled from fundamentals.` },
        { label: "Equilibrium Gap", value: "₹420.50", color: "text-rose-400", desc: "Estimated distance to theoretical fair value." }
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {metrics.map((m, i) => (
                <div key={i} className="bg-indigo-950/20 border border-indigo-500/10 p-5 rounded-2xl hover:border-indigo-500/30 transition-all">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">{m.label}</div>
                    <div className={clsx("text-2xl font-black mb-1", m.color)}>{m.value}</div>
                    <p className="text-[10px] text-slate-400 leading-tight italic">{m.desc}</p>
                </div>
            ))}
        </div>
    );
}

// ----------------------------------------------------------------------
// Main Soros Mode Component
// ----------------------------------------------------------------------
export const SorosMode = memo(function SorosMode() {
    const { getSelectedStock } = useMarketData();
    const stock = getSelectedStock() || { symbol: 'TSLA', name: 'Tesla Inc.' };
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const timer = setTimeout(() => setLoading(false), 800);
        return () => clearTimeout(timer);
    }, [stock.symbol]);

    return (
        <div className="h-full w-full bg-[#05060f] text-indigo-100 overflow-y-auto p-8 selection:bg-indigo-500/30">
            {/* Background Glows */}
            <div className="fixed top-0 right-0 w-[500px] h-[500px] bg-indigo-600/5 blur-[120px] pointer-events-none" />
            <div className="fixed bottom-0 left-0 w-[400px] h-[400px] bg-purple-600/5 blur-[100px] pointer-events-none" />

            <div className="max-w-6xl mx-auto space-y-10 relative z-10">
                {/* Header */}
                <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-indigo-500/10 pb-8">
                    <div>
                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                                <Eye size={22} />
                            </div>
                            <div>
                                <h1 className="text-3xl font-black tracking-tighter text-white uppercase italic">The Alchemy Desk</h1>
                                <p className="text-[10px] text-indigo-400/60 font-black uppercase tracking-[.25em]">George Soros Mode • Reflexivity Analysis</p>
                            </div>
                        </div>
                    </div>

                    <div className="text-right">
                        <div className="text-[10px] text-slate-500 font-bold uppercase mb-2 tracking-widest">Selected Instrument</div>
                        <div className="text-6xl font-black text-indigo-400 tracking-tighter drop-shadow-[0_0_20px_rgba(129,140,248,0.2)]">
                            {stock.symbol}
                        </div>
                    </div>
                </header>

                {/* Top Section: Visual Reflexivity */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-8">
                        <ReflexivityLoop />
                    </div>
                    <div className="lg:col-span-4 flex flex-col justify-between p-8 bg-gradient-to-br from-indigo-500/10 to-transparent border border-indigo-500/20 rounded-3xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            <Activity size={120} className="text-indigo-400" />
                        </div>
                        <div className="relative z-10">
                            <Shield className="text-indigo-400 mb-6" size={32} />
                            <h3 className="text-xl font-black text-white mb-4 leading-tight">THE ONLY THING WRONG IS THE BIAS</h3>
                            <p className="text-sm text-indigo-200/70 leading-relaxed font-medium italic">
                                "Financial markets are inherently unstable. We don't wait for the tide to turn; we watch for the moment the consensus becomes a bubble."
                            </p>
                        </div>
                        <div className="mt-8 pt-8 border-t border-indigo-500/10">
                            <div className="flex justify-between items-center text-[10px] font-bold text-indigo-400 uppercase tracking-widest">
                                <span>Reflexivity Confidence</span>
                                <span>High Risk / High Reward</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Metrics Section */}
                <ReflexivityMetrics symbol={stock.symbol} />

                {/* Action Panels */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="bg-slate-900/40 p-8 rounded-3xl border border-rose-500/10 hover:border-rose-500/30 transition-all group">
                        <div className="flex items-center gap-3 mb-6">
                            <TrendingDown size={20} className="text-rose-400" />
                            <h4 className="text-sm font-black text-white uppercase tracking-tighter">The Short Thesis</h4>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed mb-6">
                            Analyze the false trend. Look for the point of maximum divergence where reality can no longer sustain the bias.
                        </p>
                        <button className="w-full py-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500 hover:text-white transition-all">
                            DETERMINE EXIT TRIGGER
                        </button>
                    </div>

                    <div className="bg-slate-900/40 p-8 rounded-3xl border border-emerald-500/10 hover:border-emerald-500/30 transition-all group">
                        <div className="flex items-center gap-3 mb-6">
                            <TrendingUp size={20} className="text-emerald-400" />
                            <h4 className="text-sm font-black text-white uppercase tracking-tighter">The Boom Thesis</h4>
                        </div>
                        <p className="text-xs text-slate-400 leading-relaxed mb-6">
                            Ride the misconception. As long as the feedback loop remains positive, the trend is your friend, regardless of 'value'.
                        </p>
                        <button className="w-full py-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs font-bold text-emerald-400 hover:bg-emerald-500 hover:text-white transition-all">
                            ANALYZE FEEDBACK STAGE
                        </button>
                    </div>
                </div>

                {/* Footer Quote */}
                <footer className="text-center pt-10 border-t border-indigo-500/5">
                    <div className="inline-flex items-center gap-2 text-[10px] text-indigo-400/40 font-bold uppercase tracking-[.5em]">
                        Intuition • Risk • Reflexivity
                    </div>
                </footer>
            </div>

            {loading && (
                <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-[100] flex items-center justify-center">
                    <div className="flex flex-col items-center">
                        <div className="w-24 h-[1px] bg-indigo-500/20 relative overflow-hidden">
                            <div className="absolute inset-0 bg-indigo-500 animate-[shimmer_2s_infinite]" />
                        </div>
                        <div className="mt-4 text-[10px] text-indigo-400 font-black uppercase tracking-[1em] animate-pulse">Alchemy Loading...</div>
                    </div>
                </div>
            )}
        </div>
    );
});
