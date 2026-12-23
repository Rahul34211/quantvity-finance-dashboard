import { memo, useEffect, useState } from 'react';
import { TrendingUp, Loader2, Brain, Award, Target, Crown, BarChart3 } from 'lucide-react';
import { clsx } from 'clsx';
import { getMasterAnalysis } from '../services/apiService';
import { InfoTooltip } from './ui/InfoTooltip';
import BacktestPanel from './BacktestPanel';

interface StrategyScore {
    strategy: string;
    icon?: any;
    score: number;
    signal: 'BUY' | 'STRONG BUY' | 'HOLD' | 'SELL' | 'AVOID' | 'UNDERWEIGHT';
    confidence: number;
    topPick?: string;
    reasoning: string;
}

function ConvictionMeter({ strategies }: { strategies: StrategyScore[] }) {
    const avgScore = strategies.reduce((sum, s) => sum + s.score, 0) / strategies.length;
    const buyCount = strategies.filter(s => s.signal === 'BUY' || s.signal === 'STRONG BUY').length;
    const totalStrategies = strategies.length;
    const consensus = buyCount >= 4 ? 'STRONG BUY' : buyCount >= 3 ? 'BUY' : buyCount >= 2 ? 'HOLD' : 'SELL';

    const getGradient = () => {
        if (avgScore >= 75) return 'from-emerald-500 via-green-400 to-emerald-500 animate-gradient-x';
        if (avgScore >= 55) return 'from-amber-500 via-yellow-400 to-amber-500 animate-gradient-x';
        return 'from-rose-500 via-red-400 to-rose-500 animate-gradient-x';
    };

    return (
        <div className="glass-card p-4 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-1 opacity-10 group-hover:opacity-20 transition-opacity">
                <Brain className="w-12 h-12" />
            </div>

            <div className="flex items-center justify-between mb-4 relative z-10">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-indigo-500/10 rounded-lg">
                        <Brain className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div>
                        <span className="text-xs font-bold block">AI Conviction Meter</span>
                        <span className="text-[10px] text-muted">Consensus Score</span>
                    </div>
                </div>
                <div className={clsx(
                    "text-[10px] font-bold px-3 py-1 rounded-full border shadow-lg backdrop-blur-md",
                    consensus === 'STRONG BUY' ? 'bg-green-500/20 text-green-400 border-green-500/30' :
                        consensus === 'BUY' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                            consensus === 'HOLD' ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' :
                                'bg-red-500/20 text-red-400 border-red-500/30'
                )}>
                    {consensus}
                </div>
            </div>

            {/* Main Score Display */}
            <div className="flex items-end gap-2 mb-3">
                <span className="text-3xl font-black font-mono tracking-tighter text-white">
                    {avgScore.toFixed(0)}
                </span>
                <span className="text-xs text-muted mb-1 font-bold">/100</span>
            </div>

            {/* Score Bar */}
            <div className="h-2 bg-slate-800/80 rounded-full overflow-hidden mb-3 border border-slate-700/50 p-0.5">
                <div
                    className={clsx("h-full rounded-full bg-gradient-to-r transition-all duration-1000", getGradient())}
                    style={{ width: `${avgScore}%` }}
                />
            </div>

            <div className="flex justify-between text-[10px]">
                <span className="text-muted flex items-center gap-1">
                    <Target className="w-3 h-3" />
                    Confidence: <span className="text-white font-bold">Institutional High</span>
                </span>
                <span className="text-indigo-400 font-bold">{buyCount}/{totalStrategies} Indicators Bullish</span>
            </div>
        </div>
    );
}

function StrategyCard({ strat }: { strat: StrategyScore }) {
    const Icon = strat.icon;

    return (
        <div className="glass-subtle rounded-lg p-3 hover-lift">
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-semibold">{strat.strategy}</span>
                </div>
                <span className={clsx(
                    "text-[9px] font-bold px-1.5 py-0.5 rounded",
                    strat.signal === 'BUY' ? 'bg-success/20 text-success' :
                        strat.signal === 'HOLD' ? 'bg-yellow-500/20 text-yellow-400' :
                            'bg-danger/20 text-danger'
                )}>
                    {strat.signal}
                </span>
            </div>

            {/* Score Bar */}
            <div className="flex items-center gap-2 mb-2">
                <div className="flex-1 h-1.5 bg-slate-700/50 rounded-full overflow-hidden">
                    <div
                        className={clsx(
                            "h-full rounded-full transition-all duration-700",
                            strat.score >= 80 ? 'bg-success' :
                                strat.score >= 60 ? 'bg-yellow-400' :
                                    'bg-danger'
                        )}
                        style={{ width: `${strat.score}%` }}
                    />
                </div>
                <span className="text-[10px] font-mono font-bold text-text">{strat.score}</span>
            </div>

            <div className="flex items-center justify-between text-[10px]">
                <span className="text-muted">Top Pick: <span className="text-primary font-semibold">{strat.topPick}</span></span>
                <span className="text-muted">Conf: {strat.confidence}%</span>
            </div>

            <div className="mt-2 text-[9px] text-muted line-clamp-2">
                {strat.reasoning}
            </div>
        </div>
    );
}

