import { useState, useEffect } from 'react';
import { getIPOs } from '../services/apiService';
import { RefreshCw, Calendar, ArrowRight, TrendingUp, AlertTriangle, DollarSign, Clock, CheckCircle2 } from 'lucide-react';
import { clsx } from 'clsx';

interface IPO {
    symbol: string;
    name: string;
    priceBand: string;
    openDate: string;
    closeDate: string;
    status: 'OPEN' | 'UPCOMING' | 'CLOSED';
    issueSize: string;
    lotSize: number;
    gmp: number;
    subscription?: {
        qib: string;
        nii: string;
        retail: string;
        total: string;
    };
    estListingPrice: number;
    listingGainPercent: string;
    verdict: 'STRONG BUY' | 'BUY' | 'NEUTRAL' | 'AVOID';
    verdictColor: string;
    fireRating: number;
}

export function IPODashboard() {
    const [ipos, setIpos] = useState<IPO[]>([]);
    const [dataWarning, setDataWarning] = useState('Official IPO and subscription data provider is not connected.');
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'UPCOMING' | 'CLOSED'>('ALL');

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setLoading(true);
        try {
            const data = await getIPOs() as any;
            // Backend /api/ipo returns a flat array of enhanced IPO objects
            if (Array.isArray(data)) {
                setIpos(data);
                setDataWarning('');
            } else {
                console.warn("Unexpected IPO data format", data);
                setIpos([]);
                setDataWarning(data?.warning || 'Official IPO feed unavailable.');
            }
        } catch (error) {
            console.error("Failed to fetch IPOs", error);
            setIpos([]);
            setDataWarning('Official IPO, GMP and subscription data could not be loaded. No sample values are shown.');
        }
        setLoading(false);
    };

    const filteredIPOs = filter === 'ALL' ? ipos : ipos.filter(i => i.status === filter);

    const getVerdictBadge = (verdict: string) => {
        switch (verdict) {
            case 'STRONG BUY': return 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20 px-3 py-1';
            case 'BUY': return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 px-2 py-0.5';
            case 'AVOID': return 'bg-rose-500/20 text-rose-400 border border-rose-500/50 px-2 py-0.5';
            default: return 'bg-slate-700 text-slate-300 px-2 py-0.5';
        }
    };

    return (
        <div className="h-full flex flex-col bg-slate-950">
            {/* Header */}
            <div className="px-6 py-4 flex items-center justify-between border-b border-slate-800 bg-slate-900/40 backdrop-blur-md">
                <div className="flex items-center gap-4">
                    <div className="bg-indigo-500/20 p-2 rounded-lg">
                        <Calendar className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-slate-100">IPO Intelligence</h2>
                        <p className="text-xs text-slate-400">GMP Analysis & Subscription Data</p>
                    </div>

                    <div className="h-6 w-px bg-slate-800 mx-2" />

                    <div className="bg-slate-900 rounded-lg p-1 flex items-center border border-slate-800">
                        {['ALL', 'OPEN', 'UPCOMING', 'CLOSED'].map(f => (
                            <button
                                key={f}
                                onClick={() => setFilter(f as any)}
                                className={clsx(
                                    "px-3 py-1 text-xs font-bold rounded-md transition-all duration-200",
                                    filter === f
                                        ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/20"
                                        : "text-slate-400 hover:text-white hover:bg-slate-800"
                                )}
                            >
                                {f}
                            </button>
                        ))}
                    </div>
                </div>
                <button
                    onClick={fetchData}
                    disabled={loading}
                    className="p-2 hover:bg-slate-800 rounded-lg transition-colors text-slate-400 hover:text-indigo-400"
                >
                    <RefreshCw className={clsx("w-4 h-4", loading && "animate-spin")} />
                </button>
            </div>

            {/* Grid Content */}
            <div className="flex-1 overflow-auto p-6 bg-[url('/grid.svg')] bg-fixed bg-center">
                {dataWarning && (
                    <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
                        {dataWarning}
                    </div>
                )}
                {ipos.length === 0 && !loading ? (
                    <div className="text-center py-20">
                        <div className="bg-slate-900/50 inline-block p-4 rounded-full mb-4">
                            <AlertTriangle className="w-8 h-8 text-slate-500" />
                        </div>
                        <h3 className="text-slate-300 font-medium">Official IPO Data Unavailable</h3>
                        <p className="text-slate-500 text-sm mt-1">No verified IPO, subscription or grey-market premium feed is connected.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {filteredIPOs.map((ipo, idx) => (
                            <div key={idx} className="bg-slate-900/60 backdrop-blur-sm border border-slate-800 rounded-xl hover:border-indigo-500/50 transition-all duration-300 hover:shadow-2xl hover:shadow-indigo-500/10 group flex flex-col">
                                {/* IPO Header */}
                                <div className="p-5 border-b border-slate-800/50 relative overflow-hidden">
                                    <div className={`absolute top-0 right-0 w-16 h-16 bg-gradient-to-br from-${ipo.verdict === 'STRONG BUY' ? 'emerald' : ipo.verdict === 'AVOID' ? 'rose' : 'indigo'}-500/10 to-transparent rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110`} />

                                    <div className="flex justify-between items-start mb-2 relative">
                                        <div>
                                            <h3 className="font-bold text-lg text-slate-100 group-hover:text-indigo-400 transition-colors line-clamp-1" title={ipo.name}>{ipo.name}</h3>
                                            <div className="text-xs text-slate-500 font-mono mt-0.5">{ipo.symbol}</div>
                                        </div>
                                        <span className={clsx("text-[10px] font-bold rounded-full tracking-wide uppercase", getVerdictBadge(ipo.verdict))}>
                                            {ipo.verdict}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between mt-4">
                                        <div className="text-left">
                                            <div className="text-[10px] uppercase text-slate-500 font-bold">Issue Size</div>
                                            <div className="text-sm text-slate-300 font-mono">{ipo.issueSize}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-[10px] uppercase text-slate-500 font-bold">Price Band</div>
                                            <div className="text-sm text-slate-200 font-mono">₹{ipo.priceBand}</div>
                                        </div>
                                    </div>
                                </div>

                                {/* GMP & Key Stats */}
                                <div className="p-5 flex-1 flex flex-col justify-between space-y-4 bg-slate-900/30">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-slate-950/50 p-3 rounded-lg border border-slate-800/50 text-center">
                                            <div className="text-[10px] text-slate-500 font-bold uppercase mb-1">GMP</div>
                                            <div className={clsx("text-lg font-bold font-mono", ipo.gmp > 0 ? "text-emerald-400" : "text-rose-400")}>
                                                ₹{ipo.gmp}
                                            </div>
                                        </div>
                                        <div className="bg-slate-950/50 p-3 rounded-lg border border-slate-800/50 text-center">
                                            <div className="text-[10px] text-slate-500 font-bold uppercase mb-1">Exp. Gain</div>
                                            <div className={clsx("text-lg font-bold font-mono", parseFloat(ipo.listingGainPercent) > 0 ? "text-emerald-400" : "text-rose-400")}>
                                                {ipo.listingGainPercent}%
                                            </div>
                                        </div>
                                    </div>

                                    {ipo.status === 'OPEN' && ipo.subscription && (
                                        <div className="space-y-2">
                                            <div className="flex justify-between items-end">
                                                <span className="text-xs text-slate-400 font-medium">Subscription</span>
                                                <span className="text-xs font-bold text-slate-200">{ipo.subscription.total}</span>
                                            </div>
                                            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
                                                    style={{ width: `${Math.min(parseFloat(ipo.subscription.total) * 5, 100)}%` }}
                                                />
                                            </div>
                                            <div className="flex justify-between text-[10px] text-slate-500 px-0.5">
                                                <span>QIB: {ipo.subscription.qib}</span>
                                                <span>Retail: {ipo.subscription.retail}</span>
                                            </div>
                                        </div>
                                    )}

                                    {/* Predicted Listing Price */}
                                    <div className="mt-auto pt-4 border-t border-slate-800/50 border-dashed">
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs text-slate-400">Exp. Listing</span>
                                            <span className="font-mono font-bold text-white text-lg">₹{ipo.estListingPrice}</span>
                                        </div>
                                        <div className="mt-2 text-[10px] text-slate-500 flex items-center gap-1 justify-center">
                                            <Clock className="w-3 h-3" />
                                            {ipo.status === 'OPEN' ? `Closes ${new Date(ipo.closeDate).toLocaleDateString()}` : `Opens ${new Date(ipo.openDate).toLocaleDateString()}`}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
