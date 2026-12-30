import { useState, useEffect, memo } from 'react';
import { TrendingUp, TrendingDown, Newspaper, Brain, Users, AlertCircle, RefreshCw, Zap, Target, Shield } from 'lucide-react';
import { clsx } from 'clsx';
import { getFIIDIIData } from '../services/apiService';

interface TopPick {
    symbol: string;
    name: string;
    score: number;
    recommendation: string;
    reason: string;
    price: number;
    change: number;
}

interface NewsItem {
    id: string;
    title: string;
    source: string;
    sentiment: {
        score: number;
        label: string;
    };
    timestamp: string;
    simulated?: boolean;
    dataSource?: string;
}

export const IntelligenceHub = memo(function IntelligenceHub() {
    const [loading, setLoading] = useState(true);
    const [topPicks, setTopPicks] = useState<TopPick[]>([]);
    const [news, setNews] = useState<NewsItem[]>([]);
    const [fiiDii, setFiiDii] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'picks' | 'news' | 'flow'>('picks');

    const fetchData = async () => {
        setLoading(true);
        try {
            const [strategiesRes, newsRes, fiiRes] = await Promise.all([
                fetch('/api/strategies/all-recommendations?limit=5').then(r => r.json()).catch(() => null),
                fetch('/api/news').then(r => r.json()).catch(() => []),
                getFIIDIIData().catch(() => null)
            ]);

            if (strategiesRes?.strategies) {

                // Aggregate top picks from all strategies
                const allPicks: TopPick[] = [];
                const seen = new Set<string>();

                Object.values(strategiesRes.strategies).forEach((strategy: any) => {
                    (strategy.picks || []).forEach((pick: TopPick) => {
                        if (!seen.has(pick.symbol)) {
                            seen.add(pick.symbol);
                            allPicks.push(pick);
                        }
                    });
                });

                // Sort by score and take top 10
                allPicks.sort((a, b) => b.score - a.score);
                setTopPicks(allPicks.slice(0, 10));
            }

            if (newsRes) {
                setNews(newsRes.slice(0, 8));
            }

            if (fiiRes) {
                setFiiDii(fiiRes);
            }
        } catch (error) {
            console.error('Intelligence Hub fetch error:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 5 * 60 * 1000); // Refresh every 5 minutes
        return () => clearInterval(interval);
    }, []);

    const getSentimentBadge = (sentiment: { score: number; label: string }) => {
        const color = sentiment.score > 0.2 ? 'text-emerald-400 bg-emerald-900/30'
            : sentiment.score < -0.2 ? 'text-red-400 bg-red-900/30'
                : 'text-yellow-400 bg-yellow-900/30';
        const icon = sentiment.score > 0.2 ? '🟢' : sentiment.score < -0.2 ? '🔴' : '🟡';
        return (
            <span className={clsx('px-1.5 py-0.5 rounded text-[9px] font-bold', color)}>
                {icon} {sentiment.label}
            </span>
        );
    };

    const getRecommendationColor = (rec: string) => {
        if (rec.includes('STRONG BUY')) return 'text-emerald-400';
        if (rec.includes('BUY')) return 'text-green-400';
        if (rec.includes('SELL')) return 'text-red-400';
        return 'text-yellow-400';
    };

    return (
        <div className="h-full flex flex-col bg-[#0f1119] rounded-lg border border-slate-800 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-gradient-to-r from-blue-900/20 to-purple-900/20">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                        <Brain className="w-4 h-4 text-white" />
                    </div>
                    <div>
                        <h2 className="text-sm font-bold text-white">Intelligence Hub</h2>
                        <p className="text-[10px] text-slate-400">Real-time AI Analysis of 7200+ NSE/BSE Stocks</p>
                    </div>
                </div>
                <button
                    onClick={fetchData}
                    className="p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                    disabled={loading}
                >
                    <RefreshCw className={clsx('w-4 h-4 text-slate-400', loading && 'animate-spin')} />
                </button>
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-slate-800">
                <button
                    onClick={() => setActiveTab('picks')}
                    className={clsx(
                        'flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors',
                        activeTab === 'picks' ? 'text-blue-400 border-b-2 border-blue-400 bg-blue-900/10' : 'text-slate-500 hover:text-slate-300'
                    )}
                >
                    <Target className="w-3.5 h-3.5" /> Top Picks
                </button>
                <button
                    onClick={() => setActiveTab('news')}
                    className={clsx(
                        'flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors',
                        activeTab === 'news' ? 'text-blue-400 border-b-2 border-blue-400 bg-blue-900/10' : 'text-slate-500 hover:text-slate-300'
                    )}
                >
                    <Newspaper className="w-3.5 h-3.5" /> News Sentiment
                </button>
                <button
                    onClick={() => setActiveTab('flow')}
                    className={clsx(
                        'flex-1 py-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors',
                        activeTab === 'flow' ? 'text-blue-400 border-b-2 border-blue-400 bg-blue-900/10' : 'text-slate-500 hover:text-slate-300'
                    )}
                >
                    <Users className="w-3.5 h-3.5" /> Smart Money
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-3 custom-scrollbar">
                {loading ? (
                    <div className="h-full flex items-center justify-center">
                        <div className="flex flex-col items-center gap-2">
                            <RefreshCw className="w-6 h-6 text-blue-400 animate-spin" />
                            <span className="text-xs text-slate-500">Aggregating Intelligence...</span>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Top Picks Tab */}
                        {activeTab === 'picks' && (
                            <div className="space-y-2">
                                <div className="flex items-center gap-2 mb-3">
                                    <Zap className="w-4 h-4 text-amber-400" />
                                    <span className="text-xs font-bold text-slate-300">AI-Powered Best Buys Today</span>
                                </div>
                                {topPicks.length === 0 ? (
                                    <div className="text-center py-8 text-slate-500 text-sm">
                                        <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                        Scanning 7200+ stocks using Buffett, Quant & Momentum strategies...
                                    </div>
                                ) : (
                                    topPicks.map((pick, i) => (
                                        <div
                                            key={pick.symbol}
                                            className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50 hover:border-blue-500/30 transition-colors"
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] font-bold text-slate-500 w-4">{i + 1}</span>
                                                    <span className="font-bold text-sm text-white">{pick.symbol}</span>
                                                    <span className={clsx('text-[10px] font-bold px-1.5 py-0.5 rounded', getRecommendationColor(pick.recommendation))}>
                                                        {pick.recommendation}
                                                    </span>
                                                </div>
                                                <div className="text-right">
                                                    <div className="text-sm font-mono font-bold text-white">₹{pick.price?.toLocaleString('en-IN') || 'N/A'}</div>
                                                    <div className={clsx('text-[10px] font-mono', pick.change >= 0 ? 'text-emerald-400' : 'text-red-400')}>
                                                        {pick.change >= 0 ? '+' : ''}{pick.change?.toFixed(2) || 0}%
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] text-slate-400 truncate max-w-[70%]">{pick.reason}</span>
                                                <div className="flex items-center gap-1">
                                                    <div className="w-16 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                                        <div
                                                            className="h-full bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full"
                                                            style={{ width: `${pick.score}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-[10px] font-bold text-blue-400">{pick.score}</span>
                                                </div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {/* News Sentiment Tab */}
                        {activeTab === 'news' && (
                            <div className="space-y-2">
                                {news.some(item => item.simulated) && (
                                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[10px] text-amber-300">
                                        DEMO HEADLINES: the RSS feed was unavailable. Static sample news is not current market information and is excluded from model sentiment.
                                    </div>
                                )}
                                {news.length === 0 ? (
                                    <div className="text-center py-8 text-slate-500 text-sm">
                                        <Newspaper className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                        No recent news available
                                    </div>
                                ) : (
                                    news.map((item) => (
                                        <div
                                            key={item.id}
                                            className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50 hover:border-slate-600 transition-colors"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <h4 className="text-xs text-white font-medium leading-tight line-clamp-2">{item.title}</h4>
                                                {item.sentiment && getSentimentBadge(item.sentiment)}
                                            </div>
                                            <div className="flex items-center justify-between mt-2">
                                                <span className="text-[10px] text-slate-500">{item.source}{item.simulated ? ' • DEMO' : ''}</span>
                                                <span className="text-[10px] text-slate-600">
                                                    {new Date(item.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {/* Smart Money Flow Tab */}
                        {activeTab === 'flow' && (
                            <div className="space-y-3">
                                {fiiDii ? (
                                    <>
                                        {fiiDii.simulated && (
                                            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[10px] text-amber-300">
                                                DEMO DATA ONLY: FII/DII flows below are generated placeholders, not exchange-reported figures. They are excluded from stock signals.
                                            </div>
                                        )}
                                        <div className="grid grid-cols-2 gap-2">
                                            <div className={clsx(
                                                'rounded-lg p-3 border',
                                                fiiDii.fii?.netValue >= 0 ? 'bg-emerald-900/20 border-emerald-700/50' : 'bg-red-900/20 border-red-700/50'
                                            )}>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <Shield className="w-4 h-4 text-blue-400" />
                                                    <span className="text-xs font-bold text-slate-300">FII Flow</span>
                                                </div>
                                                <div className={clsx(
                                                    'text-lg font-bold font-mono',
                                                    fiiDii.fii?.netValue >= 0 ? 'text-emerald-400' : 'text-red-400'
                                                )}>
                                                    {fiiDii.fii?.netValue >= 0 ? '+' : ''}₹{Math.abs(fiiDii.fii?.netValue || 0).toLocaleString('en-IN')} Cr
                                                </div>
                                                <div className="flex items-center gap-1 mt-1">
                                                    {fiiDii.fii?.netValue >= 0 ? (
                                                        <TrendingUp className="w-3 h-3 text-emerald-400" />
                                                    ) : (
                                                        <TrendingDown className="w-3 h-3 text-red-400" />
                                                    )}
                                                    <span className="text-[10px] text-slate-400">
                                                        {fiiDii.fii?.netValue >= 0 ? 'Net Buyers' : 'Net Sellers'}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className={clsx(
                                                'rounded-lg p-3 border',
                                                fiiDii.dii?.netValue >= 0 ? 'bg-emerald-900/20 border-emerald-700/50' : 'bg-red-900/20 border-red-700/50'
                                            )}>
                                                <div className="flex items-center gap-2 mb-1">
                                                    <Users className="w-4 h-4 text-purple-400" />
                                                    <span className="text-xs font-bold text-slate-300">DII Flow</span>
                                                </div>
                                                <div className={clsx(
                                                    'text-lg font-bold font-mono',
                                                    fiiDii.dii?.netValue >= 0 ? 'text-emerald-400' : 'text-red-400'
                                                )}>
                                                    {fiiDii.dii?.netValue >= 0 ? '+' : ''}₹{Math.abs(fiiDii.dii?.netValue || 0).toLocaleString('en-IN')} Cr
                                                </div>
                                                <div className="flex items-center gap-1 mt-1">
                                                    {fiiDii.dii?.netValue >= 0 ? (
                                                        <TrendingUp className="w-3 h-3 text-emerald-400" />
                                                    ) : (
                                                        <TrendingDown className="w-3 h-3 text-red-400" />
                                                    )}
                                                    <span className="text-[10px] text-slate-400">
                                                        {fiiDii.dii?.netValue >= 0 ? 'Net Buyers' : 'Net Sellers'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700/50">
                                            <div className="flex items-center gap-2 mb-2">
                                                <div className={clsx(
                                                    'w-2 h-2 rounded-full',
                                                    fiiDii.sentiment === 'BULLISH' ? 'bg-emerald-400' : fiiDii.sentiment === 'BEARISH' ? 'bg-red-400' : 'bg-yellow-400'
                                                )} />
                                                <span className="text-xs font-bold text-white">Market Sentiment: {fiiDii.simulated ? 'UNAVAILABLE' : (fiiDii.sentiment || 'NEUTRAL')}</span>
                                            </div>
                                            <p className="text-[10px] text-slate-400 leading-relaxed">
                                                {fiiDii.warning || fiiDii.interpretation || 'Verified institutional activity unavailable.'}
                                            </p>
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-center py-8 text-slate-500 text-sm">
                                        <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                        Smart money data unavailable
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
});

export default IntelligenceHub;
