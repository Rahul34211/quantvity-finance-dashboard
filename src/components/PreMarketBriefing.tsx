import { useState, useEffect } from 'react';
import { Sunrise, Globe, TrendingUp, TrendingDown, RefreshCw, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { getPreMarketBriefing } from '../services/apiService';

interface GlobalMarket {
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
}

interface PreMarketData {
    timestamp: string;
    globalMarkets: GlobalMarket[];
    fiidii: {
        fii: { netValue: number; trend: string };
        dii: { netValue: number; trend: string };
    };
    outlook: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    recommendation: string;
    topNews: Array<{ title: string; sentiment: { label: string } }>;
}

export function PreMarketBriefing() {
    const [data, setData] = useState<PreMarketData | null>(null);
    const [loading, setLoading] = useState(true);
    const [expanded, setExpanded] = useState(true);

    const fetchData = async () => {
        setLoading(true);
        try {
            const result = await getPreMarketBriefing();
            setData(result as PreMarketData);
        } catch (error) {
            console.error('Error fetching pre-market data:', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchData();
    }, []);

    if (loading) {
        return (
            <div className="p-4 bg-surface/50 rounded-lg border border-slate-700/50 animate-pulse">
                <div className="flex items-center gap-2 text-muted">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span className="text-sm">Loading pre-market briefing...</span>
                </div>
            </div>
        );
    }

    if (!data) return null;

    return (
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-lg border border-slate-700/50 overflow-hidden">
            {/* Header */}
            <div
                className="p-3 flex items-center justify-between cursor-pointer hover:bg-slate-700/20 transition-colors"
                onClick={() => setExpanded(!expanded)}
            >
                <div className="flex items-center gap-2">
                    <div className={clsx(
                        "p-1.5 rounded-lg",
                        data.outlook === 'BULLISH' ? "bg-success/20" :
                            data.outlook === 'BEARISH' ? "bg-danger/20" : "bg-accent/20"
                    )}>
                        <Sunrise className={clsx(
                            "w-4 h-4",
                            data.outlook === 'BULLISH' ? "text-success" :
                                data.outlook === 'BEARISH' ? "text-danger" : "text-accent"
                        )} />
                    </div>
                    <div>
                        <h2 className="text-sm font-bold">Pre-Market Briefing</h2>
                        <p className="text-[10px] text-muted">
                            {new Date(data.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <span className={clsx(
                        "px-2 py-1 rounded text-xs font-bold",
                        data.outlook === 'BULLISH' ? "bg-success/20 text-success" :
                            data.outlook === 'BEARISH' ? "bg-danger/20 text-danger" : "bg-accent/20 text-accent"
                    )}>
                        {data.outlook === 'BULLISH' ? '🐂' : data.outlook === 'BEARISH' ? '🐻' : '⚖️'} {data.outlook}
                    </span>
                    <button
                        onClick={(e) => { e.stopPropagation(); fetchData(); }}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    >
                        <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                    </button>
                </div>
            </div>

            {/* Expanded Content */}
            {expanded && (
                <div className="p-3 pt-0 space-y-3">
                    {/* Recommendation */}
                    <div className="p-2 bg-slate-800/50 rounded border border-slate-700/30 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-primary mt-0.5" />
                        <p className="text-xs text-slate-300">{data.recommendation}</p>
                    </div>

                    {/* Global Markets Grid */}
                    <div>
                        <div className="flex items-center gap-1 mb-2">
                            <Globe className="w-3 h-3 text-muted" />
                            <span className="text-[10px] text-muted font-medium uppercase tracking-wider">Global Markets</span>
                        </div>
                        <div className="grid grid-cols-5 gap-2">
                            {data.globalMarkets.map(market => (
                                <div key={market.symbol} className="p-2 bg-slate-800/30 rounded text-center">
                                    <div className="text-[10px] text-muted truncate">{market.name || market.symbol}</div>
                                    <div className={clsx(
                                        "text-xs font-mono font-medium flex items-center justify-center gap-0.5 mt-1",
                                        market.changePercent >= 0 ? 'text-success' : 'text-danger'
                                    )}>
                                        {market.changePercent >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                        {market.changePercent?.toFixed(2)}%
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* FII/DII Quick View */}
                    <div className="grid grid-cols-2 gap-2">
                        <div className={clsx(
                            "p-2 rounded border text-center",
                            data.fiidii.fii.netValue >= 0 ? "bg-success/5 border-success/20" : "bg-danger/5 border-danger/20"
                        )}>
                            <div className="text-[10px] text-muted">FII Net</div>
                            <div className={clsx(
                                "text-sm font-mono font-bold",
                                data.fiidii.fii.netValue >= 0 ? 'text-success' : 'text-danger'
                            )}>
                                {data.fiidii.fii.netValue >= 0 ? '+' : ''}₹{data.fiidii.fii.netValue.toFixed(0)}Cr
                            </div>
                        </div>
                        <div className={clsx(
                            "p-2 rounded border text-center",
                            data.fiidii.dii.netValue >= 0 ? "bg-success/5 border-success/20" : "bg-danger/5 border-danger/20"
                        )}>
                            <div className="text-[10px] text-muted">DII Net</div>
                            <div className={clsx(
                                "text-sm font-mono font-bold",
                                data.fiidii.dii.netValue >= 0 ? 'text-success' : 'text-danger'
                            )}>
                                {data.fiidii.dii.netValue >= 0 ? '+' : ''}₹{data.fiidii.dii.netValue.toFixed(0)}Cr
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
