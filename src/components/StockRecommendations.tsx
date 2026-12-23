import { useState, useEffect } from 'react';
import { TrendingUp, RefreshCw, Zap, Crown, BarChart3, Target, Building2, Lightbulb } from 'lucide-react';
import { clsx } from 'clsx';

interface StrategyPick {
    symbol: string;
    name: string;
    score: number;
    recommendation: string;
    reason: string;
    price?: number;
    change?: number;
}

interface Strategy {
    name: string;
    philosophy: string;
    icon: string;
    picks: StrategyPick[];
}

interface StrategiesData {
    buffett: Strategy;
    jhunjhunwala: Strategy;
    quant: Strategy;
    blackrock: Strategy;
    innovation: Strategy;
}

interface Props {
    onSelectStock?: (symbol: string) => void;
}

const STRATEGY_ICONS: Record<string, React.ReactNode> = {
    buffett: <Crown className="w-4 h-4 text-yellow-400" />,
    jhunjhunwala: <TrendingUp className="w-4 h-4 text-green-400" />,
    quant: <BarChart3 className="w-4 h-4 text-blue-400" />,
    blackrock: <Building2 className="w-4 h-4 text-purple-400" />,
    innovation: <Lightbulb className="w-4 h-4 text-orange-400" />
};

export function StockRecommendations({ onSelectStock }: Props) {
    const [strategies, setStrategies] = useState<StrategiesData | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeStrategy, setActiveStrategy] = useState<'all' | 'buffett' | 'jhunjhunwala' | 'quant' | 'blackrock' | 'innovation'>('all');
    const [error, setError] = useState<string | null>(null);

    const fetchStrategies = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await fetch('/api/strategies/all-recommendations?limit=8');
            if (!response.ok) throw new Error('Failed to fetch strategies');
            const data = await response.json();
            setStrategies(data.strategies);
        } catch (err) {
            console.error('Error fetching strategies:', err);
            setError('Failed to load recommendations');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStrategies();
    }, []);

    const getSignalColor = (recommendation: string) => {
        if (recommendation === 'STRONG BUY') return 'bg-success/20 text-success border-success/50';
        if (recommendation === 'BUY') return 'bg-blue-500/20 text-blue-400 border-blue-500/50';
        return 'bg-warning/20 text-warning border-warning/50';
    };

    const getScoreColor = (score: number) => {
        if (score >= 80) return 'text-success';
        if (score >= 65) return 'text-blue-400';
        if (score >= 50) return 'text-warning';
        return 'text-muted';
    };

    const renderStrategySection = (key: string, strategy: Strategy) => (
        <div key={key} className="mb-4">
            <div className="flex items-center gap-2 px-2 py-1.5 bg-slate-800/50 rounded-t border-b border-slate-700/50">
                {STRATEGY_ICONS[key] || <Target className="w-4 h-4" />}
                <span className="text-sm font-bold">{strategy.name}</span>
                <span className="text-[10px] text-muted ml-auto">{strategy.philosophy}</span>
            </div>
            <div className="space-y-1.5 p-1.5">
                {strategy.picks.slice(0, 5).map((pick) => (
                    <div
                        key={pick.symbol}
                        onClick={() => onSelectStock?.(pick.symbol)}
                        className="bg-slate-800/30 rounded-lg border border-slate-700/30 p-2 hover:border-primary/50 cursor-pointer transition-all"
                    >
                        <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-sm">{pick.symbol}</span>
                                <span className={clsx(
                                    "px-1.5 py-0.5 rounded text-[9px] font-bold border",
                                    getSignalColor(pick.recommendation)
                                )}>
                                    {pick.recommendation}
                                </span>
                            </div>
                            <div className={clsx("font-bold text-sm", getScoreColor(pick.score))}>
                                {pick.score}%
                            </div>
                        </div>
                        <div className="text-[10px] text-muted line-clamp-1">
                            {pick.reason}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <Zap className="w-4 h-4" />
                    Legendary Strategy Picks
                </h2>
                <div className="flex items-center gap-2">
                    <select
                        value={activeStrategy}
                        onChange={(e) => setActiveStrategy(e.target.value as any)}
                        className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs"
                    >
                        <option value="all">All Strategies</option>
                        <option value="buffett">👴 Warren Buffett</option>
                        <option value="jhunjhunwala">🐂 Rakesh Jhunjhunwala</option>
                        <option value="quant">📊 Quantitative</option>
                        <option value="blackrock">🏛️ BlackRock Institutional</option>
                        <option value="innovation">💡 Innovation (Jobs)</option>
                    </select>
                    <button
                        onClick={fetchStrategies}
                        disabled={loading}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                        title="Refresh"
                    >
                        <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-2">
                {loading ? (
                    <div className="flex items-center justify-center h-32 text-muted">
                        <RefreshCw className="w-5 h-5 animate-spin mr-2" />
                        Loading legendary strategies...
                    </div>
                ) : error ? (
                    <div className="text-center text-danger py-8">
                        <p>{error}</p>
                        <button onClick={fetchStrategies} className="text-primary underline mt-2 text-sm">
                            Retry
                        </button>
                    </div>
                ) : strategies ? (
                    <div>
                        {activeStrategy === 'all' ? (
                            <>
                                {renderStrategySection('buffett', strategies.buffett)}
                                {renderStrategySection('jhunjhunwala', strategies.jhunjhunwala)}
                                {renderStrategySection('quant', strategies.quant)}
                                {strategies.blackrock && renderStrategySection('blackrock', strategies.blackrock)}
                                {strategies.innovation && renderStrategySection('innovation', strategies.innovation)}
                            </>
                        ) : activeStrategy === 'buffett' ? (
                            renderStrategySection('buffett', strategies.buffett)
                        ) : activeStrategy === 'jhunjhunwala' ? (
                            renderStrategySection('jhunjhunwala', strategies.jhunjhunwala)
                        ) : activeStrategy === 'blackrock' && strategies.blackrock ? (
                            renderStrategySection('blackrock', strategies.blackrock)
                        ) : activeStrategy === 'innovation' && strategies.innovation ? (
                            renderStrategySection('innovation', strategies.innovation)
                        ) : (
                            renderStrategySection('quant', strategies.quant)
                        )}
                    </div>
                ) : null}
            </div>

            {/* Footer Legend */}
            <div className="px-3 py-2 border-t border-slate-700/50 text-[10px] text-muted">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="flex items-center gap-1"><Crown className="w-3 h-3 text-yellow-400" /> Value</span>
                        <span className="flex items-center gap-1"><TrendingUp className="w-3 h-3 text-green-400" /> Growth</span>
                        <span className="flex items-center gap-1"><BarChart3 className="w-3 h-3 text-blue-400" /> Quant</span>
                    </div>
                    {/* @ts-ignore */}
                    <span>Updated {strategies?.timestamp ? new Date(strategies.timestamp).toLocaleTimeString() : new Date().toLocaleTimeString()}</span>
                </div>
            </div>
        </div>
    );
}
