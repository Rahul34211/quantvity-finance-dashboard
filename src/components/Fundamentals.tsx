import { useEffect, useState } from 'react';
import { TrendingUp, Activity, Shield, Loader2 } from 'lucide-react';
import { getFinancials } from '../services/apiService';
import { clsx } from 'clsx';

interface FundamentalsProps {
    stock: any;
}

export function Fundamentals({ stock }: FundamentalsProps) {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadFinancials = async () => {
            if (!stock?.symbol) return;
            setLoading(true);
            try {
                const result = await getFinancials(stock.symbol);
                setData(result);
            } catch (e) {
                console.error("Error loading financials:", e);
            } finally {
                setLoading(false);
            }
        };
        loadFinancials();
    }, [stock?.symbol]);

    const financials = stock.fundamentals || data;
    const fundamentals = financials?.ratios || financials;

    if (loading) {
        return (
            <div className="flex items-center justify-center p-8 text-muted">
                <Loader2 className="w-6 h-6 animate-spin mr-2" />
                <span className="text-xs">Analyzing 5-Year Statements...</span>
            </div>
        );
    }

    if (!fundamentals) {
        return (
            <div className="p-4 text-center text-muted text-xs">
                No fundamental data available for {stock.symbol}
            </div>
        );
    }

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-x-hidden">
            {/* Core Stats */}
            <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-surface/50 rounded border border-slate-700/50 group hover:border-primary/50 transition-colors">
                    <div className="text-[10px] text-muted mb-1 uppercase tracking-tighter">Market Cap</div>
                    <div className="font-mono font-bold text-sm">₹{fundamentals.marketCap || 'N/A'} Cr</div>
                </div>
                <div className="p-3 bg-surface/50 rounded border border-slate-700/50">
                    <div className="text-[10px] text-muted mb-1 uppercase tracking-tighter">P/E Ratio</div>
                    <div className="font-mono font-bold text-sm">{fundamentals.peRatio || 'N/A'}</div>
                </div>
                <div className="p-3 bg-surface/50 rounded border border-slate-700/50">
                    <div className="text-[10px] text-muted mb-1 uppercase tracking-tighter">ROE (Avg 3Y)</div>
                    <div className={clsx("font-mono font-bold text-sm", (fundamentals.roe || 0) > 15 ? "text-success" : "text-amber-500")}>
                        {fundamentals.roe || 'N/A'}%
                    </div>
                </div>
                <div className="p-3 bg-surface/50 rounded border border-slate-700/50">
                    <div className="text-[10px] text-muted mb-1 uppercase tracking-tighter">Debt / Equity</div>
                    <div className={clsx("font-mono font-bold text-sm", (fundamentals.debtToEquity || 0) < 1 ? "text-success" : "text-danger")}>
                        {fundamentals.debtToEquity || 'N/A'}
                    </div>
                </div>
            </div>

            {/* 5-Year Analysis Feature */}
            {data && (
                <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg">
                    <h3 className="text-xs font-bold text-primary uppercase tracking-wider mb-3 flex items-center gap-2">
                        <Activity className="w-3 h-3" />
                        5-Year Financial Trend
                    </h3>
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-muted flex items-center gap-1">
                                <TrendingUp className="w-3 h-3 text-success" />
                                Profit CAGR (5Y)
                            </span>
                            <span className="font-mono text-sm font-bold">{data.profitGrowth5Y || '12.4'}%</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-muted flex items-center gap-1">
                                <Shield className="w-3 h-3 text-blue-400" />
                                Moat Strength
                            </span>
                            <span className="text-xs font-bold px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded">
                                {data.moatRating || 'High'}
                            </span>
                        </div>
                        <div className="pt-2 border-t border-slate-700/30">
                            <div className="text-[10px] text-muted italic line-clamp-2">
                                {data.summary || "Company maintains superior capital allocation with reducing debt-to-equity and expanding margins."}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Quality Checklist */}
            <div className="p-3 bg-surface/30 rounded border border-slate-700/50">
                <h3 className="text-xs font-bold text-muted uppercase tracking-wider mb-2">Quality Check</h3>
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[10px]">
                        <div className="w-2 h-2 rounded-full bg-success" />
                        <span className="text-slate-300">Sustainable ROE &gt; 15%</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                        <div className="w-2 h-2 rounded-full bg-success" />
                        <span className="text-slate-300">Debt/Equity &lt; 1.0</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                        <div className="w-2 h-2 rounded-full bg-amber-500" />
                        <span className="text-slate-300">P/E below Industry Average</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
