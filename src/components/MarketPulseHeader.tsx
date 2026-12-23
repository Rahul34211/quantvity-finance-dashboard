import { useState, useEffect, memo } from 'react';
import { TrendingUp, TrendingDown, Activity, Wifi, WifiOff, Clock, Globe } from 'lucide-react';
import { clsx } from 'clsx';

interface MarketIndex {
    symbol: string;
    name: string;
    value: number;
    change: number;
    changePercent: number;
}

interface MarketStatus {
    isOpen: boolean;
    session: 'PRE_MARKET' | 'OPEN' | 'CLOSED' | 'AFTER_HOURS';
    nextEvent: string;
}

const MARKET_INDICES: MarketIndex[] = [
    { symbol: 'NIFTY', name: 'NIFTY 50', value: 24850.25, change: 125.50, changePercent: 0.51 },
    { symbol: 'SENSEX', name: 'SENSEX', value: 82145.80, change: 385.25, changePercent: 0.47 },
    { symbol: 'BANKNIFTY', name: 'BANK NIFTY', value: 53280.15, change: -120.35, changePercent: -0.23 },
    { symbol: 'SGX', name: 'SGX NIFTY', value: 24875.00, change: 45.00, changePercent: 0.18 },
];

function getMarketStatus(): MarketStatus {
    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const day = now.getDay();

    // Weekend
    if (day === 0 || day === 6) {
        return { isOpen: false, session: 'CLOSED', nextEvent: 'Opens Monday 9:15 AM' };
    }

    const time = hours * 60 + minutes;
    const preMarketStart = 9 * 60; // 9:00 AM
    const marketOpen = 9 * 60 + 15; // 9:15 AM
    const marketClose = 15 * 60 + 30; // 3:30 PM

    if (time < preMarketStart) {
        return { isOpen: false, session: 'CLOSED', nextEvent: 'Pre-market at 9:00 AM' };
    } else if (time < marketOpen) {
        return { isOpen: false, session: 'PRE_MARKET', nextEvent: 'Opens at 9:15 AM' };
    } else if (time < marketClose) {
        return { isOpen: true, session: 'OPEN', nextEvent: 'Closes at 3:30 PM' };
    } else {
        return { isOpen: false, session: 'CLOSED', nextEvent: 'Opens tomorrow 9:15 AM' };
    }
}

function FearGreedGauge({ value }: { value: number }) {
    const getLabel = (v: number) => {
        if (v <= 25) return 'Extreme Fear';
        if (v <= 40) return 'Fear';
        if (v <= 60) return 'Neutral';
        if (v <= 75) return 'Greed';
        return 'Extreme Greed';
    };

    const getColor = (v: number) => {
        if (v <= 25) return 'text-red-400';
        if (v <= 40) return 'text-orange-400';
        if (v <= 60) return 'text-yellow-400';
        if (v <= 75) return 'text-lime-400';
        return 'text-green-400';
    };

    return (
        <div className="flex items-center gap-2">
            <div className="w-16 h-1.5 bg-gradient-to-r from-red-500 via-yellow-500 to-green-500 rounded-full relative">
                <div
                    className="absolute top-1/2 -translate-y-1/2 w-2 h-2 bg-white rounded-full shadow-lg transition-all duration-500"
                    style={{ left: `${value}%` }}
                />
            </div>
            <span className={clsx("text-[10px] font-semibold", getColor(value))}>
                {getLabel(value)}
            </span>
        </div>
    );
}

export const MarketPulseHeader = memo(function MarketPulseHeader() {
    const [indices, setIndices] = useState<MarketIndex[]>(MARKET_INDICES);
    const [marketStatus, setMarketStatus] = useState<MarketStatus>(getMarketStatus());
    const [fearGreed, setFearGreed] = useState(58);
    const [time, setTime] = useState(new Date());
    const [isConnected, setIsConnected] = useState(true);

    useEffect(() => {
        const timer = setInterval(() => {
            setTime(new Date());
            setMarketStatus(getMarketStatus());
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    // Simulate live price updates
    useEffect(() => {
        const priceTimer = setInterval(() => {
            setIndices(prev => prev.map(idx => ({
                ...idx,
                value: idx.value + (Math.random() - 0.5) * idx.value * 0.0005,
                change: idx.change + (Math.random() - 0.5) * 2,
                changePercent: idx.changePercent + (Math.random() - 0.5) * 0.02
            })));
        }, 2000);

        return () => clearInterval(priceTimer);
    }, []);

    return (
        <div className="glass-card px-4 py-2 mb-2 flex items-center justify-between">
            {/* Market Status */}
            <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                    <div className={clsx(
                        "w-2 h-2 rounded-full",
                        marketStatus.isOpen ? "bg-green-400 pulse-live" : "bg-slate-500"
                    )} />
                    <span className={clsx(
                        "text-xs font-semibold",
                        marketStatus.isOpen ? "text-green-400" : "text-slate-400"
                    )}>
                        {marketStatus.session.replace('_', ' ')}
                    </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-muted">
                    <Clock className="w-3 h-3" />
                    {time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </div>
            </div>

            {/* Market Indices */}
            <div className="flex items-center gap-6">
                {indices.map(idx => (
                    <div key={idx.symbol} className="flex items-center gap-2 group">
                        <span className="text-[10px] text-muted uppercase font-medium">{idx.symbol}</span>
                        <span className="text-xs font-mono font-semibold">
                            {idx.value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                        </span>
                        <div className={clsx(
                            "flex items-center gap-0.5 text-[10px] font-semibold",
                            idx.changePercent >= 0 ? "value-positive" : "value-negative"
                        )}>
                            {idx.changePercent >= 0 ? (
                                <TrendingUp className="w-3 h-3" />
                            ) : (
                                <TrendingDown className="w-3 h-3" />
                            )}
                            {idx.changePercent >= 0 ? '+' : ''}{idx.changePercent.toFixed(2)}%
                        </div>
                    </div>
                ))}
            </div>

            {/* Right Section */}
            <div className="flex items-center gap-4">
                {/* Fear & Greed */}
                <div className="flex items-center gap-2">
                    <Activity className="w-3 h-3 text-muted" />
                    <FearGreedGauge value={fearGreed} />
                </div>

                {/* Global Markets */}
                <div className="flex items-center gap-1 text-[10px] text-muted">
                    <Globe className="w-3 h-3" />
                    <span>US: ▲0.3%</span>
                    <span className="text-slate-600">|</span>
                    <span>EU: ▼0.1%</span>
                    <span className="text-slate-600">|</span>
                    <span>ASIA: ▲0.2%</span>
                </div>

                {/* Connection Status */}
                <div className={clsx(
                    "flex items-center gap-1",
                    isConnected ? "text-green-400" : "text-red-400"
                )}>
                    {isConnected ? (
                        <Wifi className="w-3 h-3" />
                    ) : (
                        <WifiOff className="w-3 h-3" />
                    )}
                    <span className="text-[10px] font-medium">
                        {isConnected ? 'LIVE' : 'OFFLINE'}
                    </span>
                </div>
            </div>
        </div>
    );
});
