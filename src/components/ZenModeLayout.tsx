import { useState, useEffect } from 'react';
import { Search, ArrowRight, X } from 'lucide-react';
import { useMarketData } from '../context/MarketDataContext';
import { NLPService } from '../services/nlpService';
import { searchStocks } from '../services/apiService';
import { clsx } from 'clsx';

// Minimalist Card Component
function ZenCard({ title, value, subtext, trend }: { title: string, value: string, subtext?: string, trend?: number }) {
    return (
        <div className="flex flex-col items-center justify-center p-8 text-center animate-in fade-in slide-in-from-bottom-4 duration-700">
            <span className="text-sm font-medium text-slate-400 uppercase tracking-widest mb-4">{title}</span>
            <h2 className="text-6xl font-light tracking-tight text-white mb-2">{value}</h2>
            {subtext && <p className="text-lg text-slate-500 font-light">{subtext}</p>}
            {trend !== undefined && (
                <span className={clsx(
                    "mt-4 text-sm font-medium px-3 py-1 rounded-full",
                    trend >= 0 ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                )}>
                    {trend >= 0 ? '+' : ''}{trend}% Today
                </span>
            )}
        </div>
    );
}

// Smart Spotlight Component
function SmartSpotlight({ onSearch }: { onSearch: (query: string) => void }) {
    const [query, setQuery] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (query.trim()) onSearch(query);
    };

    return (
        <form onSubmit={handleSubmit} className="w-full max-w-2xl mx-auto relative group">
            <div className="absolute inset-0 bg-blue-500/10 rounded-2xl blur-xl group-hover:bg-blue-500/20 transition-all duration-700" />
            <div className="relative bg-[#0d0f17]/80 backdrop-blur-xl border border-white/10 rounded-2xl p-2 flex items-center shadow-2xl overflow-hidden ring-1 ring-white/5 group-focus-within:ring-blue-500/50 transition-all">
                <Search className="w-6 h-6 text-slate-400 ml-4" />
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="What do you want to know?"
                    className="w-full bg-transparent border-none text-2xl font-light text-white placeholder-slate-600 px-4 py-4 focus:outline-none focus:ring-0"
                    autoFocus
                />
                <button
                    type="submit"
                    disabled={!query.trim()}
                    className="p-3 bg-white/10 rounded-xl hover:bg-white/20 disabled:opacity-0 transition-all duration-300"
                >
                    <ArrowRight className="w-6 h-6 text-white" />
                </button>
            </div>
        </form>
    );
}

export function ZenModeLayout() {
    const { getSelectedStock, setSelectedSymbol } = useMarketData();
    const [activeStock, setActiveStock] = useState(getSelectedStock() || { symbol: 'AAPL', price: 185.92, change: 1.25, name: 'Apple Inc.' });
    const [isSearching, setIsSearching] = useState(false);

    // Sync state with context
    useEffect(() => {
        const stock = getSelectedStock();
        if (stock) setActiveStock(stock);
    }, [getSelectedStock]);

    const handleSearch = async (query: string) => {
        const popular = [
            { symbol: 'RELIANCE', name: 'Reliance Industries' },
            { symbol: 'TCS', name: 'Tata Consultancy' },
            { symbol: 'AAPL', name: 'Apple Inc.' },
            { symbol: 'MSFT', name: 'Microsoft' }
        ];

        const nlpResult = NLPService.parse(query, popular);

        if (nlpResult.entities.symbol) {
            setSelectedSymbol(nlpResult.entities.symbol);
            setIsSearching(false);
            return;
        }

        try {
            const results = await searchStocks(query) as any[];
            if (results && results.length > 0) {
                setSelectedSymbol(results[0].symbol);
            }
        } catch (error) {
            console.error("Zen Search failed:", error);
        }
        setIsSearching(false);
    };

    const bgGradient = activeStock.change >= 0
        ? 'radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.15) 0%, rgba(13, 15, 23, 0) 70%)'
        : 'radial-gradient(circle at 50% 0%, rgba(244, 63, 94, 0.15) 0%, rgba(13, 15, 23, 0) 70%)';

    return (
        <div
            className="h-full w-full bg-[#0d0f17] relative overflow-hidden flex flex-col items-center justify-center font-sans transition-all duration-1000"
            style={{ background: `linear-gradient(to bottom, #0d0f17, #000), ${bgGradient}` }}
        >
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/200\'%3E%3Cfilter id=\'noiseFilter\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.65\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noiseFilter)\'/%3E%3C/svg%3E")' }} />

            {!isSearching ? (
                <div className="z-10 flex flex-col items-center">
                    <ZenCard
                        title={activeStock.name || activeStock.symbol}
                        value={`$${activeStock.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                        trend={activeStock.change}
                        subtext="Market Status • Active"
                    />

                    <div className="mt-16 flex gap-8">
                        <button
                            onClick={() => setIsSearching(true)}
                            className="group flex flex-col items-center gap-2 text-slate-500 hover:text-white transition-colors"
                        >
                            <div className="w-12 h-12 rounded-full border border-white/10 flex items-center justify-center group-hover:border-white/30 transition-all bg-[#0d0f17]">
                                <Search className="w-5 h-5" />
                            </div>
                            <span className="text-xs tracking-widest uppercase opacity-0 group-hover:opacity-100 transition-opacity">Search</span>
                        </button>
                    </div>
                </div>
            ) : (
                <div className="w-full px-4 z-20 animate-in fade-in zoom-in-95 duration-300">
                    <SmartSpotlight onSearch={handleSearch} />
                    <button
                        onClick={() => setIsSearching(false)}
                        className="absolute top-8 right-8 text-slate-500 hover:text-white transition-colors"
                    >
                        <X className="w-8 h-8" />
                    </button>
                </div>
            )}
        </div>
    );
}
