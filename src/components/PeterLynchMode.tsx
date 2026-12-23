import { useState, useEffect, memo } from 'react';
import { BookOpen, CheckCircle2, XCircle, HelpingHand, Info, TrendingUp, DollarSign, Users, Briefcase } from 'lucide-react';
import { useMarketData } from '../context/MarketDataContext';
import { getMasterAnalysis, getFundamentals } from '../services/apiService';

// ----------------------------------------------------------------------
// 1. Lynch Category Card
// ----------------------------------------------------------------------
function CategoryCard({ category, description, icon: Icon }: { category: string, description: string, icon: any }) {
    return (
        <div className="bg-[#fff9e6] border-2 border-[#e6d5a7] rounded-xl p-6 shadow-sm transform -rotate-1 hover:rotate-0 transition-transform relative">
            <div className="absolute -top-3 -left-3 bg-[#d4a017] text-white p-2 rounded-lg shadow-md">
                <Icon size={20} />
            </div>
            <h3 className="text-xl font-bold text-[#5c4033] mb-2 font-serif">{category}</h3>
            <p className="text-sm text-[#8b5a2b] italic">{description}</p>
            <div className="absolute bottom-2 right-2 opacity-10">
                <Icon size={64} />
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// 2. Handwriting-style Checklist
// ----------------------------------------------------------------------
function ChecklistItem({ label, value, passed, detail }: { label: string, value: string, passed: boolean, detail: string }) {
    return (
        <div className="flex items-start gap-3 py-3 border-b border-[#e6d5a7]/50 group">
            <div className="mt-1">
                {passed ? <CheckCircle2 className="text-emerald-600" size={20} /> : <XCircle className="text-rose-500" size={20} />}
            </div>
            <div className="flex-1">
                <div className="flex justify-between items-center mb-1">
                    <span className="font-medium text-[#5c4033]">{label}</span>
                    <span className="font-mono text-sm font-bold bg-[#fdf5e6] px-2 py-0.5 rounded">{value}</span>
                </div>
                <p className="text-xs text-[#8b5a2b] opacity-0 group-hover:opacity-100 transition-opacity">
                    {detail}
                </p>
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// 3. The "Story" Note
// ----------------------------------------------------------------------
function StoryNote({ category, name }: { category: string, name: string }) {
    const stories: Record<string, string> = {
        'Fast Grower': "The real big winners. Lynch looks for 20-25% annual growth. If the story is still intact and the PEG is reasonable, it's a hold or buy.",
        'Stalwart': "Quality companies with steady 10-12% growth. Good during recessions. Buy when cheap, sell when they reach a 30-50% gain.",
        'Slow Grower': "Usually large, old companies. They pay a good dividend. You aren't here for the price appreciation.",
        'Asset Play': "Companies sitting on something valuable that Wall Street has overlooked—cash, real estate, or patents.",
        'Turnaround': "Companies that are 'no-growth' or in trouble, but have a chance to recover. High risk, high reward.",
        'Cyclical': "Automobiles, airlines, steel. Timing is everything. Sell when margins are peak, buy when things look bleak."
    };

    return (
        <div className="bg-white/80 backdrop-blur-sm p-6 border border-[#e6d5a7] rounded-sm shadow-inner font-serif italic text-lg text-[#5c4033] leading-relaxed relative">
            <div className="absolute top-0 right-0 w-8 h-8 bg-[#e6d5a7] clip-path-triangle-tr" />
            "{stories[category] || "Every stock has a story. Find out why they're making money and why it should continue."}"
            <div className="mt-4 text-right font-sans text-xs font-bold uppercase tracking-widest text-[#d4a017]">
                — The Lynch Perspective on {name}
            </div>
        </div>
    );
}

// ----------------------------------------------------------------------
// Main Peter Lynch Mode Component
// ----------------------------------------------------------------------
export const PeterLynchMode = memo(function PeterLynchMode() {
    const { getSelectedStock } = useMarketData();
    const stock = getSelectedStock() || { symbol: 'AAPL', name: 'Apple Inc.' };
    const [analysis, setAnalysis] = useState<any>(null);
    const [fundamentals, setFundamentals] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);

        const fetchData = async () => {
            try {
                const [masterData, fundData] = await Promise.all([
                    getMasterAnalysis(stock.symbol),
                    getFundamentals(stock.symbol)
                ]);
                if (isMounted) {
                    setAnalysis(masterData);
                    setFundamentals(fundData);
                }
            } catch (error) {
                console.error("Lynch Mode data fetch failed:", error);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchData();
        return () => { isMounted = false; };
    }, [stock.symbol]);

    const lynchData = analysis?.strategies?.peterLynch || {};
    const ratios = fundamentals?.ratios || {};
    const category = lynchData.category || 'Stalwart';

    const peg = ratios.peRatio && (ratios.profitCAGR5Y || ratios.profitCAGR10Y)
        ? (ratios.peRatio / (ratios.profitCAGR5Y || ratios.profitCAGR10Y)).toFixed(2)
        : 'N/A';

    const categories: Record<string, { desc: string, icon: any }> = {
        'Fast Grower': { desc: 'Aggressive growth at 20-25% p.a.', icon: TrendingUp },
        'Stalwart': { desc: 'Steady compounders (10-15% growth)', icon: Briefcase },
        'Slow Grower': { desc: 'Mature companies with high dividends', icon: DollarSign },
        'Asset Play': { desc: 'Hidden value in balance sheet', icon: Info },
        'Turnaround': { desc: 'Recovery play from temporary trouble', icon: HelpingHand },
        'Cyclical': { desc: 'Profit follows business cycles', icon: Users }
    };

    const activeCat = categories[category] || categories['Stalwart'];

    return (
        <div className="h-full w-full bg-[#fdfaf0] text-[#5c4033] overflow-y-auto animate-in fade-in duration-500">
            {/* Header / Journal Cover */}
            <div className="bg-[#5c4033] text-[#fdfaf0] px-8 py-10 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16" />
                <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <BookOpen className="text-[#d4a017]" size={32} />
                            <h1 className="text-4xl font-bold tracking-tight font-serif">Magellan Desk</h1>
                        </div>
                        <p className="text-[#e6d5a7] font-medium tracking-wide uppercase text-sm">One Up On Wall Street • Fundamental Journal</p>
                    </div>
                    <div className="bg-white/10 backdrop-blur-md px-6 py-4 rounded-lg border border-white/20 text-center md:text-left">
                        <span className="text-xs uppercase opacity-70 block mb-1">Evaluating Entry</span>
                        <span className="text-3xl font-bold font-mono">{stock.symbol}</span>
                    </div>
                </div>
            </div>

            {/* Notebook Content */}
            <div className="max-w-6xl mx-auto p-8 grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: Categorization */}
                <div className="space-y-8">
                    <CategoryCard
                        category={category}
                        description={activeCat.desc}
                        icon={activeCat.icon}
                    />

                    <div className="bg-white p-6 border-b-4 border-r-4 border-[#e6d5a7] rounded shadow-sm">
                        <h4 className="text-xs font-bold text-[#d4a017] uppercase tracking-[0.2em] mb-4">Investment Checklist</h4>
                        <ChecklistItem
                            label="PEG Ratio < 1"
                            value={peg}
                            passed={parseFloat(peg) < 1.1}
                            detail="Is the price reasonable relative to growth?"
                        />
                        <ChecklistItem
                            label="Debt/Equity"
                            value={(ratios.debtToEquity || 0).toFixed(2)}
                            passed={(ratios.debtToEquity || 0) < 0.5}
                            detail="Does the company have a clean balance sheet?"
                        />
                        <ChecklistItem
                            label="Earnings Growth"
                            value={`${(ratios.profitCAGR5Y || 10).toFixed(1)}%`}
                            passed={(ratios.profitCAGR5Y || 10) > 10}
                            detail="Is there a consistent history of growing profits?"
                        />
                        <ChecklistItem
                            label="Net Margin"
                            value={`${(ratios.netProfitMargin || 0).toFixed(1)}%`}
                            passed={(ratios.netProfitMargin || 0) > 10}
                            detail="Does the company have good pricing power?"
                        />
                    </div>
                </div>

                {/* Right Column: The Story & Detailed Analysis */}
                <div className="lg:col-span-2 space-y-8">
                    <StoryNote category={category} name={stock.name || stock.symbol} />

                    <div className="bg-white p-8 border border-[#e6d5a7] rounded shadow-sm relative overflow-hidden">
                        {/* Fake Notebook Holes */}
                        <div className="absolute left-0 top-0 bottom-0 w-8 bg-[#f5f5f5] flex flex-col justify-around py-4">
                            {Array.from({ length: 12 }).map((_, i) => (
                                <div key={i} className="w-4 h-4 rounded-full bg-slate-200 ml-2 shadow-inner" />
                            ))}
                        </div>

                        <div className="ml-8">
                            <h3 className="text-2xl font-bold mb-6 font-serif border-b-2 border-[#5c4033] pb-2">Magellan Field Notes</h3>

                            <div className="space-y-6">
                                {loading ? (
                                    <div className="animate-pulse space-y-4">
                                        <div className="h-4 bg-slate-100 w-3/4 rounded" />
                                        <div className="h-4 bg-slate-100 w-1/2 rounded" />
                                        <div className="h-4 bg-slate-100 w-2/3 rounded" />
                                    </div>
                                ) : (
                                    <>
                                        <div>
                                            <p className="font-bold text-sm uppercase text-[#d4a017] mb-1">Executive Summary</p>
                                            <p className="text-lg leading-relaxed text-[#5c4033]">
                                                {analysis?.consensus?.keyInsights?.[0] || `Analyzing ${stock.symbol} as a potential long-term play.`}
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                                            <div className="p-4 bg-emerald-50 rounded border-l-4 border-emerald-500">
                                                <p className="text-xs font-bold text-emerald-800 uppercase mb-2">The "Plus" Side</p>
                                                <ul className="text-sm space-y-2 text-emerald-900 italic">
                                                    {analysis?.consensus?.keyInsights?.slice(0, 3).map((insight: string, i: number) => (
                                                        <li key={i}>• {insight}</li>
                                                    )) || <li>• Strong fundamental foundations</li>}
                                                </ul>
                                            </div>
                                            <div className="p-4 bg-[#fdfaf0] rounded border border-[#e6d5a7] relative">
                                                <p className="text-xs font-bold text-[#d4a017] uppercase mb-2">Lynch Verdict</p>
                                                <div className="text-3xl font-black text-[#5c4033] font-serif">
                                                    {lynchData.recommendation || 'INVESTIGATE'}
                                                </div>
                                                <p className="text-xs mt-2 text-[#8b5a2b]">Confidence: {lynchData.score || 50}/100</p>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Fun Footer CTA */}
                    <div className="flex items-center justify-center p-6 border-2 border-dashed border-[#e6d5a7] rounded-xl text-[#8b5a2b]">
                        <p className="text-sm font-medium italic">"Go for a business that any idiot can run—because sooner or later, any idiot is going to run it."</p>
                    </div>
                </div>
            </div>
        </div>
    );
});
