import { useState } from 'react';
import { useMarketData } from '../context/MarketDataContext';
import { clsx } from 'clsx';
import { Tabs } from './Tabs';
import { Wifi, WifiOff } from 'lucide-react';

export function Watchlist() {
    const { watchlist: stocks, selectStock, selectedSymbol } = useMarketData();
    const [filter, setFilter] = useState('Stocks');

    const filteredStocks = (stocks || []).filter((stock: any) => {
        if (filter === 'Stocks') return stock.type === 'EQUITY';
        if (filter === 'Crypto') return stock.type === 'CRYPTO';
        if (filter === 'Commodities') return stock.type === 'COMMODITY';
        return true;
    });

    return (
        <div className="h-full flex flex-col">
            <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-[10px] font-black text-muted uppercase tracking-[0.2em]">Watchlist</h2>
                <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full pulse-live" />
                    <span className="text-[8px] text-muted font-bold tracking-widest uppercase">Live Core</span>
                </div>
            </div>

            <div className="mb-3">
                <Tabs
                    tabs={['Stocks', 'Crypto', 'Commodities']}
                    activeTab={filter}
                    onChange={setFilter}
                />
            </div>

            <div className="space-y-1.5 overflow-y-auto flex-1 custom-scrollbar pr-0.5">
                {filteredStocks.length === 0 ? (
                    <div className="text-center text-muted text-[10px] py-12 flex flex-col items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-slate-800/50 flex items-center justify-center">
                            <WifiOff className="w-4 h-4 opacity-20" />
                        </div>
                        <span>Initializing Data Stream...</span>
                    </div>
                ) : (
                    filteredStocks.map((stock: any) => (
                        <div
                            key={stock.symbol}
                            onClick={() => {
                                selectStock(stock.symbol);
                                window.dispatchEvent(new CustomEvent('navigate-to-stock', { detail: { symbol: stock.symbol } }));
                            }}
                            className={clsx(
                                "p-2.5 rounded-lg border cursor-pointer group transition-all relative",
                                selectedSymbol === stock.symbol
                                    ? "bg-primary/10 border-primary/50 shadow-[inset_0_0_15px_rgba(59,130,246,0.1)]"
                                    : "bg-[#1c2135]/30 border-slate-800/50 hover:border-slate-700 hover:bg-[#1c2135]/50"
                            )}
                        >
                            {/* Price Source Badge */}
                            <div className="absolute top-2 right-2 flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                                {stock.priceSource === 'LIVE' ? (
                                    <span className="flex items-center gap-0.5 px-1 py-0.5 bg-green-500/10 text-green-400 text-[7px] font-black rounded uppercase tracking-tighter border border-green-500/20">
                                        <Wifi className="w-2 h-2" />
                                        LIVE
                                    </span>
                                ) : (
                                    <span className="flex items-center gap-0.5 px-1 py-0.5 bg-slate-800 text-muted text-[7px] font-black rounded uppercase tracking-tighter border border-slate-700">
                                        <WifiOff className="w-2 h-2" />
                                        SIM
                                    </span>
                                )}
                            </div>

                            <div className="flex justify-between items-center">
                                <div className="min-w-0 flex-1">
                                    <div className="font-mono font-bold text-xs group-hover:text-primary transition-colors truncate pr-14">
                                        {stock.symbol}
                                    </div>
                                    <div className="text-[10px] text-muted truncate pr-2 opacity-60 group-hover:opacity-100 transition-opacity">
                                        {stock.name}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="font-mono text-xs font-bold text-text">
                                        {stock.type === 'EQUITY' ? '₹' : '$'}
                                        {stock.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                    <div className={clsx(
                                        "text-[10px] font-bold mt-0.5",
                                        stock.change >= 0 ? "text-green-400" : "text-red-400"
                                    )}>
                                        {stock.change >= 0 ? '▲' : '▼'}
                                        {stock.changePercent?.toFixed(2) || '0.00'}%
                                    </div>
                                </div>
                            </div>
                        </div>
                    )))}
            </div>

            {/* Bottom Sync Info */}
            <div className="pt-2 mt-2 border-t border-slate-800/50 flex items-center justify-between text-[8px] px-1">
                <div className="text-muted flex items-center gap-1">
                    <div className="w-1 h-1 bg-green-500 rounded-full" />
                    SYNCED
                </div>
                <div className="text-muted opacity-40 uppercase tracking-widest">
                    Last Tick: Just Now
                </div>
            </div>
        </div>
    );
}
