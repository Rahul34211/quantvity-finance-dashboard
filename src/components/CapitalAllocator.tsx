import { ShieldCheck, PieChart, Calculator, TrendingUp, AlertTriangle } from 'lucide-react';
import { clsx } from 'clsx';
import { useMarketData } from '../context/MarketDataContext';
import { getFundamentals, getFinancials, getMasterAnalysis } from '../services/apiService';
import { useEffect, useState, memo } from 'react';



// ----------------------------------------------------------------------
// 1. Punch Card Portfolio (The 20-Slot Rule)
// ----------------------------------------------------------------------
function PunchCardPortfolio() {
    // Mock functionality for the 20 slots
    const totalSlots = 20;
    const currentHoldings = [
        { symbol: 'AAPL', allocation: 45 },
        { symbol: 'BAC', allocation: 15 },
        { symbol: 'AXP', allocation: 10 },
        { symbol: 'KO', allocation: 8 },
        { symbol: 'CVX', allocation: 6 },
    ];

    const filledSlots = currentHoldings.length;
    // Calculate slots visually - roughly mapping allocation % to slots could be complex, 
    // but Buffett meant 20 *decisions*. Let's visualize it as 20 decision tickets.

    return (
        <div className="bg-[#fcfaf2] text-[#2c2c2c] p-6 rounded-sm shadow-md border border-[#e2e0d4] font-serif">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-[#1a1a1a] flex items-center gap-2">
                        <PieChart className="w-6 h-6 text-[#8b0000]" />
                        The Punch Card
                    </h2>
                    <p className="text-sm text-[#4a4a4a] italic mt-1">
                        "I could improve your ultimate financial welfare by giving you a ticket with only 20 punches in it."
                    </p>
                </div>
                <div className="text-right">
                    <div className="text-4xl font-bold text-[#8b0000]">{totalSlots - filledSlots}</div>
                    <div className="text-xs uppercase tracking-widest text-[#4a4a4a]">Punches Left</div>
                </div>
            </div>

            <div className="grid grid-cols-5 gap-3">
                {Array.from({ length: totalSlots }).map((_, i) => {
                    const holding = currentHoldings[i];
                    return (
                        <div
                            key={i}
                            className={clsx(
                                "aspect-[3/4] border-2 rounded-lg flex flex-col items-center justify-center p-2 transition-all relative overflow-hidden",
                                holding
                                    ? "border-[#1a1a1a] bg-[#f0eee4]"
                                    : "border-dashed border-[#d1d1d1] opacity-60"
                            )}
                        >
                            {holding ? (
                                <>
                                    <div className="w-full h-1 bg-[#8b0000] absolute top-0 left-0" />
                                    <span className="text-xl font-bold font-sans">{holding.symbol}</span>
                                    <span className="text-xs text-[#555] font-mono">{holding.allocation}%</span>
                                </>
                            ) : (
                                <span className="text-2xl text-[#d1d1d1] font-serif font-bold italic">{i + 1}</span>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// 2. Moat Inspector (ROIC & Consistency)
// ----------------------------------------------------------------------
function MoatInspector({ symbol, data, analysis }: { symbol: string, data?: any, analysis?: any }) {
    // Priority: Real backend analysis -> passed data -> mock data
    const buffettScore = analysis?.strategies?.buffett?.score;
    const roicData = data?.roicHistory || [12, 15, 14, 18, 22, 24, 25, 23, 26, 28]; // 10 years
    const avgRoic = roicData.reduce((a: number, b: number) => a + b, 0) / roicData.length;

    // Determine moat status from backend or ROIC average
    const isWideMoat = analysis?.strategies?.buffett?.signal === 'STRONG BUY' ||
        (buffettScore && buffettScore > 75) ||
        (avgRoic > 15 && roicData[roicData.length - 1] > 15);

    const reasons = analysis?.strategies?.buffett?.topReason ? [analysis.strategies.buffett.topReason] : (data?.reasons || []);


    return (
        <div className="bg-white p-6 rounded-sm shadow-sm border border-slate-200">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                    <ShieldCheck className={clsx("w-5 h-5", isWideMoat ? "text-emerald-600" : "text-yellow-500")} />
                    Moat Analysis: {symbol}
                </h3>
                <span className={clsx(
                    "px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full",
                    isWideMoat ? "bg-emerald-100 text-emerald-800" : "bg-yellow-100 text-yellow-800"
                )}>
                    {isWideMoat ? "Wide Moat" : "Narrow Moat"}
                </span>
            </div>

            <div className="grid grid-cols-2 gap-8">
                <div>
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-2">10-Year ROIC Trend</p>
                    <div className="flex items-end gap-1 h-32 border-b border-slate-200 pb-1">
                        {roicData.map((val: number, i: number) => (
                            <div key={i} className="flex-1 flex flex-col justify-end group relative">
                                <div
                                    className="bg-slate-800 w-full rounded-t-sm transition-all group-hover:bg-[#8b0000]"
                                    style={{ height: `${val * 3}%` }}
                                />
                                <span className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 text-[10px] bg-slate-900 text-white px-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                                    {val}%
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-between mt-2 text-[10px] text-slate-400">
                        <span>2015</span>
                        <span>{new Date().getFullYear()}</span>
                    </div>
                </div>

                <div className="space-y-4">
                    <div>
                        <span className="text-sm text-slate-500 block">Average ROIC (10y)</span>
                        <span className="text-2xl font-bold font-mono text-slate-800">{avgRoic.toFixed(1)}%</span>
                    </div>
                    <div>
                        <span className="text-sm text-slate-500 block">Gross Margin Consistency</span>
                        <div className="flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-emerald-500" />
                            <span className="text-lg font-bold text-slate-800">{analysis?.strategies?.buffett?.topReason ? 'Consistent' : (data?.marginTrend || 'Expanding')}</span>
                        </div>
                    </div>
                </div>
            </div>
            {reasons.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">Buffett Logic</p>
                    <p className="text-sm text-slate-700 italic">"{reasons[0]}"</p>
                </div>
            )}
        </div>
    );
}


// ----------------------------------------------------------------------
// 3. Owner Earnings Calculator
// ----------------------------------------------------------------------
function OwnerEarningsCalculator({ financials }: { financials?: any }) {
    const defaultFin = { netIncome: 100, depreciation: 20, capex: 25, workingCapital: 5 };
    const currentFin = financials?.lastYear || defaultFin;

    const [netIncome, setNetIncome] = useState(currentFin.netIncome);
    const [depreciation, setDepreciation] = useState(currentFin.depreciation);
    const [capex, setCapex] = useState(currentFin.capex);
    const [workingCapital, setWorkingCapital] = useState(currentFin.workingCapital);

    // Update if financials change
    useEffect(() => {
        if (financials?.lastYear) {
            setNetIncome(financials.lastYear.netIncome);
            setDepreciation(financials.lastYear.depreciation);
            setCapex(financials.lastYear.capex);
            setWorkingCapital(financials.lastYear.workingCapital);
        }
    }, [financials]);

    const ownerEarnings = netIncome + depreciation - capex - workingCapital;

    return (
        <div className="bg-slate-50 p-6 rounded-sm border border-slate-200">
            <div className="flex items-center gap-2 mb-4">
                <Calculator className="w-5 h-5 text-slate-600" />
                <h3 className="text-lg font-bold text-slate-800">Owner Earnings Calculator</h3>
            </div>

            <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                    <label className="text-slate-600">Net Income</label>
                    <input
                        type="number"
                        value={netIncome}
                        onChange={(e) => setNetIncome(Number(e.target.value))}
                        className="w-24 px-2 py-1 text-right border border-slate-300 rounded font-mono"
                    />
                </div>
                <div className="flex justify-between items-center text-sm">
                    <label className="text-slate-600">+ Depreciation & Amort.</label>
                    <input
                        type="number"
                        value={depreciation}
                        onChange={(e) => setDepreciation(Number(e.target.value))}
                        className="w-24 px-2 py-1 text-right border border-slate-300 rounded font-mono"
                    />
                </div>
                <div className="flex justify-between items-center text-sm">
                    <label className="text-slate-600">- Capital Expenditures</label>
                    <input
                        type="number"
                        value={capex}
                        onChange={(e) => setCapex(Number(e.target.value))}
                        className="w-24 px-2 py-1 text-right border border-slate-300 rounded font-mono text-rose-600"
                    />
                </div>
                <div className="flex justify-between items-center text-sm">
                    <label className="text-slate-600">- Δ Working Capital</label>
                    <input
                        type="number"
                        value={workingCapital}
                        onChange={(e) => setWorkingCapital(Number(e.target.value))}
                        className="w-24 px-2 py-1 text-right border border-slate-300 rounded font-mono text-rose-600"
                    />
                </div>
                <div className="border-t border-slate-300 pt-3 flex justify-between items-center">
                    <span className="font-bold text-slate-800">Owner Earnings</span>
                    <span className="font-bold font-mono text-xl text-[#0d0f17]">${ownerEarnings}</span>
                </div>
            </div>

            <div className="mt-4 p-3 bg-blue-50 text-blue-800 text-xs rounded border border-blue-100 flex gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <p>Buffett considers this the "true" earnings figure, ignoring non-cash charges but respecting real maintenance costs.</p>
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// Main Container
// ----------------------------------------------------------------------
export const CapitalAllocator = memo(function CapitalAllocator() {
    const { getSelectedStock } = useMarketData();
    const stock = getSelectedStock() || { symbol: 'AAPL' };
    const [fundamentals, setFundamentals] = useState<any>(null);
    const [financials, setFinancials] = useState<any>(null);
    const [analysis, setAnalysis] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);

        const fetchData = async () => {
            try {
                const [fundData, finData, masterData] = await Promise.all([
                    getFundamentals(stock.symbol),
                    getFinancials(stock.symbol),
                    getMasterAnalysis(stock.symbol)
                ]);
                if (isMounted) {
                    setFundamentals(fundData);
                    setFinancials(finData);
                    setAnalysis(masterData);
                }
            } catch (error) {
                console.error("Failed to fetch allocator data:", error);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchData();
        return () => { isMounted = false; };
    }, [stock.symbol]);


    return (
        <div className="h-full w-full bg-[#f4f4f4] text-slate-900 overflow-y-auto font-sans">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-8 py-6">
                <div className="max-w-6xl mx-auto flex justify-between items-end">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Capital Allocation Desk</h1>
                        <p className="text-slate-500 mt-1">Fundamental Analysis & Long-Term Holding</p>
                    </div>
                    {loading && <div className="animate-pulse text-xs text-primary font-bold">LOADING BUSINESS DATA...</div>}
                    <div className="text-right">
                        <div className="text-sm text-slate-400 uppercase tracking-widest mb-1">Analyzing</div>
                        <div className="text-2xl font-bold font-serif text-[#8b0000]">{stock.symbol}</div>
                    </div>
                </div>
            </div>

            {/* Content Grid */}
            <div className="max-w-6xl mx-auto p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-8">
                    <MoatInspector symbol={stock.symbol} data={fundamentals} analysis={analysis} />
                    <OwnerEarningsCalculator financials={financials} />
                </div>
                <div>
                    <PunchCardPortfolio />
                </div>
            </div>
        </div>
    );
});
