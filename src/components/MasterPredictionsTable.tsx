import { useState, useEffect, useCallback } from 'react';
import {
    Search, ChevronLeft, ChevronRight, RefreshCw,
    TrendingUp, AlertTriangle
} from 'lucide-react';
import { clsx } from 'clsx';
import { getPredictions } from '../services/apiService';

interface PredictionRow {
    symbol: string;
    name: string;
    sector: string;
    price: number | null;
    change: number | null;
    expectedPrice: number | null;
    expectedChangePercent: number | null;
    signal: 'BUY' | 'SELL' | 'HOLD' | 'NEUTRAL' | 'STRONG BUY' | 'STRONG SELL' | 'INSUFFICIENT DATA';
    modelScore: number | null;
    reason: string;
}

export default function MasterPredictionsTable() {
    const [data, setData] = useState<PredictionRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [limit] = useState(50);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

    const fetchPredictions = useCallback(async () => {
        setLoading(true);
        try {
            const response: any = await getPredictions(page, limit, search);
            setData(response.data || []);
            setTotalPages(response.totalPages || 1);
            setLastUpdated(new Date());
        } catch (error) {
            console.error("Failed to fetch predictions:", error);
        } finally {
            setLoading(false);
        }
    }, [page, limit, search]);

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            setPage(1); // Reset to page 1 on search
            fetchPredictions();
        }, 500);
        return () => clearTimeout(timer);
    }, [search]); // Intentionally not including fetchPredictions in dep array to avoid loops, explicit call handling

    // Page changes
    useEffect(() => {
        fetchPredictions();
    }, [page]);

    const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearch(e.target.value);
    };

    return (
        <div className="h-full flex flex-col bg-[#0a0c14] text-white overflow-hidden">
            {/* Header Toolbar */}
            <div className="p-3 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
                <div className="flex items-center gap-4">
                    <h2 className="text-lg font-bold flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-primary" />
                        Technical Signals
                    </h2>
                    <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                        <input
                            type="text"
                            placeholder="Search listed stocks..."
                            value={search}
                            onChange={handleSearch}
                            className="bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-4 py-1.5 text-sm w-64 focus:outline-none focus:border-primary transition-colors"
                        />
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-500 font-mono">
                        {lastUpdated ? `Updated: ${lastUpdated.toLocaleTimeString()}` : ''}
                    </span>
                    <button
                        onClick={() => fetchPredictions()}
                        className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
                        title="Refresh"
                    >
                        <RefreshCw className={clsx("w-4 h-4 text-slate-400", loading && "animate-spin")} />
                    </button>
                    <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-1">
                        <button
                            disabled={page === 1}
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            className="p-1 hover:bg-slate-700 rounded disabled:opacity-30 transition-colors"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-mono w-16 text-center">
                            {page} / {totalPages}
                        </span>
                        <button
                            disabled={page === totalPages}
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            className="p-1 hover:bg-slate-700 rounded disabled:opacity-30 transition-colors"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Table Content */}
            <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-[#0d1117] z-10 text-[10px] uppercase text-slate-500 font-bold tracking-wider">
                        <tr>
                            <th className="p-3 border-b border-slate-800 w-16">Signal</th>
                            <th className="p-3 border-b border-slate-800">Symbol</th>
                            <th className="p-3 border-b border-slate-800 text-right">Price</th>
                            <th className="p-3 border-b border-slate-800 text-right">Forward Target</th>
                            <th className="p-3 border-b border-slate-800 text-right">Forward Return</th>
                            <th className="p-3 border-b border-slate-800 text-center">Model Score</th>
                            <th className="p-3 border-b border-slate-800">Model Reasoning</th>
                        </tr>
                    </thead>
                    <tbody className="text-sm font-medium divide-y divide-slate-800/50">
                        {loading && data.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="text-center py-20 text-slate-500">
                                    Loading Universe Data...
                                </td>
                            </tr>
                        ) : data.map((row) => (
                            <tr key={row.symbol} className="hover:bg-slate-800/30 transition-colors group">
                                <td className="p-3">
                                    <span className={clsx(
                                        "px-2 py-0.5 rounded text-[10px] font-bold border",
                                        row.signal.includes('BUY') ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                                            row.signal.includes('SELL') ? "bg-rose-500/10 text-rose-400 border-rose-500/20" :
                                                "bg-slate-700/20 text-slate-400 border-slate-700/30"
                                    )}>
                                        {row.signal}
                                    </span>
                                </td>
                                <td className="p-3">
                                    <div className="font-bold text-white group-hover:text-primary transition-colors cursor-pointer">
                                        {row.symbol}
                                    </div>
                                    <div className="text-[10px] text-slate-500 truncate max-w-[150px]">{row.name}</div>
                                </td>
                                <td className="p-3 text-right font-mono text-slate-300">
                                    {row.price !== null && row.price > 0 ? row.price.toLocaleString('en-IN', { style: 'currency', currency: 'INR' }) : 'N/A'}
                                </td>
                                <td className="p-3 text-right font-mono font-bold">
                                    {row.expectedPrice === null ? 'Not validated' : row.expectedPrice.toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}
                                </td>
                                <td className="p-3 text-right">
                                    <div className="text-slate-500 text-xs">
                                        {row.expectedChangePercent === null ? 'Not validated' : `${row.expectedChangePercent.toFixed(2)}%`}
                                    </div>
                                </td>
                                <td className="p-3 text-center">
                                    <div className="text-xs font-mono text-slate-300">
                                        {row.modelScore === null ? 'N/A' : `${row.modelScore}/100`}
                                    </div>
                                </td>
                                <td className="p-3">
                                    <div className="text-xs text-slate-400 flex items-center gap-2">
                                        {row.signal === 'SELL' && <AlertTriangle className="w-3 h-3 text-rose-500" />}
                                        {row.reason}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {!loading && data.length === 0 && (
                    <div className="text-center py-20 text-slate-500">
                        No stocks found matching "{search}"
                    </div>
                )}
            </div>

            {/* Footer Status */}
            <div className="px-4 py-2 border-t border-slate-800 bg-slate-900/50 text-[10px] text-slate-500 flex justify-between">
                <span>Showing {data.length} of {limit} per page</span>
                <span>Technical indicator score only • No validated forward-return model</span>
            </div>
        </div>
    );
}
