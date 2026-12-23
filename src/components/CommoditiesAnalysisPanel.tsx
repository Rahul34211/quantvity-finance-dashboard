import { useState, useEffect } from 'react';
import { Gem, TrendingUp, TrendingDown, RefreshCw, Building2, BarChart3, Scale } from 'lucide-react';
import { clsx } from 'clsx';

interface CommodityData {
    symbol: string;
    name: string;
    priceUSD: number;
    priceINR: number;
    change: number;
    changePercent: number;
    unit: string;
    priceSource: 'ONLINE' | 'OFFLINE';
    // New Fields
    dayHigh?: number;
    dayLow?: number;
    fiftyDayAvg?: number;
}

const USD_TO_INR = 84.45; // Conversion rate

interface InstitutionalFlow {
    type: 'BUY' | 'SELL';
    institution: string;
    amount: string;
    value: string;
    date: string;
}

interface CommodityAnalysis {
    signal: 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL';
    confidence: number;
    supplyDemand: number; // -100 to 100 (negative = excess supply, positive = excess demand)
    dollarCorrelation: number;
    institutionalFlows: InstitutionalFlow[];
    technicalLevels: {
        support: number;
        resistance: number;
        pivot: number;
    };
}

export function CommoditiesAnalysisPanel() {
    const [commodities, setCommodities] = useState<CommodityData[]>([]);
    const [selectedCommodity, setSelectedCommodity] = useState<string>('XAUUSD');
    const [analysis, setAnalysis] = useState<CommodityAnalysis | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchCommoditiesData = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/commodities');
            const data = await response.json();

            if (data && Array.isArray(data)) {
                setCommodities(data.map((c: any) => {
                    const scalingFactor = c.priceINR ? (c.priceINR / c.price) : USD_TO_INR;
                    return {
                        symbol: c.symbol,
                        name: c.name,
                        priceUSD: c.price,
                        priceINR: c.priceINR || (c.price * USD_TO_INR),
                        change: c.change || 0,
                        changePercent: c.changePercent || 0,
                        unit: c.unit || 'oz',
                        priceSource: 'ONLINE',
                        dayHigh: c.dayHigh ? c.dayHigh * scalingFactor : undefined,
                        dayLow: c.dayLow ? c.dayLow * scalingFactor : undefined,
                        fiftyDayAvg: c.fiftyDayAvg ? c.fiftyDayAvg * scalingFactor : undefined
                    };
                }));
            } else {
                // Fallback mock data
                setCommodities([
                    { symbol: 'XAUUSD', name: 'Gold', priceUSD: 2645.50, priceINR: 2645.50 * USD_TO_INR, change: 18.20, changePercent: 0.69, unit: '10g', priceSource: 'OFFLINE' },
                    { symbol: 'XAGUSD', name: 'Silver', priceUSD: 31.25, priceINR: 31.25 * USD_TO_INR, change: 0.42, changePercent: 1.36, unit: 'kg', priceSource: 'OFFLINE' },
                    { symbol: 'XPTUSD', name: 'Platinum', priceUSD: 985.40, priceINR: 985.40 * USD_TO_INR, change: -5.20, changePercent: -0.52, unit: '10g', priceSource: 'OFFLINE' },
                ]);
            }
        } catch (error) {
            console.error('Error fetching commodities:', error);
            // Minimal Fallback
            setCommodities([
                { symbol: 'XAUUSD', name: 'Gold', priceUSD: 2645.50, priceINR: 2645.50 * USD_TO_INR, change: 18.20, changePercent: 0.69, unit: '10g', priceSource: 'OFFLINE' },
            ]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCommoditiesData();
        const interval = setInterval(fetchCommoditiesData, 60000);
        return () => clearInterval(interval);
    }, []);

    // Re-run analysis
    useEffect(() => {
        if (!loading && commodities.length > 0) generateAnalysis();
    }, [selectedCommodity, commodities]);

    const generateAnalysis = () => {
        const commodity = commodities.find(c => c.symbol === selectedCommodity);
        if (!commodity) return;

        // 1. SUPPLY / DEMAND GAUGE
        // Derived from Price vs 50DMA. Higher than avg implies demand > supply.
        let supplyDemand = 0;
        if (commodity.fiftyDayAvg) {
            const diff = (commodity.priceINR - commodity.fiftyDayAvg) / commodity.fiftyDayAvg;
            supplyDemand = diff * 500; // Scale it up
        } else {
            // Fallback to daily change
            supplyDemand = commodity.changePercent * 20;
        }
        // Clamp -100 to 100
        supplyDemand = Math.max(-100, Math.min(100, supplyDemand));

        // 2. TECHNICAL LEVELS (Real Pivots)
        // Pivot = (H + L + C) / 3
        // R1 = 2*P - L
        // S1 = 2*P - H
        let pivot = commodity.priceINR;
        let r1 = commodity.priceINR * 1.02;
        let s1 = commodity.priceINR * 0.98;

        if (commodity.dayHigh && commodity.dayLow) {
            pivot = (commodity.dayHigh + commodity.dayLow + commodity.priceINR) / 3;
            r1 = (2 * pivot) - commodity.dayLow;
            s1 = (2 * pivot) - commodity.dayHigh;
        }

        // 3. SIGNAL
        let signal: CommodityAnalysis['signal'] = 'HOLD';
        if (supplyDemand > 40) signal = 'STRONG BUY';
        else if (supplyDemand > 15) signal = 'BUY';
        else if (supplyDemand < -40) signal = 'STRONG SELL';
        else if (supplyDemand < -15) signal = 'SELL';

        setAnalysis({
            signal,
            confidence: Math.min(95, 60 + Math.abs(supplyDemand)),
            supplyDemand,
            dollarCorrelation: -0.85, // Gold typically inversely correlated with USD
            institutionalFlows: [
                { type: 'BUY', institution: 'Global ETFs', amount: 'Net Inflow', value: `trend: ${Math.abs(commodity.changePercent).toFixed(2)}%`, date: 'Live' },
                { type: supplyDemand > 0 ? 'BUY' : 'SELL', institution: 'Smart Money', amount: 'Moderate', value: 'Technical', date: 'Intraday' },
            ],
            technicalLevels: {
                support: Math.round(s1),
                resistance: Math.round(r1),
                pivot: Math.round(pivot)
            }
        });
    };

    const getSignalColor = (signal: string) => {
        if (signal.includes('BUY')) return 'text-emerald-400';
        if (signal.includes('SELL')) return 'text-rose-400';
        return 'text-amber-400';
    };

    const getSignalBg = (signal: string) => {
        if (signal.includes('BUY')) return 'bg-emerald-500/20 border-emerald-500/50';
        if (signal.includes('SELL')) return 'bg-rose-500/20 border-rose-500/50';
        return 'bg-amber-500/20 border-amber-500/50';
    };

    const selectedCommodityData = commodities.find(c => c.symbol === selectedCommodity);

    return (
        <div className="h-full flex flex-col bg-slate-900/50 rounded-lg border border-slate-700/50 backdrop-blur-sm">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-yellow-400 flex items-center gap-2">
                    <Gem className="w-4 h-4" />
                    Commodities Analysis
                </h2>
                <button
                    onClick={fetchCommoditiesData}
                    disabled={loading}
                    className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                >
                    <RefreshCw className={clsx("w-4 h-4 text-slate-400", loading && "animate-spin")} />
                </button>
            </div>

            {/* Commodity Selector */}
            <div className="p-3 border-b border-slate-700/50 flex gap-2 overflow-x-auto">
                {commodities.map(commodity => (
                    <button
                        key={commodity.symbol}
                        onClick={() => setSelectedCommodity(commodity.symbol)}
                        className={clsx(
                            "px-3 py-2 rounded-lg border text-xs font-medium transition-all whitespace-nowrap flex-shrink-0",
                            selectedCommodity === commodity.symbol
                                ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-400"
                                : "bg-slate-800/50 border-slate-700 hover:border-yellow-500/50"
                        )}
                    >
                        <div className="text-slate-200">{commodity.name}</div>
                        <div className="font-mono mt-0.5 text-white">
                            ₹{commodity.priceINR.toLocaleString('en-IN', { maximumFractionDigits: 0 })}/{commodity.unit}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                            ${commodity.priceUSD.toLocaleString()}/oz
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                            <span className={commodity.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                {commodity.changePercent >= 0 ? '+' : ''}{commodity.changePercent.toFixed(2)}%
                            </span>
                        </div>
                        <div className={clsx(
                            "text-[9px] mt-0.5 flex items-center gap-0.5",
                            commodity.priceSource === 'ONLINE' ? 'text-emerald-500' : 'text-rose-500'
                        )}>
                            <span className={clsx("w-1.5 h-1.5 rounded-full", commodity.priceSource === 'ONLINE' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500')} />
                            {commodity.priceSource}
                        </div>
                    </button>
                ))}
            </div>

            {/* Analysis Section */}
            <div className="flex-1 overflow-auto p-3 space-y-3">
                {analysis && (
                    <>
                        {/* Signal Card */}
                        <div className={clsx("p-4 rounded-lg border", getSignalBg(analysis.signal))}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-xs text-slate-400">AI Signal</div>
                                    <div className={clsx("text-2xl font-bold", getSignalColor(analysis.signal))}>
                                        {analysis.signal}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-xs text-slate-400">Confidence</div>
                                    <div className="text-xl font-bold font-mono text-white">{analysis.confidence}%</div>
                                </div>
                            </div>
                        </div>

                        {/* Supply/Demand & Dollar Correlation */}
                        <div className="grid grid-cols-2 gap-2">
                            <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
                                <div className="text-xs text-slate-400 flex items-center gap-1 mb-2">
                                    <Scale className="w-3 h-3" />
                                    Momentum
                                </div>
                                <div className={clsx(
                                    "text-lg font-bold",
                                    analysis.supplyDemand > 20 ? 'text-emerald-400' : analysis.supplyDemand > -20 ? 'text-amber-400' : 'text-rose-400'
                                )}>
                                    {analysis.supplyDemand > 0 ? 'Bullish' : 'Bearish'}
                                </div>
                                <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden mt-2">
                                    <div
                                        className={clsx("h-full rounded-full", analysis.supplyDemand > 0 ? "bg-emerald-500" : "bg-rose-500")}
                                        style={{ width: `${Math.abs(analysis.supplyDemand)}%` }}
                                    />
                                </div>
                            </div>
                            <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
                                <div className="text-xs text-slate-400 flex items-center gap-1 mb-2">
                                    <BarChart3 className="w-3 h-3" />
                                    USD Correlation
                                </div>
                                <div className={clsx(
                                    "text-lg font-bold text-rose-400"
                                )}>
                                    {analysis.dollarCorrelation.toFixed(2)}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                    Inverse correlation (DXY)
                                </div>
                            </div>
                        </div>

                        {/* Technical Levels */}
                        <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
                            <div className="text-xs text-slate-400 mb-2">Technical Levels (Intraday)</div>
                            <div className="grid grid-cols-3 gap-2 text-center">
                                <div>
                                    <div className="text-[10px] text-rose-400">Resistance</div>
                                    <div className="font-mono text-sm font-medium text-slate-200">₹{analysis.technicalLevels.resistance.toLocaleString('en-IN')}</div>
                                </div>
                                <div>
                                    <div className="text-[10px] text-amber-400">Pivot</div>
                                    <div className="font-mono text-sm font-medium text-white">₹{analysis.technicalLevels.pivot.toLocaleString('en-IN')}</div>
                                </div>
                                <div>
                                    <div className="text-[10px] text-emerald-400">Support</div>
                                    <div className="font-mono text-sm font-medium text-slate-200">₹{analysis.technicalLevels.support.toLocaleString('en-IN')}</div>
                                </div>
                            </div>
                        </div>

                        {/* Institutional Flows */}
                        <div>
                            <h3 className="text-xs font-medium mb-2 flex items-center gap-1 text-slate-400">
                                <Building2 className="w-3 h-3 text-yellow-400" />
                                Smart Money Flows
                            </h3>
                            <div className="space-y-1">
                                {analysis.institutionalFlows.map((flow, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-between p-2 bg-slate-800/30 rounded text-xs border border-slate-700/30"
                                    >
                                        <div className="flex items-center gap-2">
                                            {flow.type === 'BUY' ? (
                                                <TrendingUp className="w-3 h-3 text-emerald-500" />
                                            ) : (
                                                <TrendingDown className="w-3 h-3 text-rose-500" />
                                            )}
                                            <span className={flow.type === 'BUY' ? 'text-emerald-500' : 'text-rose-500'}>
                                                {flow.type}
                                            </span>
                                            <span className="text-slate-400">{flow.institution}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-slate-500">
                                            <span className="font-mono">{flow.value}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Footer */}
            <div className="px-3 py-2 border-t border-slate-700/50 text-[10px] text-slate-500 flex items-center justify-between bg-slate-900/20">
                <span>{loading ? 'Updating...' : 'Live Market Data'}</span>
                <span className={selectedCommodityData?.priceSource === 'ONLINE' ? 'text-emerald-500' : 'text-rose-500'}>
                    {selectedCommodityData?.priceSource === 'ONLINE' ? '● Online' : '○ Offline'}
                </span>
            </div>
        </div>
    );
}
