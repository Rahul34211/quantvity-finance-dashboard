import { useState, useEffect } from 'react';
import { FileText, AlertTriangle, CheckCircle, BookOpen, Shield, Percent, DollarSign, Activity, Brain, Share2 } from 'lucide-react';
import { clsx } from 'clsx';
import { getResearchReport } from '../services/apiService';
import { Skeleton } from './ui/Skeleton';
import { MLPricePredictor } from './MLPricePredictor';
import { EarningsSurpriseChart } from './EarningsSurpriseChart';


interface ReportData {
    company: string;
    score: string;
    verdict: string;
    targetPrice: string;
    warning?: string;
    dataStatus?: string;
    availableParameters?: number;
    totalParameters?: number;
    categories: {
        financialHealth: { score: string; weight: string };
        valuation: { score: string; weight: string };
        businessQuality: { score: string; weight: string };
        management: { score: string; weight: string };
        technicals: { score: string; weight: string };
    };
    swot: {
        strengths: string[];
        weaknesses: string[];
        opportunities: string[];
        threats: string[];
    };
    parameters: Array<{
        id: number;
        name: string;
        score: number | null;
        value: string;
        threshold: string;
    }>;
    redFlags: string[];
}

export function DeepResearchReport({ symbol }: { symbol: string }) {
    const [report, setReport] = useState<ReportData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!symbol) return;

        const fetchReport = async () => {
            try {
                setLoading(true);
                const data = await getResearchReport(symbol.split('.')[0]);
                setReport(data as any);
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchReport();
    }, [symbol]);



    if (loading) return (
        <div className="max-w-5xl mx-auto py-8 px-4 space-y-8 animate-pulse">
            {/* Header Skeleton */}
            <div className="h-64 rounded-2xl bg-slate-800/50 border border-white/5 relative overflow-hidden p-8 flex flex-col justify-between">
                <div className="space-y-4">
                    <Skeleton className="h-10 w-1/3" />
                    <Skeleton className="h-6 w-1/4" />
                </div>
                <div className="flex justify-end gap-6">
                    <Skeleton className="h-24 w-24 rounded-2xl" />
                </div>
            </div>

            {/* Grid Skeleton */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[1, 2, 3, 4, 5].map(i => (
                    <Skeleton key={i} className="h-32 rounded-xl" />
                ))}
            </div>

            {/* Table Skeleton */}
            <div className="h-96 rounded-2xl bg-slate-800/30 p-6 space-y-4">
                <Skeleton className="h-8 w-1/2 mb-6" />
                {[1, 2, 3, 4, 5, 6].map(i => (
                    <Skeleton key={i} className="h-12 w-full" />
                ))}
            </div>
        </div>
    );

    if (error) return (
        <div className="p-8 text-center text-danger bg-danger/5 rounded-xl border border-danger/20">
            <AlertTriangle className="w-12 h-12 mx-auto mb-4" />
            <h3 className="text-xl font-bold mb-2">Analysis Failed</h3>
            <p>{error}</p>
        </div>
    );

    if (!report) return null;

    const score = parseFloat(report.score);
    const scoreAvailable = Number.isFinite(score);
    const scoreColor = !scoreAvailable ? 'text-slate-400' : score >= 8 ? 'text-success' : score >= 5 ? 'text-yellow-400' : 'text-danger';
    const scoreBg = !scoreAvailable ? 'bg-slate-800/50' : score >= 8 ? 'bg-success/20' : score >= 5 ? 'bg-yellow-500/20' : 'bg-danger/20';

    return (
        <div className="h-full flex flex-col p-6 overflow-y-auto custom-scrollbar bg-slate-950/50">
            <div className="glass-premium p-6 mb-6 border-l-4 border-l-primary relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                    <Brain className="w-24 h-24 text-primary" />
                </div>
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-black text-white tracking-tight mb-2 flex items-center gap-3">
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-purple-400">Deep Mind</span>
                            <span className="text-sm font-mono text-slate-500 bg-slate-900/50 px-2 py-1 rounded border border-slate-800">RULE-BASED SCREENING</span>
                        </h1>
                        <p className="text-slate-400 max-w-2xl text-lg">
                            Rule-based equity screening for <span className="font-bold text-white">{symbol}</span>. Scores are based only on metrics returned by the available data source.
                        </p>
                    </div>
                    <button className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm font-bold transition-all hover:scale-105 active:scale-95 group z-10">
                        <Share2 className="w-4 h-4 text-primary group-hover:text-white transition-colors" />
                        Share Report
                    </button>
                </div>
            </div>
            {/* Header / Cover Page Style */}
            <div className="glass-card p-8 border-t-4 border-t-primary relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <BookOpen className="w-32 h-32" />
                </div>

                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <h1 className="text-4xl font-black tracking-tight">{report.company}</h1>
                            <span className="px-3 py-1 bg-slate-800 rounded-full text-xs font-mono border border-slate-700">NSE</span>
                            <span className="px-3 py-1 bg-emerald-900/30 text-emerald-400 rounded-full text-xs font-bold border border-emerald-500/30 flex items-center gap-1">
                                <Shield className="w-3 h-3" /> NSE/BSE listing reference
                            </span>
                        </div>
                        <p className="text-muted text-lg">Deep Research Investment Report</p>
                        <p className="text-xs text-slate-500 mt-1">Generated: {new Date().toLocaleDateString()}</p>
                    </div>

                    <div className="flex items-center gap-6">
                        <div className="text-right">
                            <div className="text-sm text-muted uppercase tracking-wider mb-1">Target Price</div>
                            <div className="text-2xl font-mono font-bold text-primary">₹{report.targetPrice}</div>
                        </div>

                        <div className={`flex flex-col items-center justify-center w-24 h-24 rounded-2xl border-2 ${scoreBg.replace('bg-', 'border-')} ${scoreBg} backdrop-blur-md`}>
                            <span className={`text-3xl font-bold ${scoreColor}`}>{report.score}</span>
                            <span className="text-[10px] uppercase font-bold opacity-70">{scoreAvailable ? '/ 10.0' : 'NO SCORE'}</span>
                        </div>
                    </div>
                </div>

                {/* High-Density Action Section */}
                <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className={clsx("px-6 py-4 rounded-xl font-bold text-center border flex flex-col justify-center",
                        report.verdict.includes('BUY') ? "bg-success/10 text-success border-success/30 shadow-[0_0_15px_rgba(34,197,94,0.1)]" :
                            report.verdict.includes('SELL') ? "bg-danger/10 text-danger border-danger/30" :
                                "bg-yellow-500/10 text-yellow-500 border-yellow-500/30"
                    )}>
                        <span className="text-[10px] uppercase opacity-60 mb-1 tracking-widest">Screening Verdict</span>
                        <div className="text-xl">{report.verdict}</div>
                    </div>

                    <div className="md:col-span-2 bg-slate-900/60 rounded-xl border border-white/5 p-4 flex items-center justify-between">
                        <div className="flex-1">
                            <span className="text-[10px] text-muted uppercase tracking-wider font-bold mb-2 block">Valuation Spectrum</span>
                            <p className="text-xs text-slate-400">An intrinsic-value model is not implemented. No target price or upside is calculated.</p>
                        </div>
                        <div className="pl-6 border-l border-white/5 text-right space-y-2">
                            <div>
                                <div className="text-[9px] text-muted uppercase">Price Target</div>
                                <div className="text-sm font-mono font-bold text-slate-400">Not calculated</div>
                            </div>
                            <div>
                                <div className="text-[9px] text-muted uppercase">Expected Return</div>
                                <div className="text-sm font-mono font-bold text-slate-400">Not validated</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* High-Density Highlights & SWOT */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Catalyst Section */}
                <div className="glass-card p-6">
                    <h3 className="text-sm font-bold uppercase tracking-widest mb-4 flex items-center gap-2 text-primary">
                        <Activity className="w-4 h-4" />
                        Investment Catalysts
                    </h3>
                    <div className="space-y-3 text-xs text-slate-400">
                        <p>Company-specific catalysts are not inferred from generic templates.</p>
                        <p>Verified financial metrics available: {report.availableParameters ?? 0}/{report.totalParameters ?? 25}.</p>
                        {report.warning && <p>{report.warning}</p>}
                    </div>
                </div>

                {/* SWOT Grid */}
                <div className="grid grid-cols-2 gap-2">
                    <SWOTCard type="Strengths" items={report.swot?.strengths || []} color="text-success" bg="bg-success/5" />
                    <SWOTCard type="Weaknesses" items={report.swot?.weaknesses || []} color="text-rose-400" bg="bg-rose-500/5" />
                    <SWOTCard type="Opportunities" items={report.swot?.opportunities || []} color="text-blue-400" bg="bg-blue-500/5" />
                    <SWOTCard type="Threats" items={report.swot?.threats || []} color="text-amber-400" bg="bg-amber-500/5" />
                </div>
            </div>

            {/* AI Price Forecast Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <MLPricePredictor symbol={symbol} />
                <EarningsSurpriseChart symbol={symbol} />
            </div>

            {/* Category Breakdown */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <CategoryCard title="Financials" score={report.categories.financialHealth.score} weight="30%" icon={DollarSign} />
                <CategoryCard title="Valuation" score={report.categories.valuation.score} weight="20%" icon={Percent} />
                <CategoryCard title="Quality" score={report.categories.businessQuality.score} weight="25%" icon={Shield} />
                <CategoryCard title="Management" score={report.categories.management.score} weight="15%" icon={CheckCircle} />
                <CategoryCard title="Technicals" score={report.categories.technicals.score} weight="10%" icon={Activity} />
            </div>

            {/* Detailed Scorecard */}
            <div className="glass-card p-0 overflow-hidden">
                <div className="p-4 border-b border-white/10 bg-slate-900/50 flex justify-between items-center">
                    <h3 className="font-bold text-lg flex items-center gap-2">
                        <FileText className="w-5 h-5 text-primary" />
                        Metric Availability Scorecard
                    </h3>
                    <span className="text-xs text-muted">{report.availableParameters ?? 0}/{report.totalParameters ?? 25} scored metrics</span>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-slate-900/80 text-left text-xs uppercase tracking-wider text-muted font-medium">
                            <tr>
                                <th className="p-4">Parameter</th>
                                <th className="p-4 text-center">Value</th>
                                <th className="p-4 text-center">Benchmark</th>
                                <th className="p-4 text-center">Score (0-10)</th>
                                <th className="p-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {report.parameters.map((param) => (
                                <tr key={param.id} className="hover:bg-white/5 transition-colors">
                                    <td className="p-4 font-medium text-slate-200">{param.name}</td>
                                    <td className="p-4 text-center font-mono">{param.value}</td>
                                    <td className="p-4 text-center text-muted font-mono text-xs">{param.threshold}</td>
                                    <td className="p-4 text-center">
                                        <div className="flex items-center justify-center gap-2">
                                            <div className="w-16 h-2 bg-slate-800 rounded-full overflow-hidden">
                                                <div
                                                    className={clsx("h-full rounded-full",
                                                        param.score === null ? "bg-slate-700" : param.score >= 8 ? "bg-success" :
                                                            param.score >= 5 ? "bg-yellow-500" : "bg-danger"
                                                    )}
                                                    style={{ width: `${(param.score ?? 0) * 10}%` }}
                                                />
                                            </div>
                                            <span className="font-bold w-6">{param.score === null ? 'N/A' : param.score}</span>
                                        </div>
                                    </td>
                                    <td className="p-4 text-center">
                                        {param.score === null ? (
                                            <span className="text-slate-500 text-xs">Unavailable</span>
                                        ) : param.score >= 8 ? (
                                            <span className="text-success flex justify-center"><CheckCircle className="w-4 h-4" /></span>
                                        ) : param.score <= 4 ? (
                                            <span className="text-danger flex justify-center"><AlertTriangle className="w-4 h-4" /></span>
                                        ) : (
                                            <span className="text-yellow-500 text-xs font-bold">AVG</span>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Disclaimer */}
            <div className="text-center text-xs text-slate-600 mt-8 pb-8">
                <p>Automated screening only • No price prediction or probability of profit • Verify source metrics before decisions</p>
                <p>Unavailable metrics are excluded, not treated as neutral. No guaranteed trade outcome is implied.</p>
            </div>
        </div>
    );
}