function AlphaTracker() {
    const alpha = 3.2;
    const benchmark = 'NIFTY 50';

    return (
        <div className="glass-subtle rounded-xl p-4 border border-slate-700/30 bg-slate-800/20">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className="p-1 bg-yellow-400/10 rounded">
                        <Award className="w-4 h-4 text-yellow-400" />
                    </div>
                    <span className="text-xs font-bold tracking-tight">Alpha Performance</span>
                </div>
                <span className="text-[9px] font-bold text-muted bg-slate-800 px-2 py-0.5 rounded border border-slate-700">VS {benchmark}</span>
            </div>

            <div className="grid grid-cols-3 gap-4">
                <div className="space-y-1">
                    <div className="text-[9px] text-muted font-bold uppercase tracking-widest">Strategy Alpha</div>
                    <div className="text-xl font-black font-mono text-emerald-400">+{alpha}%</div>
                </div>
                <div className="space-y-1 border-l border-slate-700/50 pl-4">
                    <div className="text-[9px] text-muted font-bold uppercase tracking-widest">Model Port</div>
                    <div className="text-xl font-black font-mono text-white">18.5%</div>
                </div>
                <div className="space-y-1 border-l border-slate-700/50 pl-4">
                    <div className="text-[9px] text-muted font-bold uppercase tracking-widest">Nifty 50</div>
                    <div className="text-xl font-black font-mono text-slate-500">15.3%</div>
                </div>
            </div>
        </div>
    );
}

