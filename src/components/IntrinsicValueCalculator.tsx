import { useState, memo } from 'react';
import { Calculator, TrendingUp, TrendingDown, Target, DollarSign, Percent, ChevronRight } from 'lucide-react';
import { clsx } from 'clsx';

interface ValuationResult {
    method: string;
    value: number;
    confidence: 'high' | 'medium' | 'low';
}

interface StockValuation {
    symbol: string;
    currentPrice: number;
    intrinsicValue: number;
    marginOfSafety: number;
    recommendation: 'BUY' | 'HOLD' | 'SELL';
    methods: ValuationResult[];
}

// Graham Formula: V = EPS × (8.5 + 2g) × 4.4/Y
function calculateGrahamValue(eps: number, growthRate: number, aaa_yield: number = 4.5): number {
    return eps * (8.5 + 2 * growthRate) * (4.4 / aaa_yield);
}

// Simplified DCF
function calculateDCF(fcf: number, growthRate: number, discountRate: number, years: number = 10): number {
    let dcfValue = 0;
    let currentFCF = fcf;

    for (let i = 1; i <= years; i++) {
        currentFCF *= (1 + growthRate / 100);
        dcfValue += currentFCF / Math.pow(1 + discountRate / 100, i);
    }

    // Terminal value
    const terminalGrowth = 2.5;
    const terminalValue = (currentFCF * (1 + terminalGrowth / 100)) / ((discountRate - terminalGrowth) / 100);
    dcfValue += terminalValue / Math.pow(1 + discountRate / 100, years);

    return dcfValue;
}

// Demo stock valuations
const SAMPLE_VALUATIONS: StockValuation[] = [
    {
        symbol: 'TCS',
        currentPrice: 4150,
        intrinsicValue: 4850,
        marginOfSafety: 14.4,
        recommendation: 'BUY',
        methods: [
            { method: 'DCF', value: 5200, confidence: 'high' },
            { method: 'Graham', value: 4500, confidence: 'medium' },
            { method: 'P/E Fair Value', value: 4850, confidence: 'high' },
        ]
    },
    {
        symbol: 'INFY',
        currentPrice: 1920,
        intrinsicValue: 1750,
        marginOfSafety: -9.7,
        recommendation: 'HOLD',
        methods: [
            { method: 'DCF', value: 1850, confidence: 'medium' },
            { method: 'Graham', value: 1650, confidence: 'medium' },
            { method: 'P/E Fair Value', value: 1750, confidence: 'high' },
        ]
    },
    {
        symbol: 'RELIANCE',
        currentPrice: 2890,
        intrinsicValue: 3250,
        marginOfSafety: 11.1,
        recommendation: 'BUY',
        methods: [
            { method: 'DCF', value: 3400, confidence: 'high' },
            { method: 'Sum-of-Parts', value: 3100, confidence: 'high' },
            { method: 'P/E Fair Value', value: 3250, confidence: 'medium' },
        ]
    },
];

function MarginOfSafetyBar({ value }: { value: number }) {
    const absValue = Math.abs(value);
    const width = Math.min(absValue, 50);

    return (
        <div className="flex items-center gap-2">
            <div className="w-24 h-2 bg-slate-700/50 rounded-full overflow-hidden relative">
                <div className="absolute inset-0 flex">
                    <div className="w-1/2 h-full bg-gradient-to-r from-red-500/30 to-transparent" />
                    <div className="w-1/2 h-full bg-gradient-to-l from-green-500/30 to-transparent" />
                </div>
                <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white/50"
                    style={{ left: '50%' }}
                />
                <div
                    className={clsx(
                        "h-full rounded-full transition-all duration-500",
                        value >= 0 ? "bg-success" : "bg-danger"
                    )}
                    style={{
                        width: `${width}%`,
                        marginLeft: value >= 0 ? '50%' : `${50 - width}%`
                    }}
                />
            </div>
            <span className={clsx(
                "text-xs font-mono font-bold",
                value >= 15 ? "text-success" : value >= 0 ? "text-yellow-400" : "text-danger"
            )}>
                {value >= 0 ? '+' : ''}{value.toFixed(1)}%
            </span>
        </div>
    );
}

