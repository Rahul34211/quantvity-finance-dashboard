import { useState, useMemo, memo } from 'react';
import {
    Activity, Play, RotateCcw, TrendingUp, Settings
} from 'lucide-react';
import { clsx } from 'clsx';

// Parameters
interface SimParams {
    initialInvestment: number;
    years: number;
    expectedReturn: number; // Annual %
    volatility: number; // Annual %
    monthlyContribution: number;
}

// Result
interface SimResult {
    paths: number[][]; // 2D array: [pathIndex][yearIndex]
    percentiles: {
        p10: number[];
        p50: number[];
        p90: number[];
    };
    stats: {
        meanFinal: number;
        medianFinal: number;
        worstCase: number;
        bestCase: number;
        probLoss: number;
        cagr: number;
    };
}

// Geometric Brownian Motion Simulator
const runSimulation = (params: SimParams): SimResult => {
    const numSimulations = 500;
    const dt = 1 / 12; // Monthly steps
    const numSteps = params.years * 12;
    const paths: number[][] = [];
    const mu = params.expectedReturn / 100;
    const sigma = params.volatility / 100;

    for (let i = 0; i < numSimulations; i++) {
        const path: number[] = [params.initialInvestment];
        let currentPrice = params.initialInvestment;

        for (let t = 0; t < numSteps; t++) {
            // Random normal
            const u1 = Math.random();
            const u2 = Math.random();
            const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);

            // GBM Equation + Contribution
            // dS = S * (mu * dt + sigma * z * sqrt(dt))
            const drift = (mu - 0.5 * sigma * sigma) * dt;
            const diffusion = sigma * z * Math.sqrt(dt);

            const returnP = Math.exp(drift + diffusion);
            currentPrice = currentPrice * returnP + params.monthlyContribution;
            path.push(currentPrice);
        }
        paths.push(path);
    }

    // Calculate Percentiles
    const p10: number[] = [];
    const p50: number[] = [];
    const p90: number[] = [];
    const finalValues: number[] = [];

    for (let t = 0; t <= numSteps; t++) {
        const slice = paths.map(p => p[t]).sort((a, b) => a - b);
        p10.push(slice[Math.floor(numSimulations * 0.1)]);
        p50.push(slice[Math.floor(numSimulations * 0.5)]);
        p90.push(slice[Math.floor(numSimulations * 0.9)]);
        if (t === numSteps) finalValues.push(...slice);
    }

    // Stats
    const totalInvested = params.initialInvestment + (params.monthlyContribution * numSteps);
    const meanFinal = finalValues.reduce((a, b) => a + b, 0) / numSimulations;
    const medianFinal = finalValues.sort((a, b) => a - b)[Math.floor(numSimulations / 2)];
    const worstCase = Math.min(...finalValues);
    const bestCase = Math.max(...finalValues);
    const lossCount = finalValues.filter(v => v < totalInvested).length;
    const probLoss = (lossCount / numSimulations) * 100;

    // CAGR
    const cagr = (Math.pow(medianFinal / params.initialInvestment, 1 / params.years) - 1) * 100;

    return {
        paths,
        percentiles: { p10, p50, p90 },
        stats: { meanFinal, medianFinal, worstCase, bestCase, probLoss, cagr }
    };
};

