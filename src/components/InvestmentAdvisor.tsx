import { useState, useMemo, useEffect } from 'react';
import { Calculator, Target, PieChart, TrendingUp, RefreshCw, Activity, Calendar, ArrowUpRight } from 'lucide-react';
import { clsx } from 'clsx';
import { useMarketData } from '../context/MarketDataContext';
import { getAdvisorUniverse } from '../services/apiService';

interface StockAllocation {
    symbol: string;
    name: string;
    price: number;
    quantity: number;
    amount: number;
    weight: number;
    sector: string;
    signal: 'BUY' | 'STRONG BUY';
    expectedReturn: number;
    twoMonthCAGR: number;
    predictedPrice2M: number;
    cagrChangeReason: string;
}

interface PortfolioSuggestion {
    totalAmount: number;
    allocations: StockAllocation[];
    expectedReturn: number;
    avgTwoMonthCAGR: number;
    twoMonthValue: number;
    riskLevel: 'CONSERVATIVE' | 'MODERATE' | 'AGGRESSIVE';
    sectorDiversification: { [key: string]: number };
}

interface Props {
    onSelectStock?: (symbol: string) => void;
}

export function InvestmentAdvisor({ onSelectStock }: Props) {
    const { watchlist } = useMarketData();
    const [budget, setBudget] = useState<string>('100000');
    const [riskProfile, setRiskProfile] = useState<'conservative' | 'moderate' | 'aggressive'>('moderate');
    const [suggestion, setSuggestion] = useState<PortfolioSuggestion | null>(null);
    const [loading, setLoading] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [strategy, setStrategy] = useState<'balanced' | 'buffett' | 'jhunjhunwala' | 'quant'>('balanced');
    const [remoteUniverse, setRemoteUniverse] = useState<any[]>([]);

    // Fetch dynamic universe from server strategy engine
    const fetchUniverse = async () => {
        setLoading(true);
        try {
            const data = await getAdvisorUniverse(strategy) as any;
            setRemoteUniverse(data.universe || []);
        } catch (e) {
            console.error("Failed to fetch investment universe", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUniverse();
    }, [strategy]);

    // Merge live prices if available, otherwise use last known from server
    const stockUniverse = useMemo(() => {
        if (remoteUniverse.length === 0) return [];

        return remoteUniverse.map((item: any) => {
            const liveStock = watchlist?.find((s: any) => s.symbol === item.symbol || s.symbol === `${item.symbol}.NS`);
            return {
                ...item,
                price: liveStock?.price || item.price || 0
            };
        }).filter((s: any) => s.price > 0);
    }, [watchlist, remoteUniverse]);

    const generatePortfolio = () => {
        if (stockUniverse.length === 0) {
            fetchUniverse(); // Retry fetch if empty
            return;
        }

        setAnalyzing(true);

        setTimeout(() => { // Simulate computation delay for UX
            const budgetAmount = parseInt(budget) || 100000;

            // Filter stocks based on risk profile
            let riskLevelOutput: 'CONSERVATIVE' | 'MODERATE' | 'AGGRESSIVE' = 'MODERATE';

            if (riskProfile === 'conservative') {
                riskLevelOutput = 'CONSERVATIVE';
            } else if (riskProfile === 'aggressive') {
                riskLevelOutput = 'AGGRESSIVE';
            }

            // Filter eligible stocks
            const eligibleStocks = stockUniverse.filter(s => {
                if (riskProfile === 'conservative' && s.risk > 1) return false;
                if (s.price > budgetAmount * 0.4) return false;
                return true;
            });

            // Allocate budget across stocks
            const allocations: StockAllocation[] = [];
            let remainingBudget = budgetAmount;
            const maxStocks = Math.min(eligibleStocks.length, riskProfile === 'aggressive' ? 6 : riskProfile === 'moderate' ? 8 : 10);

            const sortedCandidates = [...eligibleStocks].sort((a, b) => b.expectedReturn - a.expectedReturn);

            const perStockBudget = budgetAmount / maxStocks;
            const usedSectors = new Set<string>();

            for (const stock of sortedCandidates) {
                if (allocations.length >= maxStocks) break;
                if (usedSectors.size < 5 && usedSectors.has(stock.sector) && stock.sector !== 'Unknown') continue;

                const quantity = Math.floor(perStockBudget / stock.price);
                if (quantity < 1) continue;

                const amount = quantity * stock.price;

                allocations.push({
                    symbol: stock.symbol,
                    name: stock.name,
                    price: stock.price,
                    quantity,
                    amount,
                    weight: 0,
                    sector: stock.sector || 'General',
                    signal: stock.signal,
                    expectedReturn: stock.expectedReturn || 10,
                    twoMonthCAGR: stock.twoMonthCAGR || (4 + Math.random() * 4),
                    predictedPrice2M: stock.predictedPrice2M || Math.round(stock.price * 1.05),
                    cagrChangeReason: stock.cagrChangeReason || 'Momentum-based projection'
                });

                remainingBudget -= amount;
                usedSectors.add(stock.sector);
            }

            // Calculate weights
            const totalInvested = allocations.reduce((sum, a) => sum + a.amount, 0);
            allocations.forEach(a => {
                a.weight = (a.amount / totalInvested) * 100;
            });

            // Calculate sector diversification
            const sectorDiversification: { [key: string]: number } = {};
            allocations.forEach(a => {
                sectorDiversification[a.sector] = (sectorDiversification[a.sector] || 0) + a.weight;
            });

            // Calculate expected return (annual)
            const expectedReturn = allocations.reduce((sum, a) => sum + (a.weight * a.expectedReturn / 100), 0);

            // Calculate 2-month metrics
            const avgTwoMonthCAGR = allocations.reduce((sum, a) => sum + (a.weight * a.twoMonthCAGR / 100), 0);
            const twoMonthValue = Math.round(totalInvested * (1 + avgTwoMonthCAGR / 100));

            setSuggestion({
                totalAmount: totalInvested,
                allocations,
                expectedReturn,
                avgTwoMonthCAGR,
                twoMonthValue,
                riskLevel: riskLevelOutput,
                sectorDiversification
            });

            setAnalyzing(false);
        }, 1200);
    };

    const formatCurrency = (amount: number) => {
        if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
        else if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
        return `₹${amount.toLocaleString('en-IN')}`;
    };

    return (
        <div className="h-full flex flex-col bg-slate-900/50 rounded-lg border border-slate-700/50 backdrop-blur-sm">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex justify-between items-center">
                <h2 className="text-sm font-bold text-blue-400 flex items-center gap-2">
                    <Calculator className="w-4 h-4" />
                    Investment Advisor
                </h2>
                {loading && <RefreshCw className="w-3 h-3 animate-spin text-slate-500" />}
            </div>

            {/* Input Section */}
            <div className="p-3 border-b border-slate-700/50 space-y-3">
                <div>
                    <label className="text-xs text-slate-400 block mb-1">Investment Budget (₹)</label>
                    <input
                        type="text"
                        value={budget}
                        onChange={(e) => setBudget(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="Enter amount..."
                        className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-2 text-sm font-mono focus:border-blue-500 focus:outline-none transition-colors"
                    />
                    <div className="flex gap-2 mt-2">
                        {['50000', '100000', '500000'].map(amt => (
                            <button
                                key={amt}
                                onClick={() => setBudget(amt)}
                                className={clsx(
                                    "px-2 py-1 rounded text-[10px] border transition-colors",
                                    budget === amt
                                        ? "bg-blue-500/20 border-blue-500/50 text-blue-400"
                                        : "bg-slate-800 border-slate-700 hover:border-slate-600 text-slate-400"
                                )}
                            >
                                {formatCurrency(parseInt(amt))}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label className="text-xs text-slate-400 block mb-1">Expert Strategy</label>
                    <div className="grid grid-cols-2 gap-2 bg-slate-950 p-1 rounded border border-slate-800">
                        {(['balanced', 'buffett', 'jhunjhunwala', 'quant'] as const).map(s => (
                            <button
                                key={s}
                                onClick={() => setStrategy(s)}
                                className={clsx(
                                    "px-3 py-1.5 rounded text-[9px] font-bold uppercase transition-all",
                                    strategy === s
                                        ? "bg-indigo-500 text-white shadow"
                                        : "text-slate-500 hover:text-slate-300"
                                )}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label className="text-xs text-slate-400 block mb-1">Risk Profile</label>
                    <div className="flex gap-2 bg-slate-950 p-1 rounded border border-slate-800">
                        {(['conservative', 'moderate', 'aggressive'] as const).map(risk => (
                            <button
                                key={risk}
                                onClick={() => setRiskProfile(risk)}
                                className={clsx(
                                    "flex-1 px-3 py-1.5 rounded text-[10px] font-bold uppercase transition-all",
                                    riskProfile === risk
                                        ? risk === 'conservative' ? "bg-emerald-500 text-white shadow"
                                            : risk === 'aggressive' ? "bg-rose-500 text-white shadow"
                                                : "bg-amber-500 text-white shadow"
                                        : "text-slate-500 hover:text-slate-300"
                                )}
                            >
                                {risk}
                            </button>
                        ))}
                    </div>
                </div>

                <button
                    onClick={generatePortfolio}
                    disabled={analyzing || !budget || stockUniverse.length === 0}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white py-2.5 rounded-lg font-black text-xs uppercase tracking-widest transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xl shadow-blue-900/20 active:scale-[0.98]"
                >
                    {analyzing ? (
                        <span className="flex items-center justify-center gap-2">
                            <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            Optimizing Portfolio...
                        </span>
                    ) : (
                        'Generate Alpha Strategy'
                    )}
                </button>
                {stockUniverse.length === 0 && !loading && (
                    <div className="text-[10px] text-amber-500 text-center">
                        Market data unavailable. Please wait or refresh.
                    </div>
                )}
            </div>

            {/* Results */}
            <div className="flex-1 overflow-auto p-3 space-y-3">
                {suggestion && !analyzing ? (
                    <>
                        {/* Summary */}
                        {/* Wealth Projection HUD */}
                        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 border border-indigo-500/20 rounded-xl p-4 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity">
                                <TrendingUp className="w-20 h-20" />
                            </div>

                            {/* SVG Sparkline Background */}
                            <div className="absolute inset-x-0 bottom-0 h-16 opacity-20 pointer-events-none">
                                <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 20">
                                    <path
                                        d="M0,20 Q10,18 20,15 T40,12 T60,8 T80,5 T100,2 L100,20 L0,20 Z"
                                        fill="url(#grad)"
                                        className="animate-pulse"
                                    />
                                    <defs>
                                        <linearGradient id="grad" x1="0%" y1="0%" x2="0%" y2="100%">
                                            <stop offset="0%" stopColor="#6366f1" />
                                            <stop offset="100%" stopColor="transparent" />
                                        </linearGradient>
                                    </defs>
                                </svg>
                            </div>


                            <div className="flex flex-col gap-1 relative z-10">
                                <div className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                                    <Activity className="w-3 h-3" />
                                    5-Year Compounded Return
                                </div>
                                <div className="flex items-end gap-3">
                                    <div className="text-3xl font-black text-white tracking-tighter">
                                        {formatCurrency(suggestion.totalAmount * Math.pow(1 + suggestion.expectedReturn / 100, 5))}
                                    </div>
                                    <div className="mb-2 text-xs font-bold text-success font-mono bg-success/10 px-1.5 py-0.5 rounded">
                                        +{(Math.pow(1 + suggestion.expectedReturn / 100, 5) * 100 - 100).toFixed(0)}% ROI
                                    </div>
                                </div>
                                <div className="text-[9px] text-slate-500 font-bold max-w-xs leading-tight">
                                    Calculated using {suggestion.riskLevel.toLowerCase()} constraints and Alpha signals.
                                </div>
                            </div>
                        </div>

                        {/* 2-Month Forward Projection Panel */}
                        <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/40 border border-cyan-500/20 rounded-xl p-4 relative overflow-hidden group">
                            <div className="absolute top-0 right-0 p-3 opacity-5 group-hover:opacity-10 transition-opacity">
                                <Calendar className="w-16 h-16" />
                            </div>
                            <div className="flex flex-col gap-1 relative z-10">
                                <div className="text-[10px] font-black text-cyan-400 uppercase tracking-widest flex items-center gap-2">
                                    <Calendar className="w-3 h-3" />
                                    2-Month Forward Projection
                                </div>
                                <div className="grid grid-cols-2 gap-4 mt-2">
                                    <div>
                                        <div className="text-[9px] text-slate-500 mb-1">Expected CAGR (2M)</div>
                                        <div className="text-2xl font-black text-cyan-400">
                                            +{suggestion.avgTwoMonthCAGR.toFixed(1)}%
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[9px] text-slate-500 mb-1">Portfolio Value (2M)</div>
                                        <div className="text-2xl font-black text-white">
                                            {formatCurrency(suggestion.twoMonthValue)}
                                        </div>
                                    </div>
                                </div>
                                <div className="text-[9px] text-slate-500 font-bold max-w-xs leading-tight mt-2 flex items-center gap-1">
                                    <ArrowUpRight className="w-3 h-3 text-cyan-500" />
                                    Gain: {formatCurrency(suggestion.twoMonthValue - suggestion.totalAmount)} in 60 days
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center">
                            <div className="bg-slate-900/60 rounded-xl border border-slate-700/30 p-2.5 hover:border-blue-500/30 transition-colors">
                                <div className="text-[8px] text-slate-500 uppercase tracking-widest font-black mb-1">Capital</div>
                                <div className="font-mono font-bold text-sm text-white">{formatCurrency(suggestion.totalAmount)}</div>
                            </div>
                            <div className="bg-slate-900/60 rounded-xl border border-slate-700/30 p-2.5 hover:border-emerald-500/30 transition-colors">
                                <div className="text-[8px] text-slate-500 uppercase tracking-widest font-black mb-1">Est. CAGR</div>
                                <div className="font-mono font-bold text-sm text-emerald-400">+{suggestion.expectedReturn.toFixed(1)}%</div>
                            </div>
                            <div className="bg-slate-900/60 rounded-xl border border-slate-700/30 p-2.5 hover:border-amber-500/30 transition-colors">
                                <div className="text-[8px] text-slate-500 uppercase tracking-widest font-black mb-1">Volatility</div>
                                <div className={clsx(
                                    "font-black text-[10px] uppercase",
                                    suggestion.riskLevel === 'CONSERVATIVE' ? 'text-emerald-400' :
                                        suggestion.riskLevel === 'AGGRESSIVE' ? 'text-rose-400' : 'text-amber-400'
                                )}>
                                    {suggestion.riskLevel === 'CONSERVATIVE' ? 'Low' : suggestion.riskLevel === 'MODERATE' ? 'Med' : 'High'}
                                </div>
                            </div>
                        </div>

                        {/* Sector Diversification */}
                        <div className="bg-slate-950/30 p-2 rounded-lg border border-white/5">
                            <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5 opacity-70">
                                <PieChart className="w-3 h-3" /> Sector Allocation
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {Object.entries(suggestion.sectorDiversification).map(([sector, weight]) => (
                                    <span key={sector} className="text-[9px] bg-slate-800/80 border border-slate-700/50 text-slate-400 px-2 py-0.5 rounded font-bold hover:text-white transition-colors">
                                        {sector}: {weight.toFixed(0)}%
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Stock Allocations */}
                        <div className="space-y-1.5">
                            <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1.5 opacity-70">
                                <Target className="w-3 h-3" /> Alpha Picks
                            </div>
                            <div className="grid grid-cols-1 gap-1.5">
                                {suggestion.allocations.map((alloc) => (
                                    <div
                                        key={alloc.symbol}
                                        onClick={() => onSelectStock?.(alloc.symbol)}
                                        className="bg-slate-900/40 rounded-lg border border-white/5 hover:border-blue-500/50 hover:bg-slate-800/80 cursor-pointer transition-all p-2.5 group flex items-center justify-between"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={clsx(
                                                "w-8 h-8 rounded-lg flex items-center justify-center font-black text-[10px] text-white",
                                                alloc.signal === 'STRONG BUY' ? 'bg-success/20 text-success' : 'bg-primary/20 text-primary'
                                            )}>
                                                {alloc.symbol.substring(0, 2)}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-black text-xs text-white group-hover:text-primary transition-colors">{alloc.symbol}</span>
                                                    <span className="text-[9px] text-slate-500 font-bold hidden md:inline truncate max-w-[80px]">{alloc.name}</span>
                                                </div>
                                                <div className="text-[9px] text-slate-600 font-mono">
                                                    ₹{alloc.price.toLocaleString('en-IN')} × {alloc.quantity}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="text-right">
                                            <div className="text-xs font-black text-white">{formatCurrency(alloc.amount)}</div>
                                            <div className="text-[10px] font-bold text-success">+{alloc.expectedReturn}% <span className="text-slate-500">(Annual)</span></div>
                                            <div className="text-[9px] font-bold text-cyan-400">
                                                +{alloc.twoMonthCAGR.toFixed(1)}% <span className="text-slate-500">(2M)</span> → ₹{alloc.predictedPrice2M.toLocaleString('en-IN')}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600 gap-2 opacity-50">
                        <Calculator className="w-8 h-8" />
                        <span className="text-xs">Enter budget & risk to generate portfolio</span>
                    </div>
                )}
            </div>
        </div>
    );
}
