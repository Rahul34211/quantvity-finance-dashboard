import { useState, useEffect } from 'react';
import { TrendingUp, Building2, Users, RefreshCw, BarChart3 } from 'lucide-react';
import { clsx } from 'clsx';
import { getFIIDIIData, getBulkDeals, getHedgeFundHoldings } from '../services/apiService';

interface FIIDIIData {
    date: string;
    fii: { buyValue: number; sellValue: number; netValue: number; trend: string };
    dii: { buyValue: number; sellValue: number; netValue: number; trend: string };
    summary: string;
    marketSentiment: string;
}

interface BulkDeal {
    date: string;
    symbol: string;
    client: string;
    side: 'BUY' | 'SELL';
    quantity: string;
    price: string;
    impact: 'POSITIVE' | 'NEGATIVE';
}

interface InsiderTrade {
    date: string;
    company: string;
    insiderName: string;
    designation: string;
    transactionType: 'BUY' | 'SELL';
    shares: number;
    value: number;
    mode: string;
}

export function SmartMoneyPanel() {
    const [fiidii, setFiidii] = useState<FIIDIIData | null>(null);
    const [bulkDeals, setBulkDeals] = useState<BulkDeal[]>([]);
    const [insiderTrades, setInsiderTrades] = useState<InsiderTrade[]>([]);
    const [hedgeFunds, setHedgeFunds] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'fiidii' | 'bulk' | 'insider' | 'hedge'>('fiidii');
    const [loading, setLoading] = useState(true);

    const fetchData = async () => {
        setLoading(true);
        try {
            const { getInsiderTrades } = await import('../services/apiService');
            const [fiidiiData, bulkData, insiderData, hedgeData] = await Promise.all([
                getFIIDIIData(),
                getBulkDeals(),
                getInsiderTrades(),
                getHedgeFundHoldings()
            ]);
            setFiidii(fiidiiData as FIIDIIData);
            setBulkDeals(bulkData as BulkDeal[]);
            setInsiderTrades(insiderData as InsiderTrade[]);
            setHedgeFunds(hedgeData);
        } catch (error) {
            console.error('Error fetching smart money data:', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchData();
    }, []);

    const tabs = [
        { id: 'fiidii', label: 'FII/DII', icon: Building2 },
        { id: 'bulk', label: 'Bulk', icon: TrendingUp },
        { id: 'insider', label: 'Insider', icon: Users },
        { id: 'hedge', label: 'Hedge', icon: BarChart3 }
    ];

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <Building2 className="w-4 h-4" />
                    Smart Money Tracker
                </h2>
                <button
                    onClick={fetchData}
                    className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    disabled={loading}
                >
                    <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-700/50">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={clsx(
                            "flex-1 px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors",
                            activeTab === tab.id
                                ? "bg-primary/10 text-primary border-b-2 border-primary"
                                : "text-muted hover:text-text hover:bg-slate-700/30"
                        )}
                    >
                        <tab.icon className="w-3 h-3" />
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-3">
                {loading ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="animate-pulse text-muted">Loading...</div>
                    </div>
                ) : (
                    <>
                        {activeTab === 'fiidii' && fiidii && (
                            <div className="space-y-3">
                                {/* FII Card */}
                                <div className={clsx(
                                    "p-3 rounded-lg border",
                                    (fiidii?.fii?.netValue ?? 0) >= 0
                                        ? "bg-success/5 border-success/20"
                                        : "bg-danger/5 border-danger/20"
                                )}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-medium text-muted">FII (Foreign)</span>
                                        <span className={clsx(
                                            "text-xs font-bold px-2 py-0.5 rounded",
                                            fiidii.fii.netValue >= 0 ? "bg-success/20 text-success" : "bg-danger/20 text-danger"
                                        )}>
                                            {fiidii.fii.trend}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div>
                                            <div className="text-[10px] text-muted">Buy</div>
                                            <div className="text-xs font-mono text-success">₹{fiidii.fii.buyValue.toFixed(0)}Cr</div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-muted">Sell</div>
                                            <div className="text-xs font-mono text-danger">₹{fiidii.fii.sellValue.toFixed(0)}Cr</div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-muted">Net</div>
                                            <div className={clsx(
                                                "text-xs font-mono font-bold",
                                                fiidii.fii.netValue >= 0 ? "text-success" : "text-danger"
                                            )}>
                                                {fiidii.fii.netValue >= 0 ? '+' : ''}₹{fiidii.fii.netValue.toFixed(0)}Cr
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* DII Card */}
                                <div className={clsx(
                                    "p-3 rounded-lg border",
                                    fiidii.dii.netValue >= 0
                                        ? "bg-success/5 border-success/20"
                                        : "bg-danger/5 border-danger/20"
                                )}>
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-xs font-medium text-muted">DII (Domestic)</span>
                                        <span className={clsx(
                                            "text-xs font-bold px-2 py-0.5 rounded",
                                            fiidii.dii.netValue >= 0 ? "bg-success/20 text-success" : "bg-danger/20 text-danger"
                                        )}>
                                            {fiidii.dii.trend}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div>
                                            <div className="text-[10px] text-muted">Buy</div>
                                            <div className="text-xs font-mono text-success">₹{fiidii.dii.buyValue.toFixed(0)}Cr</div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-muted">Sell</div>
                                            <div className="text-xs font-mono text-danger">₹{fiidii.dii.sellValue.toFixed(0)}Cr</div>
                                        </div>
                                        <div>
                                            <div className="text-[10px] text-muted">Net</div>
                                            <div className={clsx(
                                                "text-xs font-mono font-bold",
                                                fiidii.dii.netValue >= 0 ? "text-success" : "text-danger"
                                            )}>
                                                {fiidii.dii.netValue >= 0 ? '+' : ''}₹{fiidii.dii.netValue.toFixed(0)}Cr
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Market Sentiment */}
                                <div className="p-2 bg-slate-800/50 rounded text-center">
                                    <span className={clsx(
                                        "text-xs font-bold",
                                        fiidii.marketSentiment === 'BULLISH' ? 'text-success' : 'text-danger'
                                    )}>
                                        {fiidii.marketSentiment === 'BULLISH' ? '🐂' : '🐻'} {fiidii.summary}
                                    </span>
                                </div>
                            </div>
                        )}

                        {activeTab === 'bulk' && (
                            <div className="space-y-2">
                                {bulkDeals.map((deal, i) => (
                                    <div
                                        key={i}
                                        className={clsx(
                                            "p-2 rounded border text-xs",
                                            deal.side === 'BUY'
                                                ? "bg-success/5 border-success/20"
                                                : "bg-danger/5 border-danger/20"
                                        )}
                                    >
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="font-bold">{deal.symbol}</span>
                                            <span className={clsx(
                                                "font-bold px-1.5 py-0.5 rounded text-[10px]",
                                                deal.side === 'BUY' ? "bg-success/20 text-success" : "bg-danger/20 text-danger"
                                            )}>
                                                {deal.side}
                                            </span>
                                        </div>
                                        <div className="text-muted truncate">{deal.client}</div>
                                        <div className="flex justify-between mt-1">
                                            <span>{deal.quantity} shares</span>
                                            <span>₹{deal.price}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeTab === 'insider' && (
                            <div className="space-y-2">
                                {insiderTrades.map((trade, i) => (
                                    <div key={i} className="p-2 bg-slate-800/30 rounded border border-slate-700/50">
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="font-bold text-xs">{trade.company}</span>
                                            <span className={clsx(
                                                "text-[10px] px-1.5 py-0.5 rounded font-bold",
                                                trade.transactionType === 'BUY' ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
                                            )}>
                                                {trade.transactionType}
                                            </span>
                                        </div>
                                        <div className="text-[10px] text-slate-200">{trade.insiderName}</div>
                                        <div className="text-[9px] text-slate-500 mb-1">{trade.designation}</div>
                                        <div className="flex justify-between text-[10px] border-t border-slate-700/30 pt-1">
                                            <span className="text-slate-400">Value: ₹{(trade.value / 10000000).toFixed(1)}Cr</span>
                                            <span className="text-slate-500 italic">{trade.mode}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeTab === 'hedge' && hedgeFunds && (
                            <div className="space-y-3">
                                <div className="text-[10px] text-muted mb-2">
                                    Last Updated: {hedgeFunds.lastUpdated} (SEC 13F, 45-day delay)
                                </div>
                                {hedgeFunds.topHoldings?.slice(0, 3).map((fund: any, i: number) => (
                                    <div key={i} className="p-2 bg-slate-800/30 rounded border border-slate-700/30">
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-xs font-bold text-primary">{fund.fund}</span>
                                            <span className={clsx(
                                                "text-[10px] font-mono",
                                                fund.quarterlyChange.startsWith('+') ? 'text-success' : 'text-danger'
                                            )}>
                                                {fund.quarterlyChange}
                                            </span>
                                        </div>
                                        <div className="text-[10px] text-muted mb-1">{fund.manager}</div>
                                        <div className="space-y-0.5">
                                            {fund.topPositions?.slice(0, 2).map((pos: any, j: number) => (
                                                <div key={j} className="flex justify-between text-[10px]">
                                                    <span className="font-mono">{pos.symbol}</span>
                                                    <span className="text-muted">${(pos.value / 1e9).toFixed(1)}B</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