// Simple Line Chart (SVG)
const MonteCarloChart = memo(function MonteCarloChart({ result, width, height }: { result: SimResult, width: number, height: number }) {
    const padding = { top: 20, right: 40, bottom: 30, left: 50 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    const data = result.percentiles.p90;
    const maxVal = Math.max(...data) * 1.1;
    const minVal = Math.min(...result.percentiles.p10) * 0.9;
    const numPoints = data.length;

    const xScale = (i: number) => padding.left + (i / (numPoints - 1)) * chartWidth;
    const yScale = (v: number) => padding.top + chartHeight - ((v - minVal) / (maxVal - minVal)) * chartHeight;

    const createPath = (arr: number[]) => arr.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i)},${yScale(v)}`).join(' ');

    return (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
            {/* Grid */}
            <line x1={padding.left} y1={padding.top} x2={padding.left} y2={height - padding.bottom} stroke="#334155" strokeWidth="1" />
            <line x1={padding.left} y1={height - padding.bottom} x2={width - padding.right} y2={height - padding.bottom} stroke="#334155" strokeWidth="1" />

            {/* Area Bands */}
            <path
                d={`${createPath(result.percentiles.p90)} L ${xScale(numPoints - 1)},${yScale(result.percentiles.p10[numPoints - 1])} ${createPath(result.percentiles.p10).replace(/M/g, 'L').split('L').reverse().join('L')} Z`}
                fill="rgba(59, 130, 246, 0.1)"
                stroke="none"
            />

            {/* Lines */}
            <path d={createPath(result.percentiles.p90)} fill="none" stroke="#22c55e" strokeWidth="1" strokeDasharray="4,4" />
            <path d={createPath(result.percentiles.p50)} fill="none" stroke="#3b82f6" strokeWidth="2" />
            <path d={createPath(result.percentiles.p10)} fill="none" stroke="#ef4444" strokeWidth="1" strokeDasharray="4,4" />

            {/* Labels */}
            <text x={xScale(numPoints - 1) + 5} y={yScale(result.percentiles.p90[numPoints - 1])} className="text-[10px] fill-green-500 font-bold">90th</text>
            <text x={xScale(numPoints - 1) + 5} y={yScale(result.percentiles.p50[numPoints - 1])} className="text-[10px] fill-blue-500 font-bold">Median</text>
            <text x={xScale(numPoints - 1) + 5} y={yScale(result.percentiles.p10[numPoints - 1])} className="text-[10px] fill-red-500 font-bold">10th</text>

            {/* Y Axis */}
            {[0, 0.5, 1].map(pct => {
                const val = minVal + (maxVal - minVal) * pct;
                return (
                    <text key={pct} x={padding.left - 5} y={yScale(val)} textAnchor="end" dominantBaseline="middle" className="text-[10px] fill-slate-500">
                        ${(val / 1000).toFixed(0)}k
                    </text>
                );
            })}
        </svg>
    );
});

export default function MonteCarloSimulator() {
    const [params, setParams] = useState<SimParams>({
        initialInvestment: 100000,
        years: 10,
        expectedReturn: 12,
        volatility: 15,
        monthlyContribution: 5000
    });

    const [isSimulating, setIsSimulating] = useState(false);
    const result = useMemo(() => runSimulation(params), [params]); // Auto-run for now

    const handleRun = () => {
        setIsSimulating(true);
        setTimeout(() => setIsSimulating(false), 800);
    };

    return (
        <div className="h-full flex flex-col bg-[#0a0c14] text-white">
            {/* Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-500/20 rounded-lg">
                        <Activity className="w-5 h-5 text-purple-400" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold">Monte Carlo Simulator</h2>
                        <p className="text-xs text-slate-500">Probabilistic Wealth Projection (500 Paths)</p>
                    </div>
                </div>
                <button
                    onClick={handleRun}
                    className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 rounded-lg font-medium transition-colors"
                >
                    <Play className={clsx("w-4 h-4", isSimulating && "text-white")} fill="currentColor" />
                    Run Simulation
                </button>
            </div>

            <div className="flex-1 p-4 grid grid-cols-12 gap-4 overflow-hidden">
                {/* Inputs */}
                <div className="col-span-3 bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex flex-col gap-4">
                    <h3 className="text-sm font-bold flex items-center gap-2 mb-2">
                        <Settings className="w-4 h-4 text-slate-400" />
                        Configuration
                    </h3>

                    <div className="space-y-3">
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">Initial Investment</label>
                            <input
                                type="number"
                                value={params.initialInvestment}
                                onChange={(e) => setParams({ ...params, initialInvestment: Number(e.target.value) })}
                                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-sm focus:border-primary outline-none"
                            />
                        </div>
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">Monthly SIP</label>
                            <input
                                type="number"
                                value={params.monthlyContribution}
                                onChange={(e) => setParams({ ...params, monthlyContribution: Number(e.target.value) })}
                                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-sm focus:border-primary outline-none"
                            />
                        </div>
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">Time Horizon (Years)</label>
                            <input
                                type="range"
                                min="1" max="40" step="1"
                                value={params.years}
                                onChange={(e) => setParams({ ...params, years: Number(e.target.value) })}
                                className="w-full accent-primary h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                            />
                            <div className="text-right text-xs font-mono mt-1">{params.years} Years</div>
                        </div>
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">Expected Return (%)</label>
                            <input
                                type="range"
                                min="1" max="30" step="0.5"
                                value={params.expectedReturn}
                                onChange={(e) => setParams({ ...params, expectedReturn: Number(e.target.value) })}
                                className="w-full accent-green-500 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                            />
                            <div className="text-right text-xs font-mono mt-1 text-green-400">{params.expectedReturn}%</div>
                        </div>
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">Volatility (%)</label>
                            <input
                                type="range"
                                min="5" max="50" step="1"
                                value={params.volatility}
                                onChange={(e) => setParams({ ...params, volatility: Number(e.target.value) })}
                                className="w-full accent-red-500 h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer"
                            />
                            <div className="text-right text-xs font-mono mt-1 text-red-400">{params.volatility}%</div>
                        </div>
                    </div>

                    <div className="mt-auto p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg text-[10px] text-blue-300">
                        <InfoSection />
                    </div>
                </div>

                {/* Chart & Stats */}
                <div className="col-span-9 flex flex-col gap-4">
                    {/* Key Stats Cards */}
                    <div className="grid grid-cols-4 gap-4">
                        <StatCard label="Median Wealth" value={`$${(result.stats.medianFinal / 1000).toFixed(0)}k`} sub="50% Probability" color="text-blue-400" />
                        <StatCard label="Worst Case (90%)" value={`$${(result.percentiles.p10[result.percentiles.p10.length - 1] / 1000).toFixed(0)}k`} sub="Very Unlikely" color="text-red-400" />
                        <StatCard label="Best Case (10%)" value={`$${(result.percentiles.p90[result.percentiles.p90.length - 1] / 1000).toFixed(0)}k`} sub="Optimistic" color="text-green-400" />
                        <StatCard label="Prob. of Loss" value={`${result.stats.probLoss.toFixed(1)}%`} sub="Principal at Risk" color={result.stats.probLoss > 5 ? "text-red-500" : "text-green-500"} />
                    </div>

                    {/* Chart Area */}
                    <div className="flex-1 bg-slate-900/50 border border-slate-800 rounded-xl p-4 relative">
                        {isSimulating && (
                            <div className="absolute inset-0 bg-slate-900/80 z-10 flex items-center justify-center">
                                <RotateCcw className="w-8 h-8 text-primary animate-spin" />
                            </div>
                        )}
                        <MonteCarloChart result={result} width={800} height={400} />
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatCard({ label, value, sub, color }: any) {
    return (
        <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-3">
            <div className="text-xs text-slate-500 mb-1">{label}</div>
            <div className={clsx("text-xl font-bold font-mono", color)}>{value}</div>
            <div className="text-[10px] text-slate-600 mt-1">{sub}</div>
        </div>
    );
}

function InfoSection() {
    return (
        <div className="flex gap-2">
            <TrendingUp className="w-4 h-4 shrink-0" />
            <p>
                Pro Tip: A volatility of 15% is typical of the S&P 500. Crypto assets often exceed 80% volatility.
            </p>
        </div>
    );
}
