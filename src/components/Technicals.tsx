import { useEffect, useState } from 'react';
import { type Stock } from '../services/mockData';
import { clsx } from 'clsx';
import { QuantEngine, type QuantAnalysis } from '../services/QuantEngine';
import { RefreshCw, TrendingUp, Activity, BarChart2, Zap } from 'lucide-react';

interface TechnicalsProps {
    stock: Stock;
}

export function Technicals({ stock }: TechnicalsProps) {
    const [analysis, setAnalysis] = useState<QuantAnalysis | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setError(null);
            try {
                // Fetch historical data (last 300 days for EMA200)
                const response = await fetch(`/api/stock/${stock.symbol}/history?interval=1d&period1=${new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}`);
                if (!response.ok) throw new Error('Failed to fetch history');

                const history = await response.json();

                if (history.length < 200) {
                    throw new Error('Insufficient data for Quant Analysis (Need 200+ candles)');
                }

                const closes = history.map((c: any) => c.close);
                const highs = history.map((c: any) => c.high);
                const lows = history.map((c: any) => c.low);
                const volumes = history.map((c: any) => c.volume);

                const engine = new QuantEngine(closes, highs, lows, volumes);
                const result = engine.runAnalysis();

                setAnalysis(result);

            } catch (err: any) {
                console.error(err);
                setError(err.message || 'Analysis Failed');
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [stock.symbol]);

    if (loading) return (
        <div className="flex flex-col items-center justify-center p-8 text-muted animate-pulse">
            <RefreshCw className="w-8 h-8 animate-spin mb-2 text-primary" />
            <span className="text-xs uppercase tracking-wider">Running Quant Algorithms...</span>
        </div>
    );

    if (error) return <div className="p-4 text-center text-danger text-xs border border-danger/20 bg-danger/5 rounded">{error}</div>;
    if (!analysis) return null;

    const getSignalColor = (signal: string) => {
        if (signal.includes('STRONG_BUY')) return 'text-success font-black';
        if (signal.includes('BUY')) return 'text-success font-bold';
        if (signal.includes('STRONG_SELL')) return 'text-danger font-black';
        if (signal.includes('SELL')) return 'text-danger font-bold';
        return 'text-muted font-medium';
    };

    const getSignalBg = (signal: string) => {
        if (signal.includes('BUY')) return 'bg-success/10 border-success/30';
        if (signal.includes('SELL')) return 'bg-danger/10 border-danger/30';
        return 'bg-slate-800/50 border-slate-700/50';
    };

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Main Score Card */}
            <div className={clsx("p-4 rounded-lg border text-center shadow-lg backdrop-blur-sm", getSignalBg(analysis.overallSignal))}>
                <div className="text-[10px] text-muted uppercase tracking-widest mb-1">Algorithmic Confidence</div>
                <div className={clsx("text-4xl font-mono mb-1", getSignalColor(analysis.overallSignal))}>
                    {analysis.score}/100
                </div>
                <div className={clsx("text-lg tracking-wider", getSignalColor(analysis.overallSignal))}>
                    {analysis.overallSignal.replace('_', ' ')}
                </div>
                <div className="mt-2 text-[10px] opacity-70">
                    {analysis.summary}
                </div>
            </div>

            {/* Strategies Grid */}
            <div className="grid grid-cols-1 gap-2">
                {analysis.strategies.map((strategy, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-surface/40 rounded border border-slate-700/50 hover:bg-surface/60 transition-colors">
                        <div className="flex items-center gap-3">
                            <div className={clsx(
                                "w-1 h-8 rounded-full",
                                strategy.signal.includes('BUY') ? 'bg-success' :
                                    strategy.signal.includes('SELL') ? 'bg-danger' : 'bg-slate-500'
                            )} />
                            <div>
                                <div className="text-xs font-bold text-slate-200">{strategy.name}</div>
                                <div className="text-[10px] text-muted">{strategy.reason}</div>
                            </div>
                        </div>
                        <div className="text-right">
                            <div className={clsx("text-xs", getSignalColor(strategy.signal))}>
                                {strategy.signal.replace('_', ' ')}
                            </div>
                            <div className="text-[9px] text-muted font-mono">
                                Conf: {strategy.confidence}%
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Disclaimer */}
            <div className="text-[9px] text-muted text-center p-2 border-t border-slate-800 border-dashed">
                Quant Engine v1.0 • Running on Edge (Client-Side) • Not Financial Advice
            </div>
        </div>
    );
}