function ValuationGauge({ currentPrice, intrinsicValue }: { currentPrice: string | number, intrinsicValue: string | number }) {
    const parseValue = (val: string | number) => {
        if (typeof val === 'number') return val;
        // Remove currency symbols and commas, then parse
        return parseFloat(val.toString().replace(/[^0-9.-]+/g, ''));
    };

    const cp = parseValue(currentPrice);
    const iv = parseValue(intrinsicValue);

    // Bounds: 30% below current to 50% above current
    const min = cp * 0.7;
    const max = cp * 1.5;

    const percent = Math.min(100, Math.max(0, ((cp - min) / (max - min)) * 100));
    const ivPercent = Math.min(100, Math.max(0, ((iv - min) / (max - min)) * 100));

    const isUndervalued = iv > cp;

    return (
        <div className="relative pt-2">
            <div className="h-2.5 w-full bg-slate-800 rounded-full relative overflow-hidden ring-1 ring-white/10 shadow-inner">
                {/* Gradient background */}
                <div className="absolute inset-0 bg-gradient-to-r from-danger/30 via-yellow-500/20 to-success/30" />

                {/* Intrinsic Value Marker (Dashed line) */}
                <div
                    className="absolute top-0 bottom-0 w-1 bg-primary/40 z-0 border-r-2 border-dashed border-primary transition-all duration-1000 ease-out"
                    style={{ left: `${ivPercent}%` }}
                />

                {/* Current Price Marker (Solid glow) */}
                <div
                    className="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.8)] z-10 transition-all duration-1000 ease-out"
                    style={{ left: `${percent}%` }}
                />
            </div>

            <div className="flex justify-between mt-2 font-mono text-[7px] md:text-[8px] text-slate-500 uppercase font-black tracking-tighter">
                <span className={clsx(!isUndervalued && "text-danger/60")}>Overvalued Zone</span>
                <span className="text-primary-light flex items-center gap-1">
                    Value GAP: <span className={clsx(isUndervalued ? "text-success" : "text-danger")}>
                        {isUndervalued ? "+" : ""}{((iv - cp) / cp * 100).toFixed(1)}%
                    </span>
                </span>
                <span className={clsx(isUndervalued && "text-success/60")}>Intrinsic Target</span>
            </div>
        </div>
    );
}

