import { useState, useEffect, memo } from 'react';
import {
    Activity, Calculator, Minus
} from 'lucide-react';
import { clsx } from 'clsx';
import type { OptionPricing } from '../services/optionsPricingEngine';

interface OptionRow {
    strike: number;
    call: OptionPricing & { oi: number; changeoi: number; volume: number };
    put: OptionPricing & { oi: number; changeoi: number; volume: number };
}

// Format numbers
const fmtNum = (n: number) => n.toLocaleString('en-IN');
const fmtPrice = (n: number) => n.toFixed(2);
const fmtGreeks = (n: number) => n.toFixed(4);

// Strike Row Component
const ChainRow = memo(function ChainRow({
    row,
    spotPrice,
    showGreeks,
    onSelect
}: {
    row: OptionRow;
    spotPrice: number;
    showGreeks: boolean;
    onSelect: (type: 'call' | 'put', strike: number, price: number, delta: number) => void;
}) {
    const isATM = Math.abs(row.strike - spotPrice) < (spotPrice * 0.005);
    const isCallITM = row.strike < spotPrice;
    const isPutITM = row.strike > spotPrice;

    return (
        <div className={clsx(
            "grid grid-cols-[1fr_80px_1fr] text-[11px] border-b border-slate-800/50 hover:bg-slate-800/50 transition-colors cursor-pointer group",
            isATM && "bg-slate-800/30"
        )}>
            {/* CALLS SIDE */}
            <div className={clsx(
                "grid grid-cols-6 items-center text-right pr-4 border-r border-slate-800/50",
                isCallITM ? "bg-primary/5" : ""
            )} onClick={() => onSelect('call', row.strike, row.call.price, row.call.greeks.delta)}>
                {showGreeks ? (
                    <>
                        <span className="text-slate-400">{fmtGreeks(row.call.greeks.delta)}</span>
                        <span className="text-slate-400">{fmtGreeks(row.call.greeks.theta)}</span>
                        <span className="text-slate-400">{fmtGreeks(row.call.greeks.vega)}</span>
                        <span className="text-slate-400">{fmtGreeks(row.call.greeks.gamma)}</span>
                        <span className="text-amber-400 font-mono">{row.call.iv.toFixed(1)}%</span>
                        <span className={clsx("font-bold font-mono", isCallITM ? "text-primary" : "text-slate-300")}>
                            {fmtPrice(row.call.price)}
                        </span>
                    </>
                ) : (
                    <>
                        <span className="text-slate-400">{fmtNum(row.call.oi)}</span>
                        <span className={clsx(row.call.changeoi > 0 ? "text-green-400" : "text-red-400")}>
                            {row.call.changeoi > 0 ? '+' : ''}{fmtNum(row.call.changeoi)}
                        </span>
                        <span className="text-slate-500">{fmtNum(row.call.volume)}</span>
                        <span className="text-amber-400 font-mono">{row.call.iv.toFixed(1)}</span>
                        <span className="text-slate-300">—</span> {/* Mocking Change */}
                        <span className={clsx("font-bold font-mono text-sm", isCallITM ? "text-primary" : "text-slate-300")}>
                            {fmtPrice(row.call.price)}
                        </span>
                    </>
                )}
            </div>

            {/* STRIKE */}
            <div className={clsx(
                "flex items-center justify-center font-bold bg-slate-900 border-x border-slate-800",
                isATM ? "text-primary bg-primary/10" : "text-white"
            )}>
                {row.strike}
            </div>

            {/* PUTS SIDE */}
            <div className={clsx(
                "grid grid-cols-6 items-center text-left pl-4 border-l border-slate-800/50",
                isPutITM ? "bg-primary/5" : ""
            )} onClick={() => onSelect('put', row.strike, row.put.price, row.put.greeks.delta)}>
                {showGreeks ? (
                    <>
                        <span className={clsx("font-bold font-mono", isPutITM ? "text-primary" : "text-slate-300")}>
                            {fmtPrice(row.put.price)}
                        </span>
                        <span className="text-amber-400 font-mono">{row.put.iv.toFixed(1)}%</span>
                        <span className="text-slate-400">{fmtGreeks(row.put.greeks.delta)}</span>
                        <span className="text-slate-400">{fmtGreeks(row.put.greeks.theta)}</span>
                        <span className="text-slate-400">{fmtGreeks(row.put.greeks.vega)}</span>
                        <span className="text-slate-400">{fmtGreeks(row.put.greeks.gamma)}</span>
                    </>
                ) : (
                    <>
                        <span className={clsx("font-bold font-mono text-sm", isPutITM ? "text-primary" : "text-slate-300")}>
                            {fmtPrice(row.put.price)}
                        </span>
                        <span className="text-slate-300">—</span>
                        <span className="text-amber-400 font-mono">{row.put.iv.toFixed(1)}</span>
                        <span className="text-slate-500">{fmtNum(row.put.volume)}</span>
                        <span className={clsx(row.put.changeoi > 0 ? "text-green-400" : "text-red-400")}>
                            {row.put.changeoi > 0 ? '+' : ''}{fmtNum(row.put.changeoi)}
                        </span>
                        <span className="text-slate-400">{fmtNum(row.put.oi)}</span>
                    </>
                )}
            </div>
        </div>
    );
});

