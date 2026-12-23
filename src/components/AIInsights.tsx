import { useState, useEffect } from 'react';
import { type Stock } from '../services/mockData'; // Keeping for type, though we fetch real data
import { getMasterAnalysis } from '../services/apiService';
import { clsx } from 'clsx';
import { TrendingUp, RefreshCw, AlertTriangle, Target, Award, Brain, BarChart3, Globe, Zap } from 'lucide-react';

interface AIInsightsProps {
    stock: Stock;
}

interface StrategyResult {
    score: number;
    recommendation: string;
    topReason?: string;
    topSignal?: string;
    esg?: { rating: string; label: string };
    disruptionScore?: string;
}

interface MasterAnalysisResponse {
    consensus: {
        masterScore: number;
        recommendation: string;
        confidence: string;
        keyInsights: string[];
        priceTarget?: {
            target: number;
            upside: string;
        };
        riskLevel?: string;
    };
    detailedAnalysis: {
        buffett: StrategyResult;
        jhunjhunwala: StrategyResult;
        peterLynch: StrategyResult;
        quant: StrategyResult;
        blackrock: StrategyResult;
        innovation: StrategyResult;
    };
}

export function AIInsights({ stock }: AIInsightsProps) {
    const [data, setData] = useState<MasterAnalysisResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchAnalysis = async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await getMasterAnalysis(stock.symbol) as unknown as MasterAnalysisResponse;
                setData(res);
            } catch (e: any) {
                console.error("Failed to fetch backend analysis", e);
                setError("Unable to generate analysis. Ensure server is running.");
            } finally {
                setLoading(false);
            }
        };

        fetchAnalysis();
    }, [stock.symbol]);

    if (loading) {
        return (
            <div className="h-64 flex flex-col items-center justify-center space-y-3 animate-pulse">
                <RefreshCw className="w-8 h-8 text-accent animate-spin" />
                <span className="text-sm text-muted">Running Deep Analysis Models...</span>
                <div className="text-xs text-slate-500">Fetching 10Y Fundamentals, PE, & Algo Signals</div>
            </div>
        );
    }

    if (error || !data) {
        return (
            <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-center">
                <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-2" />
                <p className="text-sm text-red-300">{error || "No data available"}</p>
                <button
                    onClick={() => window.location.reload()}
                    className="mt-2 text-xs text-accent hover:underline"
                >
                    Retry
                </button>
            </div>
        );
    }

    const { consensus, detailedAnalysis } = data;

    const getScoreColor = (score: number) => {
        if (score >= 75) return "text-success";
        if (score >= 60) return "text-blue-400";
        if (score <= 40) return "text-danger";
        return "text-accent";
    };

    const getRecColor = (rec: string) => {
        if (rec?.includes('BUY')) return "bg-success/10 text-success border-success/20";
        if (rec?.includes('SELL') || rec?.includes('AVOID')) return "bg-danger/10 text-danger border-danger/20";
        return "bg-accent/10 text-accent border-accent/20";
    };

    const strategies = [
        { id: 'buffett', name: 'Warren Buffett', icon: Award, data: detailedAnalysis.buffett, desc: 'Value & Moat' },
        { id: 'rj', name: 'R. Jhunjhunwala', icon: TrendingUp, data: detailedAnalysis.jhunjhunwala, desc: 'Growth (GARP)' },
        { id: 'peterlynch', name: 'Peter Lynch', icon: TrendingUp, data: detailedAnalysis.peterLynch, desc: 'Fast Growers & PEG' },
        { id: 'quant', name: 'Quant Algo', icon: Brain, data: detailedAnalysis.quant, desc: 'Technical & Momentum' },
        { id: 'blackrock', name: 'BlackRock Inst.', icon: BarChart3, data: detailedAnalysis.blackrock, desc: 'Factor & ESG' },
        { id: 'innovation', name: 'Innovation', icon: Zap, data: detailedAnalysis.innovation, desc: 'Disruptive Tech' },
    ];

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 h-[calc(100vh-140px)] overflow-y-auto custom-scrollbar pr-2">

            {/* MASTER SCORE HEADER */}
            <div className="p-4 bg-surface/50 rounded-xl border border-slate-700/50 relative overflow-hidden text-center">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent pointer-events-none" />

                <h2 className="text-xs text-muted uppercase tracking-widest mb-4">Master Consensus Score</h2>

                <div className="relative inline-flex items-center justify-center mb-4">
                    <svg className="w-32 h-32 transform -rotate-90">
                        <circle className="text-slate-800" strokeWidth="10" stroke="currentColor" fill="transparent" r="56" cx="64" cy="64" />
                        <circle
                            className={clsx("transition-all duration-1000 ease-out", getScoreColor(consensus.masterScore))}
                            strokeWidth="10"
                            strokeDasharray={351.8}
                            strokeDashoffset={351.8 - (351.8 * consensus.masterScore) / 100}
                            strokeLinecap="round"
                            stroke="currentColor"
                            fill="transparent"
                            r="56" cx="64" cy="64"
                        />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-4xl font-black tracking-tighter text-white">{consensus.masterScore}</span>
                        <span className={clsx("text-xs font-bold px-2 py-0.5 rounded mt-1", getRecColor(consensus.recommendation))}>
                            {consensus.recommendation}
                        </span>
                    </div>
                </div>

                {consensus.priceTarget && (
                    <div className="flex items-center justify-center gap-4 text-xs bg-slate-800/50 p-2 rounded-lg mx-auto max-w-[80%]">
                        <div className="flex items-center gap-1.5">
                            <Target className="w-3 h-3 text-accent" />
                            <span className="text-muted">Target:</span>
                            <span className="font-mono font-bold text-white">₹{consensus.priceTarget.target}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <TrendingUp className={clsx("w-3 h-3", parseFloat(consensus.priceTarget.upside) > 0 ? "text-success" : "text-danger")} />
                            <span className={parseFloat(consensus.priceTarget.upside) > 0 ? "text-success" : "text-danger"}>
                                {consensus.priceTarget.upside} Upside
                            </span>
                        </div>
                    </div>
                )}
            </div>

            {/* KEY INSIGHTS */}
            <div className="p-3 bg-slate-800/30 rounded-lg border border-slate-700/30">
                <h3 className="text-xs font-bold text-muted uppercase mb-2 flex items-center gap-1">
                    <Globe className="w-3 h-3" /> Key Insights
                </h3>
                <ul className="space-y-1.5">
                    {consensus.keyInsights.length > 0 ? consensus.keyInsights.map((insight, idx) => (
                        <li key={idx} className="text-xs flex items-start gap-2 text-slate-300">
                            <span className="text-accent mt-0.5">•</span>
                            {insight}
                        </li>
                    )) : (
                        <li className="text-xs text-muted italic">No anomalies detected. Standard market movement.</li>
                    )}
                </ul>
            </div>

            {/* STRATEGY BREAKDOWN GRID */}
            <div>
                <h3 className="text-xs font-bold text-muted uppercase mb-3 flex items-center gap-1">
                    <Brain className="w-3 h-3" /> Legendary Strategies
                </h3>
                <div className="grid grid-cols-1 gap-2">
                    {strategies.map((strat) => (
                        <div key={strat.id} className="p-3 rounded-lg border border-slate-800 bg-surface/30 hover:bg-surface/50 transition-colors flex items-center justify-between group">
                            <div className="flex items-center gap-3">
                                <div className={clsx("p-2 rounded-lg bg-slate-800 group-hover:bg-slate-700 transition-colors", getScoreColor(strat.data.score))}>
                                    <strat.icon className="w-4 h-4" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-bold text-slate-200">{strat.name}</span>
                                        <span className="text-[10px] text-muted px-1.5 py-0.5 rounded border border-slate-700/50">{strat.desc}</span>
                                    </div>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        {strat.data.topReason || strat.data.topSignal || "Analyzing..."}
                                    </p>
                                </div>
                            </div>

                            <div className="text-right min-w-[60px]">
                                <div className={clsx("text-lg font-black leading-none", getScoreColor(strat.data.score))}>
                                    {strat.data.score}
                                </div>
                                <div className="text-[9px] text-muted font-medium mt-0.5 uppercase">
                                    {strat.data.recommendation}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* META INFO */}
            <div className="text-[10px] text-slate-600 text-center pt-2 pb-4">
                Analysis powered by Quantvity AI v2.0 • Data from Screener.in & Yahoo Finance
            </div>
        </div>
    );
}