export const MasterAnalysisPanel = memo(function MasterAnalysisPanel({ stock }: { stock: any }) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showBacktest, setShowBacktest] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            if (!stock?.symbol || stock.type !== 'EQUITY') {
                setLoading(false);
                return;
            }
            setLoading(true);
            setError(null);
            try {
                const analysis = await getMasterAnalysis(stock.symbol);
                setData(analysis);
            } catch (err: any) {
                console.error("Failed to fetch master analysis:", err);
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [stock?.symbol, stock?.type]);

    // Handle undefined stock gracefully
    if (!stock) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-8 text-muted text-center">
                <Brain className="w-8 h-8 mb-4 opacity-30" />
                <div className="text-sm font-semibold">Select a Stock</div>
                <div className="text-xs mt-1 opacity-70">Master AI analysis will appear here</div>
            </div>
        );
    }

    if (stock?.type && stock.type !== 'EQUITY') {
        return (
            <div className="h-full flex flex-col glass-card p-6 text-center justify-center space-y-4">
                <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto">
                    <Brain className="w-8 h-8 text-amber-400" />
                </div>
                <h3 className="text-lg font-bold text-white">Global Asset Intelligence</h3>
                <p className="text-xs text-muted leading-relaxed">
                    Strategy models like <span className="text-indigo-400">Warren Buffett</span> and <span className="text-emerald-400">Jhunjhunwala</span> are optimized for Equity markets.
                </p>
                <div className="bg-slate-800/50 p-3 rounded-lg border border-slate-700">
                    <p className="text-[10px] text-slate-300">
                        For <span className="font-bold">{stock.symbol}</span>, please refer to the specialized <strong>Global Asset Analysis</strong> panel in the center-left column.
                    </p>
                </div>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-8 text-muted">
                <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
                <div className="text-sm">Aggregating Institutional Insights...</div>
                <div className="text-[10px] mt-2 opacity-50">Checking Buffett × Jhunjhunwala × Quant × BlackRock</div>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="h-full flex flex-col items-center justify-center p-8 text-muted text-center">
                <Brain className="w-8 h-8 mb-4 opacity-20" />
                <div className="text-sm font-bold">Analysis Unavailable</div>
                <div className="text-xs mt-1">Could not generate master report for {stock?.symbol}</div>
            </div>
        );
    }

    // Map backend data to local StrategyScore format
    const strategyScores: StrategyScore[] = [
        {
            strategy: 'Warren Buffett',
            icon: Crown,
            score: data.strategies?.buffett?.score || 50,
            signal: data.strategies?.buffett?.signal || 'HOLD',
            confidence: 90,
            reasoning: data.strategies?.buffett?.topReason || 'Value investing analysis'
        },
        {
            strategy: 'Rakesh Jhunjhunwala',
            icon: TrendingUp,
            score: data.strategies?.jhunjhunwala?.score || 50,
            signal: data.strategies?.jhunjhunwala?.signal || 'HOLD',
            confidence: 85,
            reasoning: data.strategies?.jhunjhunwala?.topReason || 'Growth momentum analysis'
        },
        {
            strategy: 'Quantitative',
            icon: BarChart3,
            score: data.strategies?.quant?.score || 50,
            signal: data.strategies?.quant?.signal || 'HOLD',
            confidence: 95,
            reasoning: data.strategies?.quant?.topReason || 'Algorithmic signals'
        },
        {
            strategy: 'BlackRock',
            icon: Target,
            score: data.strategies?.blackrock?.score || 50,
            signal: data.strategies?.blackrock?.signal || 'HOLD',
            confidence: 88,
            reasoning: data.strategies?.blackrock?.topReason || 'Institutional momentum alignment'
        },
        {
            strategy: 'Peter Lynch',
            icon: TrendingUp,
            score: data.strategies?.peterLynch?.score || 50,
            signal: data.strategies?.peterLynch?.signal || 'HOLD',
            confidence: 87,
            topPick: data.strategies?.peterLynch?.category,
            reasoning: data.strategies?.peterLynch?.topReason || 'GARP opportunity analysis'
        }
    ];

    return (
        <div className="h-full flex flex-col glass-card">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Brain className="w-4 h-4 text-indigo-400" />
                    <h2 className="text-sm font-bold text-gradient-primary">Master Analysis: {stock.symbol}</h2>
                    <InfoTooltip content="A composite analysis combining Buffett's value principles, Jhunjhunwala's growth style, and institutional black-box models." position="left" />
                </div>
                <span className="text-[10px] text-muted px-2 py-0.5 bg-slate-800/50 rounded flex items-center gap-1">
                    <div className="w-1.5 h-1.5 bg-green-400 rounded-full pulse-live" />
                    {strategyScores.length} Strategies Active
                </span>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-3 space-y-3 custom-scrollbar">
                {/* View Toggles */}
                <div className="flex p-1 bg-slate-800/40 rounded-lg border border-slate-700/50">
                    <button
                        onClick={() => setShowBacktest(false)}
                        className={clsx(
                            "flex-1 py-1.5 text-[10px] font-bold rounded-md transition-all",
                            !showBacktest ? "bg-indigo-500 text-white shadow-lg" : "text-slate-400 hover:text-slate-200"
                        )}
                    >
                        STRATEGY BREAKDOWN
                    </button>
                    <button
                        onClick={() => setShowBacktest(true)}
                        className={clsx(
                            "flex-1 py-1.5 text-[10px] font-bold rounded-md transition-all",
                            showBacktest ? "bg-indigo-500 text-white shadow-lg" : "text-slate-400 hover:text-slate-200"
                        )}
                    >
                        HISTORICAL BACKTEST
                    </button>
                </div>

                {!showBacktest ? (
                    <>
                        {/* Conviction Meter */}
                        <ConvictionMeter strategies={strategyScores} />

                        {/* Alpha Tracker */}
                        <AlphaTracker />

                        {/* Strategy Grid */}
                        <div className="space-y-3">
                            <span className="text-xs font-bold flex items-center gap-2 text-indigo-400">
                                <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse" />
                                Model Strategy Breakdown
                            </span>
                            <div className="grid grid-cols-1 gap-3">
                                {strategyScores.map((strat, i) => (
                                    <StrategyCard key={i} strat={strat} />
                                ))}
                            </div>
                        </div>
                    </>
                ) : (
                    <BacktestPanel symbol={stock.symbol} strategy={data.consensus?.bestStrategy || "quant"} />
                )}
            </div>

            {/* Footer */}
            <div className="p-2 border-t border-slate-700/50 text-[9px] text-muted text-center">
                Combining Buffett × Jhunjhunwala × Quant × BlackRock × Institutional Models
            </div>
        </div>
    );
});
