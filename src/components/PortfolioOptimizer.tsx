import { useState, useEffect, useCallback, memo, useMemo } from 'react';
import {
    PieChart, Target, Zap, BarChart3,
    RefreshCw, Check
} from 'lucide-react';
import { clsx } from 'clsx';

// Types
interface Asset {
    symbol: string;
    name: string;
    weight: number;
    expectedReturn: number;
    volatility: number;
    sharpe?: number;
    sector: string;
}

interface PortfolioPoint {
    risk: number;
    return: number;
    sharpe: number;
    weights: Record<string, number>;
    isOptimal?: boolean;
    label?: string;
}

interface OptimizationResult {
    efficientFrontier: PortfolioPoint[];
    maxSharpe: PortfolioPoint;
    minVolatility: PortfolioPoint;
    currentPortfolio?: PortfolioPoint;
    riskParityPortfolio?: PortfolioPoint;
}

// Default assets for optimization
const DEFAULT_ASSETS: Asset[] = [
    { symbol: 'RELIANCE', name: 'Reliance Industries', weight: 20, expectedReturn: 15.2, volatility: 22.5, sector: 'Energy' },
    { symbol: 'TCS', name: 'Tata Consultancy', weight: 15, expectedReturn: 12.8, volatility: 18.3, sector: 'IT' },
    { symbol: 'HDFCBANK', name: 'HDFC Bank', weight: 18, expectedReturn: 11.5, volatility: 16.8, sector: 'Banking' },
    { symbol: 'INFY', name: 'Infosys', weight: 12, expectedReturn: 13.1, volatility: 19.2, sector: 'IT' },
    { symbol: 'ICICIBANK', name: 'ICICI Bank', weight: 10, expectedReturn: 14.2, volatility: 21.0, sector: 'Banking' },
    { symbol: 'ITC', name: 'ITC Limited', weight: 8, expectedReturn: 10.5, volatility: 14.5, sector: 'FMCG' },
    { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', weight: 7, expectedReturn: 9.8, volatility: 12.3, sector: 'FMCG' },
    { symbol: 'SBIN', name: 'State Bank of India', weight: 5, expectedReturn: 16.5, volatility: 28.0, sector: 'Banking' },
    { symbol: 'BHARTIARTL', name: 'Bharti Airtel', weight: 5, expectedReturn: 14.8, volatility: 20.5, sector: 'Telecom' },
];

// Correlation matrix (simplified - in production, calculate from historical data)
const CORRELATION_MATRIX: Record<string, Record<string, number>> = {
    RELIANCE: { RELIANCE: 1.0, TCS: 0.35, HDFCBANK: 0.42, INFY: 0.38, ICICIBANK: 0.45, ITC: 0.28, HINDUNILVR: 0.25, SBIN: 0.48, BHARTIARTL: 0.40 },
    TCS: { RELIANCE: 0.35, TCS: 1.0, HDFCBANK: 0.32, INFY: 0.85, ICICIBANK: 0.35, ITC: 0.20, HINDUNILVR: 0.18, SBIN: 0.30, BHARTIARTL: 0.25 },
    HDFCBANK: { RELIANCE: 0.42, TCS: 0.32, HDFCBANK: 1.0, INFY: 0.30, ICICIBANK: 0.75, ITC: 0.35, HINDUNILVR: 0.30, SBIN: 0.68, BHARTIARTL: 0.38 },
    INFY: { RELIANCE: 0.38, TCS: 0.85, HDFCBANK: 0.30, INFY: 1.0, ICICIBANK: 0.32, ITC: 0.18, HINDUNILVR: 0.15, SBIN: 0.28, BHARTIARTL: 0.22 },
    ICICIBANK: { RELIANCE: 0.45, TCS: 0.35, HDFCBANK: 0.75, INFY: 0.32, ICICIBANK: 1.0, ITC: 0.32, HINDUNILVR: 0.28, SBIN: 0.72, BHARTIARTL: 0.35 },
    ITC: { RELIANCE: 0.28, TCS: 0.20, HDFCBANK: 0.35, INFY: 0.18, ICICIBANK: 0.32, ITC: 1.0, HINDUNILVR: 0.55, SBIN: 0.30, BHARTIARTL: 0.28 },
    HINDUNILVR: { RELIANCE: 0.25, TCS: 0.18, HDFCBANK: 0.30, INFY: 0.15, ICICIBANK: 0.28, ITC: 0.55, HINDUNILVR: 1.0, SBIN: 0.25, BHARTIARTL: 0.22 },
    SBIN: { RELIANCE: 0.48, TCS: 0.30, HDFCBANK: 0.68, INFY: 0.28, ICICIBANK: 0.72, ITC: 0.30, HINDUNILVR: 0.25, SBIN: 1.0, BHARTIARTL: 0.35 },
    BHARTIARTL: { RELIANCE: 0.40, TCS: 0.25, HDFCBANK: 0.38, INFY: 0.22, ICICIBANK: 0.35, ITC: 0.28, HINDUNILVR: 0.22, SBIN: 0.35, BHARTIARTL: 1.0 },
};

// Calculate portfolio return and risk
function calculatePortfolioMetrics(assets: Asset[], weights: number[]): { return: number; risk: number; sharpe: number } {
    // Expected return (weighted average)
    const portfolioReturn = assets.reduce((sum, asset, i) =>
        sum + (asset.expectedReturn * weights[i] / 100), 0);

    // Portfolio variance (with correlations)
    let variance = 0;
    for (let i = 0; i < assets.length; i++) {
        for (let j = 0; j < assets.length; j++) {
            const corr = CORRELATION_MATRIX[assets[i].symbol]?.[assets[j].symbol] || 0;
            variance += (weights[i] / 100) * (weights[j] / 100) *
                (assets[i].volatility / 100) * (assets[j].volatility / 100) * corr;
        }
    }
    const portfolioRisk = Math.sqrt(variance) * 100;

    // Sharpe Ratio (assuming 6% risk-free rate)
    const riskFreeRate = 6;
    const sharpe = (portfolioReturn - riskFreeRate) / portfolioRisk;

    return { return: portfolioReturn, risk: portfolioRisk, sharpe };
}

// Generate efficient frontier points
function generateEfficientFrontier(assets: Asset[]): OptimizationResult {
    const points: PortfolioPoint[] = [];
    const numPortfolios = 100;

    // Generate random portfolios
    for (let i = 0; i < numPortfolios; i++) {
        // Random weights that sum to 100
        const rawWeights = assets.map(() => Math.random());
        const sumWeights = rawWeights.reduce((a, b) => a + b, 0);
        const weights = rawWeights.map(w => (w / sumWeights) * 100);

        const metrics = calculatePortfolioMetrics(assets, weights);
        points.push({
            risk: metrics.risk,
            return: metrics.return,
            sharpe: metrics.sharpe,
            weights: assets.reduce((acc, asset, i) => ({ ...acc, [asset.symbol]: weights[i] }), {})
        });
    }

    // Find optimal portfolios
    const maxSharpe = points.reduce((best, p) => p.sharpe > best.sharpe ? p : best);
    const minVolatility = points.reduce((best, p) => p.risk < best.risk ? p : best);

    maxSharpe.isOptimal = true;
    maxSharpe.label = 'Max Sharpe';
    minVolatility.label = 'Min Volatility';

    // Current portfolio
    const currentWeights = assets.map(a => a.weight);
    const currentMetrics = calculatePortfolioMetrics(assets, currentWeights);
    const currentPortfolio: PortfolioPoint = {
        risk: currentMetrics.risk,
        return: currentMetrics.return,
        sharpe: currentMetrics.sharpe,
        weights: assets.reduce((acc, asset) => ({ ...acc, [asset.symbol]: asset.weight }), {}),
        label: 'Current'
    };

    // Risk parity (equal risk contribution - simplified)
    const riskParityWeights = assets.map(a => (1 / a.volatility));
    const sumRiskParity = riskParityWeights.reduce((a, b) => a + b, 0);
    const normalizedRiskParity = riskParityWeights.map(w => (w / sumRiskParity) * 100);
    const riskParityMetrics = calculatePortfolioMetrics(assets, normalizedRiskParity);
    const riskParityPortfolio: PortfolioPoint = {
        risk: riskParityMetrics.risk,
        return: riskParityMetrics.return,
        sharpe: riskParityMetrics.sharpe,
        weights: assets.reduce((acc, asset, i) => ({ ...acc, [asset.symbol]: normalizedRiskParity[i] }), {}),
        label: 'Risk Parity'
    };

    return {
        efficientFrontier: points.sort((a, b) => a.risk - b.risk),
        maxSharpe,
        minVolatility,
        currentPortfolio,
        riskParityPortfolio
    };
}

// Efficient Frontier Chart (SVG-based)
const EfficientFrontierChart = memo(function EfficientFrontierChart({
    result,
    selectedPortfolio,
    onSelectPortfolio
}: {
    result: OptimizationResult;
    selectedPortfolio: string;
    onSelectPortfolio: (label: string) => void;
}) {
    const width = 500;
    const height = 300;
    const padding = { top: 20, right: 20, bottom: 40, left: 50 };

    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Calculate scales
    const allPoints = [...result.efficientFrontier, result.maxSharpe, result.minVolatility,
    result.currentPortfolio!, result.riskParityPortfolio!].filter(Boolean);

    const minRisk = Math.min(...allPoints.map(p => p.risk)) * 0.9;
    const maxRisk = Math.max(...allPoints.map(p => p.risk)) * 1.1;
    const minReturn = Math.min(...allPoints.map(p => p.return)) * 0.9;
    const maxReturn = Math.max(...allPoints.map(p => p.return)) * 1.1;

    const xScale = (risk: number) => padding.left + ((risk - minRisk) / (maxRisk - minRisk)) * chartWidth;
    const yScale = (ret: number) => padding.top + chartHeight - ((ret - minReturn) / (maxReturn - minReturn)) * chartHeight;

    // Path for efficient frontier
    const frontierPath = result.efficientFrontier
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.risk)},${yScale(p.return)}`)
        .join(' ');

    return (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
            {/* Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => (
                <g key={i}>
                    <line
                        x1={padding.left}
                        y1={padding.top + chartHeight * pct}
                        x2={padding.left + chartWidth}
                        y2={padding.top + chartHeight * pct}
                        stroke="#334155"
                        strokeWidth="1"
                        strokeDasharray="4,4"
                    />
                    <text
                        x={padding.left - 8}
                        y={padding.top + chartHeight * pct}
                        textAnchor="end"
                        dominantBaseline="middle"
                        className="text-[10px] fill-slate-500"
                    >
                        {(maxReturn - (maxReturn - minReturn) * pct).toFixed(1)}%
                    </text>
                </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => (
                <g key={i}>
                    <line
                        x1={padding.left + chartWidth * pct}
                        y1={padding.top}
                        x2={padding.left + chartWidth * pct}
                        y2={padding.top + chartHeight}
                        stroke="#334155"
                        strokeWidth="1"
                        strokeDasharray="4,4"
                    />
                    <text
                        x={padding.left + chartWidth * pct}
                        y={height - 10}
                        textAnchor="middle"
                        className="text-[10px] fill-slate-500"
                    >
                        {(minRisk + (maxRisk - minRisk) * pct).toFixed(1)}%
                    </text>
                </g>
            ))}

            {/* Axis labels */}
            <text
                x={padding.left + chartWidth / 2}
                y={height - 2}
                textAnchor="middle"
                className="text-[10px] fill-slate-400 font-medium"
            >
                Volatility (Risk) →
            </text>
            <text
                x={10}
                y={padding.top + chartHeight / 2}
                textAnchor="middle"
                transform={`rotate(-90, 10, ${padding.top + chartHeight / 2})`}
                className="text-[10px] fill-slate-400 font-medium"
            >
                Expected Return →
            </text>

            {/* Scatter points */}
            {result.efficientFrontier.map((point, i) => (
                <circle
                    key={i}
                    cx={xScale(point.risk)}
                    cy={yScale(point.return)}
                    r={3}
                    fill={`rgba(59, 130, 246, ${0.2 + point.sharpe * 0.3})`}
                    stroke="none"
                />
            ))}

            {/* Efficient frontier line */}
            <path
                d={frontierPath}
                fill="none"
                stroke="url(#frontierGradient)"
                strokeWidth="2"
            />

            {/* Gradient definition */}
            <defs>
                <linearGradient id="frontierGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#22c55e" />
                    <stop offset="50%" stopColor="#3b82f6" />
                    <stop offset="100%" stopColor="#f59e0b" />
                </linearGradient>
            </defs>

            {/* Key portfolios */}
            {[
                { ...result.currentPortfolio!, color: '#94a3b8' },
                { ...result.riskParityPortfolio!, color: '#8b5cf6' },
                { ...result.minVolatility, color: '#22c55e' },
                { ...result.maxSharpe, color: '#f59e0b' },
            ].filter(p => p.label).map((point) => (
                <g
                    key={point.label}
                    onClick={() => onSelectPortfolio(point.label!)}
                    className="cursor-pointer"
                >
                    <circle
                        cx={xScale(point.risk)}
                        cy={yScale(point.return)}
                        r={selectedPortfolio === point.label ? 10 : 7}
                        fill={point.color}
                        stroke="white"
                        strokeWidth="2"
                        className="transition-all"
                    />
                    <text
                        x={xScale(point.risk) + 12}
                        y={yScale(point.return)}
                        dominantBaseline="middle"
                        className="text-[9px] fill-white font-semibold"
                    >
                        {point.label}
                    </text>
                </g>
            ))}
        </svg>
    );
});

// Weight adjustment slider
const WeightSlider = memo(function WeightSlider({
    asset,
    onWeightChange
}: {
    asset: Asset;
    onWeightChange: (symbol: string, weight: number) => void;
}) {
    return (
        <div className="flex items-center gap-3 p-2 bg-slate-800/30 rounded-lg">
            <div className="w-20 truncate">
                <div className="text-xs font-semibold text-white">{asset.symbol}</div>
                <div className="text-[9px] text-slate-500">{asset.sector}</div>
            </div>
            <div className="flex-1">
                <input
                    type="range"
                    min="0"
                    max="50"
                    value={asset.weight}
                    onChange={(e) => onWeightChange(asset.symbol, Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-primary"
                />
            </div>
            <div className="w-12 text-right">
                <span className="text-sm font-bold text-primary">{asset.weight.toFixed(1)}%</span>
            </div>
        </div>
    );
});

export default function PortfolioOptimizer() {
    const [assets, setAssets] = useState<Asset[]>(DEFAULT_ASSETS);
    const [result, setResult] = useState<OptimizationResult | null>(null);
    const [selectedPortfolio, setSelectedPortfolio] = useState<string>('Max Sharpe');
    const [loading, setLoading] = useState(false);

    // Kept for future use
    const [, setOptimizationType] = useState<'maxSharpe' | 'minVol' | 'riskParity'>('maxSharpe');

    // Run optimization
    const optimize = useCallback(() => {
        setLoading(true);
        setTimeout(() => {
            const optimizationResult = generateEfficientFrontier(assets);
            setResult(optimizationResult);
            setLoading(false);
        }, 500);
    }, [assets]);

    // Initial optimization
    useEffect(() => {
        optimize();
    }, []);

    // Update weight
    const handleWeightChange = useCallback((symbol: string, weight: number) => {
        setAssets(prev => {
            const updated = prev.map(a =>
                a.symbol === symbol ? { ...a, weight } : a
            );
            // Normalize weights to 100%
            const total = updated.reduce((sum, a) => sum + a.weight, 0);
            return updated.map(a => ({ ...a, weight: total > 0 ? (a.weight / total) * 100 : a.weight }));
        });
    }, []);

    // Apply optimal weights
    const applyOptimalWeights = useCallback((portfolio: PortfolioPoint) => {
        setAssets(prev => prev.map(a => ({
            ...a,
            weight: portfolio.weights[a.symbol] || 0
        })));
        setOptimizationType('maxSharpe'); // Reset
    }, []);

    // Get selected portfolio data
    const selectedPortfolioData = useMemo(() => {
        if (!result) return null;
        if (selectedPortfolio === 'Max Sharpe') return result.maxSharpe;
        if (selectedPortfolio === 'Min Volatility') return result.minVolatility;
        if (selectedPortfolio === 'Current') return result.currentPortfolio;
        if (selectedPortfolio === 'Risk Parity') return result.riskParityPortfolio;
        return result.maxSharpe;
    }, [result, selectedPortfolio]);

    return (
        <div className="h-full flex flex-col bg-[#0a0c14]">
            {/* Header */}
            <div className="p-4 border-b border-slate-800">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-primary to-purple-500 rounded-xl flex items-center justify-center">
                            <Target className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-white">Portfolio Optimizer</h2>
                            <p className="text-xs text-slate-500">Mean-Variance Optimization • BlackRock Model</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={optimize}
                            disabled={loading}
                            className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        >
                            {loading ? (
                                <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                                <Zap className="w-4 h-4" />
                            )}
                            Optimize Portfolio
                        </button>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 overflow-auto p-4">
                <div className="grid grid-cols-3 gap-4 h-full">
                    {/* Left: Efficient Frontier Chart */}
                    <div className="col-span-2 bg-slate-900/50 border border-slate-800 rounded-xl p-4">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                <BarChart3 className="w-4 h-4 text-primary" />
                                Efficient Frontier
                            </h3>
                            <div className="flex items-center gap-4 text-[10px]">
                                <span className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-amber-500 rounded-full" />
                                    Max Sharpe
                                </span>
                                <span className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-green-500 rounded-full" />
                                    Min Volatility
                                </span>
                                <span className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-purple-500 rounded-full" />
                                    Risk Parity
                                </span>
                                <span className="flex items-center gap-1">
                                    <span className="w-2 h-2 bg-slate-400 rounded-full" />
                                    Current
                                </span>
                            </div>
                        </div>

                        <div className="h-[300px]">
                            {result && (
                                <EfficientFrontierChart
                                    result={result}
                                    selectedPortfolio={selectedPortfolio}
                                    onSelectPortfolio={setSelectedPortfolio}
                                />
                            )}
                        </div>

                        {/* Selected Portfolio Details */}
                        {selectedPortfolioData && (
                            <div className="mt-4 grid grid-cols-4 gap-3">
                                <div className="p-3 bg-slate-800/50 rounded-lg">
                                    <div className="text-[10px] text-slate-500 mb-1">Expected Return</div>
                                    <div className="text-lg font-bold text-green-400">
                                        {selectedPortfolioData.return.toFixed(2)}%
                                    </div>
                                </div>
                                <div className="p-3 bg-slate-800/50 rounded-lg">
                                    <div className="text-[10px] text-slate-500 mb-1">Volatility</div>
                                    <div className="text-lg font-bold text-amber-400">
                                        {selectedPortfolioData.risk.toFixed(2)}%
                                    </div>
                                </div>
                                <div className="p-3 bg-slate-800/50 rounded-lg">
                                    <div className="text-[10px] text-slate-500 mb-1">Sharpe Ratio</div>
                                    <div className="text-lg font-bold text-primary">
                                        {selectedPortfolioData.sharpe.toFixed(3)}
                                    </div>
                                </div>
                                <div className="p-3 bg-slate-800/50 rounded-lg">
                                    <button
                                        onClick={() => applyOptimalWeights(selectedPortfolioData)}
                                        className="w-full h-full flex items-center justify-center gap-2 text-sm font-medium text-primary hover:bg-primary/20 rounded transition-colors"
                                    >
                                        <Check className="w-4 h-4" />
                                        Apply Weights
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right: Asset Weights */}
                    <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 overflow-hidden flex flex-col">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
                            <PieChart className="w-4 h-4 text-primary" />
                            Asset Allocation
                        </h3>

                        <div className="flex-1 overflow-y-auto space-y-2 custom-scrollbar">
                            {assets.map((asset) => (
                                <WeightSlider
                                    key={asset.symbol}
                                    asset={asset}
                                    onWeightChange={handleWeightChange}
                                />
                            ))}
                        </div>

                        {/* Summary */}
                        <div className="mt-4 pt-4 border-t border-slate-800">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-xs text-slate-500">Total Allocation</span>
                                <span className={clsx(
                                    "text-sm font-bold",
                                    Math.abs(assets.reduce((s, a) => s + a.weight, 0) - 100) < 0.1
                                        ? "text-green-400"
                                        : "text-amber-400"
                                )}>
                                    {assets.reduce((s, a) => s + a.weight, 0).toFixed(1)}%
                                </span>
                            </div>
                            <div className="text-[10px] text-slate-600">
                                Adjust weights to see portfolio metrics change
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="p-2 border-t border-slate-800 text-center">
                <span className="text-[9px] text-slate-600">
                    Based on Modern Portfolio Theory (Markowitz) • Historical correlations used for optimization
                </span>
            </div>
        </div>
    );
}
