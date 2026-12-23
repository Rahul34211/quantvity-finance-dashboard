
import { useState, useEffect, useRef } from 'react';
import { clsx } from 'clsx';
import { AlertTriangle, TrendingDown, Activity, Info, Zap } from 'lucide-react';
import { createChart, ColorType, LineSeries } from 'lightweight-charts';
import { BacktestEngine } from '../services/BacktestEngine';
import { getPortfolio } from '../services/apiService';

export function StressTestPanel() {
    const [loading, setLoading] = useState(true);
    const [portfolioValue, setPortfolioValue] = useState(0);
    const [monteCarloData, setMonteCarloData] = useState<any>(null);
    const [scenarios, setScenarios] = useState<any[]>([]);
    const chartContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let mounted = true;

        async function runTests() {
            setLoading(true);
            try {
                const portfolio: any = await getPortfolio();
                if (!mounted) return;

                const value = portfolio?.totalValue || 100000;
                setPortfolioValue(value);

                // Use a timeout to unblock the UI thread immediately
                setTimeout(() => {
                    if (!mounted) return;
                    // 1. Run Monte Carlo
                    const mu = 0.12 / 252;
                    const sigma = 0.18 / Math.sqrt(252);
                    const mcResult = BacktestEngine.runMonteCarlo(value, mu, sigma, 252, 1000);

                    // 2. Run Stress Scenarios
                    const stressRes = BacktestEngine.runStressTest(value, 1.1);

                    if (mounted) {
                        setMonteCarloData(mcResult);
                        setScenarios(stressRes);
                        setLoading(false);
                    }
                }, 100);

            } catch (e) {
                console.error("Stress test failed", e);
                if (mounted) setLoading(false);
            }
        }
        runTests();

        return () => { mounted = false; };
    }, []);

    // Render Chart
    // Note: We only render one representative path or the fan chart concept simplified
    useEffect(() => {
        if (!monteCarloData || !chartContainerRef.current) return;

        const chart = createChart(chartContainerRef.current, {
            layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#94a3b8' },
            grid: { vertLines: { color: '#33415530' }, horzLines: { color: '#33415530' } },
            width: chartContainerRef.current.clientWidth,
            height: 250,
        });

        // Add 50 sample paths
        monteCarloData.paths.forEach((path: number[], i: number) => {
            const lineSeries = chart.addSeries(LineSeries, {
                color: i === 0 ? '#10b981' : '#334155', // Highlight one, fade others
                lineWidth: 1,
                // opacity not supported in LineSeries options directly in all versions, handled via color alpha usually
                // but let's try mostly standard options
                crosshairMarkerVisible: false,
                priceLineVisible: false,
            });

            const data = path.map((val, idx) => ({ time: `2025-${Math.floor(idx / 30) + 1}-${(idx % 30) + 1}` as any, value: val })); // Fake dates
            // Simplifying date logic for visual only
            const simpleData = path.map((val, idx) => ({ time: idx as any, value: val }));
            // Lightweight charts needs proper time or distinct numbers
            // Using numbers for 'days'
            // Create a custom time scale? No, simple index

            // lineSeries.setData(path.map((val, idx) => ({ time: { year: 2024, month: 1, day: 1 } as any /* Hack, needs valid dates */, value: val })));

            // Let's just correct the data format
            // We'll use a simple increasing day
            const startDate = new Date();
            const chartData = path.map((val, idx) => {
                const d = new Date(startDate);
                d.setDate(d.getDate() + idx);
                return {
                    time: d.toISOString().split('T')[0],
                    value: val
                };
            });
            lineSeries.setData(chartData);

            if (i === 0) {
                lineSeries.applyOptions({ lineWidth: 2, color: '#fbbf24' });
            }
        });

        chart.timeScale().fitContent();

        return () => chart.remove();
    }, [monteCarloData]);

    if (loading) return <div className="p-10 text-center text-muted animate-pulse">Running Institutional Stress Models...</div>;

    return (
        <div className="h-full flex flex-col glass-card bg-[#0a0a0a]">
            <div className="p-3 border-b border-white/10 flex items-center justify-between">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-500" />
                    Aladdin Stress Test
                </h2>
                <div className="text-[10px] bg-white/5 px-2 py-1 rounded text-muted">
                    Beta: 1.10 | Vol: 18%
                </div>
            </div>

            <div className="flex-1 overflow-auto p-4 space-y-6">

                {/* Section 1: Monte Carlo */}
                <div>
                    <h3 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-2">
                        <Activity className="w-3 h-3 text-indigo-400" />
                        Monte Carlo Simulation (1000 Paths)
                    </h3>
                    <div className="h-64 w-full bg-white/5 rounded-lg mb-3 relative overflow-hidden" ref={chartContainerRef}>
                        {/* Chart renders here */}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                        <div className="bg-slate-800/50 p-2 rounded border border-white/5">
                            <div className="text-[9px] text-muted">Best Case (95%)</div>
                            <div className="text-sm font-mono text-success">
                                ₹{(monteCarloData?.p95 || 0).toLocaleString()}
                            </div>
                        </div>
                        <div className="bg-slate-800/50 p-2 rounded border border-white/5">
                            <div className="text-[9px] text-muted">Median (50%)</div>
                            <div className="text-sm font-mono text-white">
                                ₹{(monteCarloData?.p50 || 0).toLocaleString()}
                            </div>
                        </div>
                        <div className="bg-slate-800/50 p-2 rounded border border-white/5">
                            <div className="text-[9px] text-muted">Worst Case (5%)</div>
                            <div className="text-sm font-mono text-danger">
                                ₹{(monteCarloData?.p05 || 0).toLocaleString()}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Section 2: Crisis Scenarios */}
                <div>
                    <h3 className="text-xs font-semibold text-slate-300 mb-2 flex items-center gap-2">
                        <AlertTriangle className="w-3 h-3 text-red-400" />
                        Crisis Scenario Impact
                    </h3>
                    <div className="space-y-2">
                        {scenarios.map((s, i) => (
                            <div key={i} className="bg-slate-900/50 p-3 rounded-lg border border-red-500/10 flex items-center justify-between group hover:border-red-500/30 transition-colors">
                                <div>
                                    <div className="text-xs font-medium text-slate-200 group-hover:text-red-400 transition-colors">{s.name}</div>
                                    <div className="text-[10px] text-muted">{s.description} ({s.shock * 100}%)</div>
                                </div>
                                <div className="text-right">
                                    <div className="text-xs font-mono text-danger font-bold">
                                        {s.portfolioImpact.toFixed(1)}%
                                    </div>
                                    <div className="text-[9px] text-red-500/70">
                                        -₹{Math.abs(s.pnl).toLocaleString()}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>
        </div>
    );
}
