import { useState, useEffect, useCallback } from 'react';
import { Briefcase, Plus, TrendingUp, TrendingDown, RefreshCw, Trash2, PieChart } from 'lucide-react';
import { clsx } from 'clsx';
import { getPortfolioValue, addHolding } from '../services/apiService';

interface Holding {
    symbol: string;
    quantity: number;
    avgPrice: number;
    type: string;
    currentPrice?: number;
    currentValue?: number;
    invested?: number;
    pnl?: number;
    pnlPercent?: string;
}

interface PortfolioData {
    holdings: Holding[];
    totalValue: number;
    totalInvested: number;
    pnl: number;
    pnlPercent: string;
    cash: number;
}

export function PortfolioTracker() {
    const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
    const [loading, setLoading] = useState(true);
    const [showAddForm, setShowAddForm] = useState(false);
    const [newHolding, setNewHolding] = useState({ symbol: '', quantity: '', avgPrice: '' });

    const fetchPortfolio = useCallback(async () => {
        setLoading(true);
        try {
            const data = await getPortfolioValue('default');
            if (data && typeof data === 'object') {
                setPortfolio(data as PortfolioData);
            } else {
                // Set empty portfolio as default
                setPortfolio({ holdings: [], totalValue: 0, totalInvested: 0, pnl: 0, pnlPercent: '0', cash: 0 });
            }
        } catch (error) {
            console.error('Error fetching portfolio:', error);
            // Set empty portfolio on error
            setPortfolio({ holdings: [], totalValue: 0, totalInvested: 0, pnl: 0, pnlPercent: '0', cash: 0 });
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        fetchPortfolio();
    }, [fetchPortfolio]);

    const handleAddHolding = async () => {
        if (!newHolding.symbol || !newHolding.quantity || !newHolding.avgPrice) return;

        try {
            await addHolding('default', {
                symbol: newHolding.symbol.toUpperCase(),
                quantity: parseFloat(newHolding.quantity),
                avgPrice: parseFloat(newHolding.avgPrice)
            });
            setNewHolding({ symbol: '', quantity: '', avgPrice: '' });
            setShowAddForm(false);
            fetchPortfolio();
        } catch (error) {
            console.error('Error adding holding:', error);
        }
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <Briefcase className="w-4 h-4" />
                    Portfolio
                </h2>
                <div className="flex items-center gap-1">
                    <button
                        onClick={() => setShowAddForm(!showAddForm)}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    >
                        <Plus className="w-4 h-4 text-muted" />
                    </button>
                    <button
                        onClick={fetchPortfolio}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                        disabled={loading}
                    >
                        <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                    </button>
                </div>
            </div>

            {/* Add Holding Form */}
            {showAddForm && (
                <div className="p-3 border-b border-slate-700/50 bg-slate-800/30">
                    <div className="grid grid-cols-3 gap-2 mb-2">
                        <input
                            type="text"
                            placeholder="Symbol"
                            value={newHolding.symbol}
                            onChange={(e) => setNewHolding({ ...newHolding, symbol: e.target.value })}
                            className="px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs focus:outline-none focus:border-primary"
                        />
                        <input
                            type="number"
                            placeholder="Qty"
                            value={newHolding.quantity}
                            onChange={(e) => setNewHolding({ ...newHolding, quantity: e.target.value })}
                            className="px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs focus:outline-none focus:border-primary"
                        />
                        <input
                            type="number"
                            placeholder="Avg Price"
                            value={newHolding.avgPrice}
                            onChange={(e) => setNewHolding({ ...newHolding, avgPrice: e.target.value })}
                            className="px-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded text-xs focus:outline-none focus:border-primary"
                        />
                    </div>
                    <button
                        onClick={handleAddHolding}
                        className="w-full py-1.5 bg-primary text-white rounded text-xs font-medium hover:bg-primary/90 transition-colors"
                    >
                        Add Holding
                    </button>
                </div>
            )}

            {/* Portfolio Summary */}
            {portfolio && portfolio.holdings.length > 0 && (
                <div className="p-3 border-b border-slate-700/50 bg-gradient-to-r from-slate-800/50 to-slate-700/30">
                    <div className="grid grid-cols-3 gap-3 text-center">
                        <div>
                            <div className="text-[10px] text-muted">Invested</div>
                            <div className="text-sm font-mono font-medium">
                                ₹{portfolio.totalInvested.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </div>
                        </div>
                        <div>
                            <div className="text-[10px] text-muted">Current Value</div>
                            <div className="text-sm font-mono font-medium">
                                ₹{portfolio.totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </div>
                        </div>
                        <div>
                            <div className="text-[10px] text-muted">P&L</div>
                            <div className={clsx(
                                "text-sm font-mono font-bold flex items-center justify-center gap-0.5",
                                portfolio.pnl >= 0 ? 'text-success' : 'text-danger'
                            )}>
                                {portfolio.pnl >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                {portfolio.pnlPercent}%
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Holdings List */}
            <div className="flex-1 overflow-auto">
                {loading ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="animate-pulse text-muted">Loading...</div>
                    </div>
                ) : !portfolio || portfolio.holdings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-muted p-4">
                        <PieChart className="w-8 h-8 mb-2 opacity-50" />
                        <p className="text-sm">No holdings yet</p>
                        <p className="text-[10px]">Click + to add your first stock</p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-700/30">
                        {portfolio.holdings.map((holding) => (
                            <div
                                key={holding.symbol}
                                onClick={() => {
                                    window.dispatchEvent(new CustomEvent('navigate-to-stock', { detail: { symbol: holding.symbol } }));
                                }}
                                className="p-3 hover:bg-slate-700/20 transition-colors cursor-pointer"
                            >
                                <div className="flex items-center justify-between">
                                    <div>
                                        <div className="text-sm font-medium">{holding.symbol}</div>
                                        <div className="text-[10px] text-muted">
                                            {holding.quantity} shares @ ₹{holding.avgPrice.toFixed(2)}
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-mono">
                                            ₹{holding.currentValue?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                                        </div>
                                        <div className={clsx(
                                            "text-xs font-mono",
                                            (holding.pnl || 0) >= 0 ? 'text-success' : 'text-danger'
                                        )}>
                                            {(holding.pnl || 0) >= 0 ? '+' : ''}{holding.pnlPercent}%
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
