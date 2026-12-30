import { useState, useEffect } from 'react';
import { Bitcoin, RefreshCw, Zap, Coins } from 'lucide-react';
import { clsx } from 'clsx';
import { useMarketData } from '../context/MarketDataContext';
import { getCryptoData, getCommoditiesData } from '../services/apiService';

interface AssetData {
    symbol: string;
    name: string;
    price: number;
    priceDisplay: string;
    change24h: number;
    changePercent24h: number | null; // Percent
    type: 'CRYPTO' | 'COMMODITY';
    chartColor: string;
    // New Fields
    dayHigh?: number;
    dayLow?: number;
    volume?: number;
    avgVolume?: number;
    fiftyDayAvg?: number;
}



export function CryptoAnalysisPanel() {
    const { selectedSymbol } = useMarketData();
    const [assets, setAssets] = useState<AssetData[]>([]);
    const [selectedAsset, setSelectedAsset] = useState<string>('');
    const [loading, setLoading] = useState(true);

    // Sync from global context
    useEffect(() => {
        if (selectedSymbol) {
            const matched = assets.find(a => a.symbol === selectedSymbol || a.symbol.includes(selectedSymbol));
            if (matched) setSelectedAsset(matched.symbol);
        }
    }, [selectedSymbol, assets]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [cryptoResult, commodityResult] = await Promise.allSettled([
                getCryptoData(),
                getCommoditiesData()
            ]);
            const cryptoPayload = cryptoResult.status === 'fulfilled' ? cryptoResult.value as any : null;
            const commodityPayload = commodityResult.status === 'fulfilled' ? commodityResult.value as any : null;
            const cryptoRows = Array.isArray(cryptoPayload) ? cryptoPayload : (Array.isArray(cryptoPayload?.data) ? cryptoPayload.data : []);
            const commodityRows = Array.isArray(commodityPayload) ? commodityPayload : (Array.isArray(commodityPayload?.data) ? commodityPayload.data : []);
            const merged: AssetData[] = [];

            cryptoRows.forEach((item: any) => {
                const priceINR = Number(item?.priceINR);
                if (!item?.symbol || !Number.isFinite(priceINR) || priceINR <= 0) return;
                const changePercent = Number.isFinite(Number(item.changePercent)) ? Number(item.changePercent) : null;
                merged.push({
                    symbol: String(item.symbol),
                    name: String(item.name || item.symbol),
                    price: priceINR,
                    priceDisplay: priceINR.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }),
                    change24h: changePercent === null ? 0 : priceINR * changePercent / 100,
                    changePercent24h: changePercent,
                    type: 'CRYPTO',
                    chartColor: 'amber',
                    volume: Number.isFinite(Number(item.volume)) ? Number(item.volume) : undefined
                });
            });

            commodityRows.forEach((item: any) => {
                const priceINR = Number(item?.priceINR);
                // Do not convert USD commodity quotes with an assumed FX rate.
                if (!item?.symbol || !Number.isFinite(priceINR) || priceINR <= 0) return;
                const changePercent = Number.isFinite(Number(item.changePercent)) ? Number(item.changePercent) : null;
                merged.push({
                    symbol: String(item.symbol),
                    name: String(item.name || item.symbol),
                    price: priceINR,
                    priceDisplay: priceINR.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }),
                    change24h: changePercent === null ? 0 : priceINR * changePercent / 100,
                    changePercent24h: changePercent,
                    type: 'COMMODITY',
                    chartColor: 'yellow',
                    dayHigh: Number.isFinite(Number(item.dayHigh)) ? Number(item.dayHigh) : undefined,
                    dayLow: Number.isFinite(Number(item.dayLow)) ? Number(item.dayLow) : undefined
                });
            });

            setAssets(merged);
            setSelectedAsset(current => merged.some(asset => asset.symbol === current) ? current : (merged[0]?.symbol || ''));
        } catch (error) {
            console.error('Error fetching verified asset data:', error);
            setAssets([]);
            setSelectedAsset('');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 60000);
        return () => clearInterval(interval);
    }, []);


    return (
        <div className="h-full flex flex-col bg-slate-900/50 rounded-lg border border-slate-700/50 backdrop-blur-sm">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                    <Bitcoin className="w-4 h-4" />
                    Global Asset Analysis
                </h2>
                <div className="flex gap-2">
                    <button
                        onClick={fetchData}
                        disabled={loading}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    >
                        <RefreshCw className={clsx("w-4 h-4 text-slate-400", loading && "animate-spin")} />
                    </button>
                </div>
            </div>

            {/* Unified Ribbon Selector */}
            <div className="p-3 border-b border-slate-700/50 flex gap-2 overflow-x-auto no-scrollbar pb-4" style={{ scrollbarWidth: 'none' }}>
                {assets.map(asset => (
                    <button
                        key={asset.symbol}
                        onClick={() => setSelectedAsset(asset.symbol)}
                        className={clsx(
                            "flex-shrink-0 w-32 p-3 rounded-lg border text-left transition-all relative overflow-hidden group",
                            selectedAsset === asset.symbol
                                ? "bg-slate-800 border-amber-500/50 shadow-lg shadow-amber-900/20"
                                : "bg-slate-800/30 border-slate-700 hover:border-slate-500 hover:bg-slate-700/30"
                        )}
                    >
                        {/* Type Icon Background */}
                        <div className="absolute -right-2 -top-2 opacity-5 rotate-12">
                            {asset.type === 'CRYPTO' ? <Bitcoin size={48} /> : <Coins size={48} />}
                        </div>

                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold text-slate-400">{asset.symbol}</span>
                            {asset.type === 'CRYPTO' ? <Zap className="w-3 h-3 text-amber-400" /> : <Coins className="w-3 h-3 text-yellow-400" />}
                        </div>

                        <div className="text-sm font-bold truncate text-slate-200">{asset.name}</div>

                        <div className="mt-2 flex items-baseline justify-between">
                            <span className="text-xs font-mono text-slate-300">{asset.priceDisplay}</span>
                            <span className={clsx("text-[10px]", asset.changePercent24h === null ? 'text-slate-500' :
                                asset.changePercent24h >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                                {asset.changePercent24h === null ? 'N/A' :
                                    `${asset.changePercent24h >= 0 ? '+' : ''}${asset.changePercent24h.toFixed(1)}%`}
                            </span>
                        </div>
                    </button>
                ))}
            </div>

            {/* Signal status: history, IV, and verified flow data are not connected. */}
            <div className="flex-1 overflow-auto p-4">
                {assets.length === 0 ? (
                    <div className="max-w-xl mx-auto mt-10 rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-center">
                        <h3 className="text-sm font-bold text-amber-300">Verified market data unavailable</h3>
                        <p className="mt-2 text-xs text-slate-400">
                            No current provider quotes with an INR conversion rate were returned. The dashboard will not insert placeholder coin prices, market sentiment, whale activity or BUY/SELL signals.
                        </p>
                    </div>
                ) : (
                    <div className="max-w-4xl mx-auto rounded-xl border border-slate-700/50 bg-slate-800/30 p-5 space-y-3">
                        <div className="text-sm font-bold text-slate-200">Market data loaded</div>
                        <div className="text-xs text-slate-400">
                            The list contains provider quotes. This screen does not yet have a verified historical indicator model, derivatives flow feed, exchange-level whale trades or a validated crypto sentiment index.
                        </div>
                        <div className="text-xs font-bold text-amber-300">
                            BUY / SELL recommendation: unavailable. No trade signal is generated from a single daily percentage change.
                        </div>
                        {assets.filter(asset => asset.symbol === selectedAsset).map(asset => (
                            <div key={asset.symbol} className="grid grid-cols-2 gap-3 border-t border-slate-700/50 pt-3">
                                <div>
                                    <div className="text-[10px] text-slate-500 uppercase">Selected asset</div>
                                    <div className="text-sm font-bold text-white">{asset.name} ({asset.symbol})</div>
                                </div>
                                <div>
                                    <div className="text-[10px] text-slate-500 uppercase">Provider price</div>
                                    <div className="text-sm font-mono text-white">{asset.priceDisplay}</div>
                                </div>
                                <div>
                                    <div className="text-[10px] text-slate-500 uppercase">24h change</div>
                                    <div className={clsx("text-sm font-mono", (asset.changePercent24h ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400')}>
                                        {asset.changePercent24h === null ? 'N/A' : `${asset.changePercent24h > 0 ? '+' : ''}${asset.changePercent24h.toFixed(2)}%`}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 border-t border-slate-700/50 text-[10px] text-slate-500 flex items-center justify-between bg-slate-900/20">
                <span className="flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-400" />
                    {loading ? 'Refreshing provider quotes...' : assets.length > 0 ? 'Provider quote data loaded' : 'Provider data unavailable'}
                </span>
                <span>
                    {selectedAsset || 'No asset selected'} • Directional model unavailable
                </span>
            </div>
        </div>
    );
}
