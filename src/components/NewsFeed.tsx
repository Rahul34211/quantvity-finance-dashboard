import { useState, useEffect } from 'react';
import { Newspaper, TrendingUp, TrendingDown, Minus, RefreshCw, ExternalLink } from 'lucide-react';
import { clsx } from 'clsx';
import { getMarketNews } from '../services/apiService';

interface NewsItem {
    id: number;
    title: string;
    source: string;
    timestamp: string;
    url: string;
    symbols: string[];
    sentiment: {
        score: number;
        label: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
        confidence: number;
    };
    category: string;
}

export function NewsFeed() {
    const [news, setNews] = useState<NewsItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<string>('ALL');

    const fetchNews = async () => {
        setLoading(true);
        try {
            const data = await getMarketNews();
            setNews(data as NewsItem[]);
        } catch (error) {
            console.error('Error fetching news:', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchNews();
        // Refresh every 5 minutes
        const interval = setInterval(fetchNews, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    const categories = ['ALL', 'MARKET', 'CORPORATE', 'SECTOR', 'CRYPTO', 'COMMODITY', 'MACRO'];

    const filteredNews = filter === 'ALL'
        ? news
        : news.filter(n => n.category === filter);

    const getSentimentIcon = (label: string) => {
        switch (label) {
            case 'POSITIVE': return <TrendingUp className="w-3 h-3 text-success" />;
            case 'NEGATIVE': return <TrendingDown className="w-3 h-3 text-danger" />;
            default: return <Minus className="w-3 h-3 text-muted" />;
        }
    };

    const getTimeAgo = (timestamp: string) => {
        const now = new Date();
        const then = new Date(timestamp);
        const diff = Math.floor((now.getTime() - then.getTime()) / 1000 / 60);

        if (diff < 60) return `${diff}m ago`;
        if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
        return `${Math.floor(diff / 1440)}d ago`;
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <Newspaper className="w-4 h-4" />
                    Market News
                </h2>
                <button
                    onClick={fetchNews}
                    className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    disabled={loading}
                >
                    <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                </button>
            </div>

            {/* Category Filter */}
            <div className="p-2 border-b border-slate-700/50 flex gap-1 overflow-x-auto">
                {categories.map(cat => (
                    <button
                        key={cat}
                        onClick={() => setFilter(cat)}
                        className={clsx(
                            "px-2 py-1 text-[10px] font-medium rounded whitespace-nowrap transition-colors",
                            filter === cat
                                ? "bg-primary text-white"
                                : "bg-slate-700/30 text-muted hover:bg-slate-700/50"
                        )}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            {/* News List */}
            <div className="flex-1 overflow-auto">
                {loading ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="animate-pulse text-muted">Loading news...</div>
                    </div>
                ) : filteredNews.length === 0 ? (
                    <div className="flex items-center justify-center h-full text-muted text-sm">
                        No news found
                    </div>
                ) : (
                    <div className="divide-y divide-slate-700/30">
                        {filteredNews.map(item => (
                            <div
                                key={item.id}
                                className="p-3 hover:bg-slate-700/20 transition-colors cursor-pointer group"
                                onClick={() => window.open(item.url, '_blank')}
                            >
                                <div className="flex items-start gap-2">
                                    <div className="mt-1">
                                        {getSentimentIcon(item.sentiment.label)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-xs font-medium leading-snug group-hover:text-primary transition-colors">
                                            {item.title}
                                        </h3>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="text-[10px] text-muted">{item.source}</span>
                                            <span className="text-[10px] text-slate-600">•</span>
                                            <span className="text-[10px] text-muted">{getTimeAgo(item.timestamp)}</span>
                                        </div>
                                        {item.symbols.length > 0 && (
                                            <div className="flex gap-1 mt-1.5">
                                                {item.symbols.slice(0, 3).map(sym => (
                                                    <span
                                                        key={sym}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            window.dispatchEvent(new CustomEvent('navigate-to-stock', { detail: { symbol: sym } }));
                                                        }}
                                                        className="px-1.5 py-0.5 bg-primary/10 text-primary text-[9px] font-mono rounded hover:bg-primary/20 transition-colors"
                                                    >
                                                        {sym}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <ExternalLink className="w-3 h-3 text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