function ValuationCard({ valuation }: { valuation: StockValuation }) {
    const [expanded, setExpanded] = useState(false);

    const recColors = {
        BUY: 'bg-success/20 text-success border-success/30',
        HOLD: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
        SELL: 'bg-danger/20 text-danger border-danger/30',
    };

    return (
        <div className="glass-subtle rounded-lg p-3 hover-lift">
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                    <span className="font-bold text-sm">{valuation.symbol}</span>
                    <span className={clsx(
                        "text-[9px] font-bold px-1.5 py-0.5 rounded border",
                        recColors[valuation.recommendation]
                    )}>
                        {valuation.recommendation}
                    </span>
                </div>
                <button
                    onClick={() => setExpanded(!expanded)}
                    className="text-muted hover:text-text transition-colors"
                >
                    <ChevronRight className={clsx(
                        "w-4 h-4 transition-transform",
                        expanded && "rotate-90"
                    )} />
                </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs mb-2">
                <div>
                    <span className="text-muted text-[10px]">Current</span>
                    <div className="font-mono font-semibold">₹{valuation.currentPrice.toLocaleString()}</div>
                </div>
                <div>
                    <span className="text-muted text-[10px]">Intrinsic Value</span>
                    <div className={clsx(
                        "font-mono font-semibold",
                        valuation.intrinsicValue > valuation.currentPrice ? "text-success" : "text-danger"
                    )}>
                        ₹{valuation.intrinsicValue.toLocaleString()}
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted">Margin of Safety</span>
                <MarginOfSafetyBar value={valuation.marginOfSafety} />
            </div>

            {expanded && (
                <div className="mt-3 pt-3 border-t border-slate-700/50 space-y-2">
                    <span className="text-[10px] text-muted">Valuation Methods</span>
                    {valuation.methods.map((method, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                            <span className="text-muted">{method.method}</span>
                            <div className="flex items-center gap-2">
                                <span className="font-mono">₹{method.value.toLocaleString()}</span>
                                <span className={clsx(
                                    "text-[9px] px-1 rounded",
                                    method.confidence === 'high' ? "bg-success/20 text-success" :
                                        method.confidence === 'medium' ? "bg-yellow-500/20 text-yellow-400" :
                                            "bg-slate-700 text-muted"
                                )}>
                                    {method.confidence}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export const IntrinsicValueCalculator = memo(function IntrinsicValueCalculator() {
    return (
        <div className="h-full flex flex-col glass-card">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-yellow-400" />
                    <h2 className="text-sm font-bold text-gradient-gold">Intrinsic Value</h2>
                </div>
                <span className="text-[10px] text-muted px-2 py-0.5 bg-slate-800/50 rounded">
                    Buffett Model
                </span>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-2 p-3 border-b border-slate-700/50">
                <div className="text-center">
                    <div className="text-lg font-bold text-success">7</div>
                    <div className="text-[9px] text-muted">Undervalued</div>
                </div>
                <div className="text-center">
                    <div className="text-lg font-bold text-yellow-400">12</div>
                    <div className="text-[9px] text-muted">Fair Value</div>
                </div>
                <div className="text-center">
                    <div className="text-lg font-bold text-danger">3</div>
                    <div className="text-[9px] text-muted">Overvalued</div>
                </div>
            </div>

            {/* Valuations List */}
            <div className="flex-1 overflow-auto p-3 space-y-2">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold flex items-center gap-1">
                        <Target className="w-3 h-3 text-yellow-400" />
                        Top Opportunities
                    </span>
                    <span className="text-[9px] text-muted">Margin of Safety &gt;10%</span>
                </div>

                {SAMPLE_VALUATIONS.map((val, i) => (
                    <ValuationCard key={i} valuation={val} />
                ))}
            </div>

            {/* Footer */}
            <div className="p-2 border-t border-slate-700/50 text-[9px] text-muted text-center">
                Using DCF, Graham Formula & Relative Valuation
            </div>
        </div>
    );
});
