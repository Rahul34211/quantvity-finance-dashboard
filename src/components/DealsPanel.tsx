import { useState, useEffect } from 'react';
import { getBulkDeals, getInsiderTrades } from '../services/apiService';
import { RefreshCw, Users, BadgeIndianRupee } from 'lucide-react';
import { clsx } from 'clsx';

interface Deal {
    date: string;
    symbol: string;
    clientName: string;
    type: 'BUY' | 'SELL';
    quantity: number;
    price: number;
    value?: number; // Calculated or from API
    simulated?: boolean;
}

export function DealsPanel() {
    const [activeTab, setActiveTab] = useState<'bulk' | 'insider'>('bulk');
    const [deals, setDeals] = useState<Deal[]>([]);
    const [loading, setLoading] = useState(false);
    const [dataWarning, setDataWarning] = useState('');

    useEffect(() => {
        fetchData();
    }, [activeTab]);

    const fetchData = async () => {
        setLoading(true);
        setDataWarning('');
        try {
            let rawData: any[] = [];
            if (activeTab === 'bulk') {
                rawData = await getBulkDeals() as any[];
                // Normalize bulk deals: side -> type
                setDeals((rawData || []).map((d: any) => ({
                    date: d.date,
                    symbol: d.symbol,
                    clientName: d.clientName || d.client || 'Unknown',
                    type: (d.side || d.type || 'BUY').toUpperCase() as 'BUY' | 'SELL',
                    simulated: Boolean(d.simulated),
                    quantity: Number(d.quantity) || 0,
                    price: Number(d.price) || 0,
                    value: d.value
                })));
            } else {
                rawData = await getInsiderTrades() as any[];
                // Normalize insider trades: transactionType -> type, insiderName -> clientName, company -> symbol, shares -> quantity
                setDeals((rawData || []).map((d: any) => ({
                    date: d.date,
                    symbol: d.company || d.symbol || 'N/A',
                    clientName: d.insiderName || d.clientName || 'Unknown',
                    type: (d.transactionType || d.type || 'BUY').toUpperCase() as 'BUY' | 'SELL',
                    simulated: Boolean(d.simulated),
                    quantity: Number(d.shares || d.quantity) || 0,
                    price: d.value && d.shares ? Number(d.value / d.shares) : 0,
                    value: Number(d.value) || 0
                })));
            }
        } catch (error) {
            console.error("Failed to fetch deals", error);
            setDeals([]);
            setDataWarning('Deal activity provider is unavailable. No live institutional activity is being shown.');
        }
        setLoading(false);
    };

    const formatValue = (val: number) => {
        if (val === null || val === undefined || isNaN(val)) return '₹0';
        if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
        if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
        return `₹${val.toLocaleString()}`;
    };

    return (
        <div className="h-full flex flex-col bg-slate-950/50">
            {/* Header */}
            <div className="px-6 py-4 flex items-center justify-between border-b border-slate-800/50 bg-slate-900/20">
                <div className="flex items-center gap-4">
                    <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                        {activeTab === 'bulk' ? <BadgeIndianRupee className="w-5 h-5 text-primary" /> : <Users className="w-5 h-5 text-purple-400" />}
                        {activeTab === 'bulk' ? 'Bulk & Block Deals' : 'Insider Trades'}
                    </h2>
                    <div className="bg-slate-800 rounded-lg p-1 flex items-center">
                        <button
                            onClick={() => setActiveTab('bulk')}
                            className={clsx(
                                "px-3 py-1 text-xs font-bold rounded transition-colors",
                                activeTab === 'bulk' ? "bg-primary text-white" : "text-slate-400 hover:text-white"
                            )}
                        >
                            Bulk Deals
                        </button>
                        <button
                            onClick={() => setActiveTab('insider')}
                            className={clsx(
                                "px-3 py-1 text-xs font-bold rounded transition-colors",
                                activeTab === 'insider' ? "bg-purple-600 text-white" : "text-slate-400 hover:text-white"
                            )}
                        >
                            Insider Trades
                        </button>
                    </div>
                </div>
                <button
                    onClick={fetchData}
                    disabled={loading}
                    className="p-2 hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-primary"
                >
                    <RefreshCw className={clsx("w-4 h-4", loading && "animate-spin")} />
                </button>
            </div>

            {/* Content with Simple Clean Table */}
            <div className="flex-1 overflow-auto p-4">
                {(dataWarning || deals.some(deal => deal.simulated)) && (
                    <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[10px] text-amber-300">
                        {dataWarning || 'DEMO DATA: displayed bulk-deal and insider transaction records are simulated examples, not verified exchange filings. Do not use them as institutional-flow signals.'}
                    </div>
                )}
                <div className="rounded-lg border border-slate-800 bg-slate-900/40 overflow-hidden">
                    <table className="w-full text-left text-sm text-slate-400">
                        <thead className="bg-slate-800/50 text-xs uppercase font-bold text-slate-300">
                            <tr>
                                <th className="px-4 py-3">Date</th>
                                <th className="px-4 py-3">Symbol</th>
                                <th className="px-4 py-3">Client / Insider</th>
                                <th className="px-4 py-3 text-right">Type</th>
                                <th className="px-4 py-3 text-right">Quantity</th>
                                <th className="px-4 py-3 text-right">Price</th>
                                <th className="px-4 py-3 text-right">Value (Approx)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                            {deals.length === 0 && !loading && (
                                <tr>
                                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                                        No deals found for the selected category.
                                    </td>
                                </tr>
                            )}
                            {deals.map((deal, idx) => (
                                <tr key={idx} className="hover:bg-slate-800/30 transition-colors">
                                    <td className="px-4 py-3 font-mono text-xs">{new Date(deal.date).toLocaleDateString()}</td>
                                    <td className="px-4 py-3 font-bold text-slate-200">{deal.symbol}</td>
                                    <td className="px-4 py-3 text-xs max-w-xs truncate" title={deal.clientName}>{deal.clientName}{deal.simulated ? ' • DEMO' : ''}</td>
                                    <td className="px-4 py-3 text-right">
                                        <span className={clsx(
                                            "text-[10px] font-bold px-2 py-0.5 rounded border",
                                            deal.type === 'BUY'
                                                ? "bg-emerald-950/30 text-emerald-400 border-emerald-900"
                                                : "bg-rose-950/30 text-rose-400 border-rose-900"
                                        )}>
                                            {deal.type}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono text-xs">{Number(deal.quantity || 0).toLocaleString()}</td>
                                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-200">₹{Number(deal.price || 0).toFixed(2)}</td>
                                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-300">
                                        {formatValue(deal.quantity * deal.price)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
