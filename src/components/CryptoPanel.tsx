import { useState, useEffect } from 'react';
import { Bitcoin, Coins, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import { getCryptoData, getCommoditiesData } from '../services/apiService';
import { useMarketData } from '../context/MarketDataContext';

interface CryptoItem {
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
    marketCap: number;
    volume: number;
}

interface CommodityItem {
    symbol: string;
    name: string;
    price: number;
    change: number;
    changePercent: number;
    dayHigh: number;
    dayLow: number;
}

export function CryptoPanel() {
    const { selectStock } = useMarketData();
    const [cryptos, setCryptos] = useState<CryptoItem[]>([]);
    const [commodities, setCommodities] = useState<CommodityItem[]>([]);
    const [activeTab, setActiveTab] = useState<'crypto' | 'commodities'>('crypto');
    const [loading, setLoading] = useState(true);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [cryptoData, commoditiesData] = await Promise.all([
                getCryptoData(),
                getCommoditiesData()
            ]);
            setCryptos(cryptoData as CryptoItem[]);
            setCommodities(commoditiesData as CommodityItem[]);
        } catch (error) {
            console.error('Error fetching data:', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchData();
        // Refresh every minute for crypto
        const interval = setInterval(fetchData, 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    const formatMarketCap = (cap: number) => {
        if (!cap) return '-';
        if (cap >= 1e12) return `$${(cap / 1e12).toFixed(1)}T`;
        if (cap >= 1e9) return `$${(cap / 1e9).toFixed(1)}B`;
        return `$${(cap / 1e6).toFixed(1)}M`;
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    {activeTab === 'crypto' ? <Bitcoin className="w-4 h-4" /> : <Coins className="w-4 h-4" />}
                    {activeTab === 'crypto' ? 'Crypto' : 'Commodities'}
                </h2>
                <button
                    onClick={fetchData}
                    className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    disabled={loading}
                >
                    <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                </button>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-slate-700/50">
                <button
                    onClick={() => setActiveTab('crypto')}
                    className={clsx(
                        "flex-1 px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors",
                        activeTab === 'crypto'
                            ? "bg-primary/10 text-primary border-b-2 border-primary"
                            : "text-muted hover:text-text hover:bg-slate-700/30"
                    )}
                >
                    <Bitcoin className="w-3 h-3" />
                    Crypto
                </button>
                <button
                    onClick={() => setActiveTab('commodities')}
                    className={clsx(
                        "flex-1 px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors",
                        activeTab === 'commodities'
                            ? "bg-primary/10 text-primary border-b-2 border-primary"
                            : "text-muted hover:text-text hover:bg-slate-700/30"
                    )}
                >
                    <Coins className="w-3 h-3" />
                    Gold/Silver
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto">
                {loading ? (
                    <div className="flex items-center justify-center h-full">
                        <div className="animate-pulse text-muted">Loading...</div>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-700/30">
                        {activeTab === 'crypto' && cryptos.map(crypto => (
                            <div
                                key={crypto.symbol}
                                onClick={() => selectStock(crypto.symbol)}
                                className="p-3 hover:bg-slate-700/20 transition-colors cursor-pointer group"
                            >
                                <div className="flex items-center justify-between group-hover:translate-x-1 transition-transform">
                                    <div className="flex items-center gap-2">
                                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-yellow-500 flex items-center justify-center text-white text-xs font-bold">
                                            {crypto.symbol.slice(0, 2)}
                                        </div>
                                        <div>
                                            <div className="text-sm font-medium">{crypto.symbol}</div>
                                            <div className="text-[10px] text-muted">{crypto.name}</div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-mono font-medium">
                                            ${crypto.price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </div>
                                        <div className={clsx(
                                            "text-xs font-mono flex items-center justify-end gap-0.5",
                                            crypto.changePercent >= 0 ? 'text-success' : 'text-danger'
                                        )}>
                                            {crypto.changePercent >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                            {crypto.changePercent?.toFixed(2)}%
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-2 flex justify-between text-[10px] text-muted">
                                    <span>MCap: {formatMarketCap(crypto.marketCap)}</span>
                                    <span>Vol: {formatMarketCap(crypto.volume)}</span>
                                </div>
                            </div>
                        ))}

                        {activeTab === 'commodities' && commodities.map(commodity => (
                            <div
                                key={commodity.symbol}
                                onClick={() => selectStock(commodity.symbol)}
                                className="p-3 hover:bg-slate-700/20 transition-colors cursor-pointer group"
                            >
                                <div className="flex items-center justify-between group-hover:translate-x-1 transition-transform">
                                    <div className="flex items-center gap-2">
                                        <div className={clsx(
                                            "w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold",
                                            commodity.name === 'Gold' ? "bg-gradient-to-br from-yellow-400 to-yellow-600" :
                                                commodity.name === 'Silver' ? "bg-gradient-to-br from-slate-300 to-slate-500" :
                                                    "bg-gradient-to-br from-slate-600 to-slate-800"
                                        )}>
                                            {commodity.name === 'Gold' ? '🥇' : commodity.name === 'Silver' ? '🥈' : '🛢️'}
                                        </div>
                                        <div>
                                            <div className="text-sm font-medium">{commodity.name}</div>
                                            <div className="text-[10px] text-muted font-mono">{commodity.symbol}</div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-mono font-medium">
                                            ${commodity.price?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </div>
                                        <div className={clsx(
                                            "text-xs font-mono flex items-center justify-end gap-0.5",
                                            commodity.changePercent >= 0 ? 'text-success' : 'text-danger'
                                        )}>
                                            {commodity.changePercent >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                            {commodity.changePercent?.toFixed(2)}%
                                        </div>
                                    </div>
                                </div>
                                <div className="mt-2 flex justify-between text-[10px] text-muted">
                                    <span>Low: ${commodity.dayLow?.toFixed(2)}</span>
                                    <span>High: ${commodity.dayHigh?.toFixed(2)}</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