// Strategy Builder Component
const StrategyBuilder = memo(function StrategyBuilder({ selectedLegs, onRemove }: { selectedLegs: any[], onRemove: (id: string) => void }) {
    if (selectedLegs.length === 0) return null;

    const totalPremium = selectedLegs.reduce((sum, leg) => sum + (leg.action === 'buy' ? -leg.price : leg.price), 0);
    const totalDelta = selectedLegs.reduce((sum, leg) => sum + leg.delta, 0);

    return (
        <div className="bg-slate-900 border-t border-slate-800 p-4 animate-in slide-in-from-bottom duration-300">
            <div className="flex items-start justify-between">
                <div>
                    <h3 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                        <Calculator className="w-4 h-4 text-primary" />
                        Strategy Builder
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {selectedLegs.map(leg => (
                            <div key={leg.id} className="flex items-center gap-2 bg-slate-800 rounded px-2 py-1 text-xs border border-slate-700">
                                <span className={leg.type === 'call' ? 'text-green-400' : 'text-red-400 uppercase font-bold'}>
                                    {leg.type}
                                </span>
                                <span className="font-mono">{leg.strike}</span>
                                <span className="text-slate-400">@</span>
                                <span className="font-mono text-white">{leg.price.toFixed(2)}</span>
                                <button onClick={() => onRemove(leg.id)} className="hover:text-red-400 ml-1">
                                    <Minus className="w-3 h-3" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="text-right">
                    <div className="text-xs text-slate-500 mb-1">Net Premium</div>
                    <div className={clsx("text-lg font-bold font-mono", totalPremium > 0 ? "text-green-400" : "text-red-400")}>
                        {totalPremium > 0 ? 'Credit ' : 'Debit '}
                        {Math.abs(totalPremium).toFixed(2)}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">
                        Delta: <span className="text-white">{totalDelta.toFixed(2)}</span>
                    </div>
                </div>
            </div>

            <div className="mt-3 flex gap-2">
                <button disabled className="flex-1 bg-slate-800 text-slate-500 py-1.5 rounded text-xs font-semibold cursor-not-allowed">
                    Payoff analysis not implemented
                </button>
                <button disabled className="flex-1 bg-slate-800 text-slate-500 py-1.5 rounded text-xs font-semibold cursor-not-allowed">
                    Broker execution not connected
                </button>
            </div>
        </div>
    );
});

export default function OptionsChainPanel() {
    const [symbol, setSymbol] = useState('NIFTY');
    const [spotPrice, setSpotPrice] = useState<number | null>(null);
    const [chainStatus, setChainStatus] = useState('LOADING');
    const [chainWarning, setChainWarning] = useState('Loading theoretical option values...');
    const [expiry, setExpiry] = useState(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    const [showGreeks, setShowGreeks] = useState(false);
    const [chain, setChain] = useState<OptionRow[]>([]);
    const [selectedLegs, setSelectedLegs] = useState<any[]>([]);

    // Load initial data
    useEffect(() => {
        const loadChain = async () => {
            try {
                const response = await fetch(`/api/options/${symbol}?expiry=${encodeURIComponent(expiry)}`);
                if (!response.ok) throw new Error(`Options service returned HTTP ${response.status}`);
                const data = await response.json();
                setChain(Array.isArray(data.chain) ? data.chain : []);
                setSpotPrice(Number.isFinite(data.spotPrice) ? data.spotPrice : null);
                setChainStatus(data.dataStatus || 'UNAVAILABLE');
                setChainWarning(data.warning || 'Option market data is unavailable.');
            } catch (e) {
                console.error("Failed to load options chain:", e);
                setChain([]);
                setSpotPrice(null);
                setChainStatus('UNAVAILABLE');
                setChainWarning('Option data could not be loaded. No fallback prices are generated.');
            }
        };

        loadChain();
        const interval = setInterval(loadChain, 60000); // Poll every minute
        return () => clearInterval(interval);
    }, [symbol, expiry]);

    // Handle adding legs
    const handleSelect = (type: 'call' | 'put', strike: number, price: number, delta: number) => {
        setSelectedLegs(prev => [...prev, {
            id: Date.now().toString(),
            type,
            strike,
            price,
            action: 'buy', // default to buy
            delta
        }]);
    };

    return (
        <div className="h-full flex flex-col bg-[#0a0c14]">
            {/* Header */}
            <div className="h-14 px-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <Activity className="w-5 h-5 text-primary" />
                        <h2 className="text-sm font-bold text-white">Options Chain</h2>
                    </div>

                    {/* Symbol Selector */}
                    <div className="flex items-center bg-slate-800 rounded-lg p-1 border border-slate-700">
                        <button className="px-3 py-1 bg-primary text-white rounded text-xs font-bold shadow-sm" onClick={() => setSymbol('NIFTY')}>NIFTY</button>
                        <button className="px-3 py-1 text-slate-400 hover:text-white rounded text-xs font-medium transition-colors" onClick={() => setSymbol('BANKNIFTY')}>BANKNIFTY</button>
                    </div>

                    {/* Expiry Selector */}
                    <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-500">Expiry:</span>
                        <select
                            value={expiry}
                            onChange={(e) => setExpiry(e.target.value)}
                            className="bg-slate-800 border border-slate-700 text-white rounded px-2 py-1 outline-none focus:border-primary"
                        >
                            <option value={new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}>Current Week</option>
                            <option value={new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}>Next Week</option>
                            <option value={new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}>Monthly</option>
                        </select>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-right mr-4">
                        <div className="text-[10px] text-slate-500">Spot Price</div>
                        <div className="text-sm font-bold text-white font-mono">
                            {spotPrice === null ? 'N/A' : spotPrice.toLocaleString()}
                        </div>
                        <div className="text-[9px] text-amber-300">{chainStatus === 'THEORETICAL_MODEL' ? 'THEORETICAL MODEL' : chainStatus}</div>
                    </div>

                    <button
                        onClick={() => setShowGreeks(!showGreeks)}
                        className={clsx(
                            "flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors",
                            showGreeks
                                ? "bg-primary/20 border-primary text-primary"
                                : "bg-slate-800 border-slate-700 text-slate-400 hover:text-white"
                        )}
                    >
                        <Calculator className="w-3 h-3" />
                        Greeks
                    </button>
                </div>
            </div>

            <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-[10px] text-amber-300">
                {chainStatus === 'THEORETICAL_MODEL'
                    ? 'Modelled Black-Scholes values only. IV is assumed at 15%; OI is illustrative and volume is not supplied. These are not exchange quotes.'
                    : chainWarning}
            </div>
            {/* Column Headers */}
            <div className="grid grid-cols-[1fr_80px_1fr] text-[10px] font-bold text-slate-500 bg-slate-900 border-b border-slate-800 py-2">
                <div className="grid grid-cols-6 text-right pr-4">
                    {showGreeks ? (
                        <>
                            <span>Delta</span>
                            <span>Theta</span>
                            <span>Vega</span>
                            <span>Gamma</span>
                            <span>IV%</span>
                            <span>LTP</span>
                        </>
                    ) : (
                        <>
                            <span>OI</span>
                            <span>Chg OI</span>
                            <span>Vol</span>
                            <span>IV</span>
                            <span>Chg%</span>
                            <span>LTP</span>
                        </>
                    )}
                </div>
                <div className="text-center">STRIKE</div>
                <div className="grid grid-cols-6 text-left pl-4">
                    {showGreeks ? (
                        <>
                            <span>LTP</span>
                            <span>IV%</span>
                            <span>Delta</span>
                            <span>Theta</span>
                            <span>Vega</span>
                            <span>Gamma</span>
                        </>
                    ) : (
                        <>
                            <span>LTP</span>
                            <span>Chg%</span>
                            <span>IV</span>
                            <span>Vol</span>
                            <span>Chg OI</span>
                            <span>OI</span>
                        </>
                    )}
                </div>
            </div>

            {/* Chain Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#0d1117]">
                {chain.length > 0 && spotPrice !== null ? chain.map((row) => (
                    <ChainRow
                        key={row.strike}
                        row={row}
                        spotPrice={spotPrice}
                        showGreeks={showGreeks}
                        onSelect={handleSelect}
                    />
                )) : (
                    <div className="p-8 text-center text-sm text-slate-500">{chainWarning}</div>
                )}
            </div>

            {/* Strategy Builder Panel */}
            <StrategyBuilder
                selectedLegs={selectedLegs}
                onRemove={(id) => setSelectedLegs(l => l.filter(x => x.id !== id))}
            />
        </div>
    );
}
