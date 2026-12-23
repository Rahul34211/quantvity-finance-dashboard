import { useState, useEffect } from 'react';
import { useMarketData } from '../context/MarketDataContext';
import { BarChart2 } from 'lucide-react';
import { clsx } from 'clsx';

interface FinancialQuarter {
    period: string;
    revenue: number;
    netProfit: number;
    eps: number;
    margin: number;
}

interface Financials {
    symbol: string;
    verdict: 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL';
    score: number;
    growth: { revenue: number; profit: number };
    quarters: FinancialQuarter[];
}

export function FinancialHealthPanel() {
    const { getSelectedStock } = useMarketData();
    const selectedStock = getSelectedStock();
    const [financials, setFinancials] = useState<Financials | null>(null);
    const [loading, setLoading] = useState(false);
    const [view, setView] = useState<'revenue' | 'profit'>('revenue');

    useEffect(() => {
        if (selectedStock) {
            fetchFinancials(selectedStock.symbol);
        }
    }, [selectedStock]);

    const fetchFinancials = async (symbol: string) => {
        setLoading(true);
        try {
            const response = await fetch(`/api/stock/${symbol}/financials`);
            if (response.ok) {
                const data = await response.json();
                setFinancials(data);
            }
        } catch (error) {
            console.error('Error fetching financials:', error);
        }
        setLoading(false);
    };

    if (!selectedStock) return <div className="p-4 text-center text-muted">Select a stock to view analysis</div>;
    if (loading) return <div className="p-4 text-center text-muted animate-pulse">Analyzing 5-year data...</div>;
    if (!financials) return <div className="p-4 text-center text-muted">No financial data available</div>;



    const getScoreColor = (score: number) => {
        if (score >= 70) return 'text-success bg-success/10 border-success/30';
        if (score <= 40) return 'text-danger bg-danger/10 border-danger/30';
        return 'text-warning bg-warning/10 border-warning/30';
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50 p-4">
            {/* Header / Verdict */}
            <div className="flex items-start justify-between mb-4">
                <div>
                    <h2 className="text-lg font-bold flex items-center gap-2">
                        <BarChart2 className="w-5 h-5 text-primary" />
                        Financial Health
                    </h2>
                    <div className="text-xs text-muted flex items-center gap-2 mt-1">
                        5-Year Quarterly Analysis • {financials.quarters.length} Quarters
                    </div>
                </div>
                <div className={clsx(
                    "px-4 py-2 rounded-lg border flex flex-col items-center",
                    getScoreColor(financials.score)
                )}>
                    <div className="text-[10px] uppercase font-bold tracking-wider">Verdict</div>
                    <div className="text-xl font-bold">{financials.verdict}</div>
                    <div className="text-xs font-mono">{financials.score}/100</div>
                </div>
            </div>

            {/* Growth Metrics */}
            <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-slate-800/50 rounded p-3 border border-slate-700">
                    <div className="text-xs text-muted mb-1">Revenue CAGR (5Y)</div>
                    <div className={clsx(
                        "text-lg font-mono font-medium",
                        financials.growth.revenue > 10 ? 'text-success' : 'text-muted'
                    )}>
                        {financials.growth.revenue > 0 ? '+' : ''}{financials.growth.revenue}%
                    </div>
                </div>
                <div className="bg-slate-800/50 rounded p-3 border border-slate-700">
                    <div className="text-xs text-muted mb-1">Profit CAGR (5Y)</div>
                    <div className={clsx(
                        "text-lg font-mono font-medium",
                        financials.growth.profit > 10 ? 'text-success' :
                            financials.growth.profit < 0 ? 'text-danger' : 'text-warning'
                    )}>
                        {financials.growth.profit > 0 ? '+' : ''}{financials.growth.profit}%
                    </div>
                </div>
            </div>

            {/* Chart Controls */}
            <div className="flex gap-2 mb-3">
                <button
                    onClick={() => setView('revenue')}
                    className={clsx(
                        "flex-1 py-1.5 text-xs font-medium rounded transition-colors",
                        view === 'revenue'
                            ? "bg-primary/20 text-primary border border-primary/50"
                            : "bg-slate-800 text-muted hover:bg-slate-700"
                    )}
                >
                    Revenue Trend
                </button>
                <button
                    onClick={() => setView('profit')}
                    className={clsx(
                        "flex-1 py-1.5 text-xs font-medium rounded transition-colors",
                        view === 'profit'
                            ? "bg-primary/20 text-primary border border-primary/50"
                            : "bg-slate-800 text-muted hover:bg-slate-700"
                    )}
                >
                    Net Profit Trend
                </button>
            </div>

            {/* Visual Bars (Simple Implementation for now) */}
            <div className="flex-1 flex items-end gap-1 mb-2 h-32 pt-4 border-b border-slate-700/50">
                {financials.quarters.map((q, i) => {
                    const value = view === 'revenue' ? q.revenue : q.netProfit;
                    const maxVal = Math.max(...financials.quarters.map(qt => view === 'revenue' ? qt.revenue : qt.netProfit));
                    const heightPercent = (value / maxVal) * 100;

                    return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1 group relative">
                            <div
                                className={clsx(
                                    "w-full rounded-t transition-all hover:opacity-80",
                                    view === 'revenue' ? "bg-blue-500/60" : "bg-emerald-500/60"
                                )}
                                style={{ height: `${heightPercent}%` }}
                            >
                                {/* Tooltip */}
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-slate-900 border border-slate-700 p-2 rounded shadow-xl z-10 w-32 text-center pointer-events-none">
                                    <div className="text-[10px] text-muted">{q.period}</div>
                                    <div className="font-mono font-bold text-sm">₹{Math.round(value).toLocaleString()}Cr</div>
                                    <div className="text-[10px] text-muted">Margin: {(q.margin || 0).toFixed(1)}%</div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="flex justify-between text-[10px] text-muted px-1">
                <span>{financials.quarters[0].period}</span>
                <span>{financials.quarters[financials.quarters.length - 1].period}</span>
            </div>
        </div>
    );
}