function SWOTCard({ type, items, color, bg }: any) {
    return (
        <div className={clsx("p-3 rounded-lg border border-white/5 flex flex-col", bg)}>
            <span className={clsx("text-[9px] font-black uppercase tracking-tighter mb-2", color)}>{type}</span>
            <div className="space-y-1.5">
                {items.map((it: string, i: number) => (
                    <div key={i} className="flex items-center gap-1.5">
                        <div className={clsx("w-1 h-1 rounded-full", color.replace('text-', 'bg-'))} />
                        <span className="text-[10px] text-slate-300 font-medium leading-none">{it}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function CategoryCard({ title, score, weight, icon: Icon }: any) {
    const s = parseFloat(score);
    const color = s >= 8 ? 'text-success' : s >= 5 ? 'text-yellow-400' : 'text-danger';

    return (
        <div className="glass-card p-4 flex flex-col items-center text-center border border-white/5 hover:border-primary/30 transition-all group">
            <div className={`p-2 rounded-lg bg-surface/50 mb-2 transition-transform group-hover:scale-110 ${color}`}>
                <Icon className="w-5 h-5 shadow-lg" />
            </div>
            <div className="text-[9px] text-muted uppercase tracking-widest font-bold mb-1">{title}</div>
            <div className={`text-2xl font-black mb-1 font-mono ${color}`}>{score}</div>
            <div className="text-[8px] text-slate-500 uppercase font-bold">Weight: {weight}</div>
        </div>
    );
}
