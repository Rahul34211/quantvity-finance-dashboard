import { useState, useEffect } from 'react';
import { Filter, Search, RefreshCw, ArrowUpDown, Loader2, Star } from 'lucide-react';
import { clsx } from 'clsx';
import { useMarketData } from '../context/MarketDataContext';
import { getScreenerData } from '../services/apiService';
import { ScreenerFilters as ScreenerFiltersSidebar, type ScreenerFiltersState } from './ScreenerFilters';

interface ScreenerStock {
    symbol: string;
    name: string;
    sector: string;
    exchange: string;
    marketCap: number | null;
    pe: number | null;
    roe: number | null;
    debtEquity: number | null;
    dividendYield: number | null;
    price: number | null;
    change: number | null;
    changePercent: number | null;
    recommendation?: string;
    prediction?: {
        target: number | null;
        percent: number | null;
        confidence: number | null;
    };
    // New Fields
    logoUrl?: string;     // URL to company logo
    isWatchlisted?: boolean; // If user has watchlisted it (mock)
    analystRating?: 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL';
    sentimentScore?: number | null; // 0 to 1
}

interface StockScreenerProps {
    onSelectStock?: (symbol: string) => void;
}

const defaultFilters: ScreenerFiltersState = {
    sector: 'all',
    minPe: '',
    maxPe: '',
    minRoe: '',
    maxRoe: '',
    minMarketCap: '',
    maxMarketCap: '',
    minPrice: '',
    maxPrice: ''
};

export function StockScreener({ onSelectStock }: StockScreenerProps) {
    const { selectStock } = useMarketData();
    // State
    const [stocks, setStocks] = useState<ScreenerStock[]>([]);
    const [sectors, setSectors] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [dataWarning, setDataWarning] = useState('');
    const [filters, setFilters] = useState<ScreenerFiltersState>(defaultFilters);
    const [showFilters, setShowFilters] = useState(false);
    const [sortBy, setSortBy] = useState<string>('marketCap');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

    // Pagination
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalResults, setTotalResults] = useState(0);
    const limit = 50;

    const fetchScreenerData = async (targetPage = page) => {
        setLoading(true);
        setDataWarning('');
        try {
            const numFilters = {
                sector: filters.sector !== 'all' ? filters.sector : undefined,
                minPe: filters.minPe ? parseFloat(filters.minPe) : undefined,
                maxPe: filters.maxPe ? parseFloat(filters.maxPe) : undefined,
                minRoe: filters.minRoe ? parseFloat(filters.minRoe) : undefined,
                maxRoe: filters.maxRoe ? parseFloat(filters.maxRoe) : undefined,
                minMarketCap: filters.minMarketCap ? parseFloat(filters.minMarketCap) : undefined,
                maxMarketCap: filters.maxMarketCap ? parseFloat(filters.maxMarketCap) : undefined,
                minPrice: filters.minPrice ? parseFloat(filters.minPrice) : undefined,
                maxPrice: filters.maxPrice ? parseFloat(filters.maxPrice) : undefined,
                sentiment: filters.sentiment !== 'all' ? filters.sentiment : undefined,
                rating: filters.rating !== 'all' ? filters.rating : undefined,
                sortBy,
                sortOrder,
                page: targetPage,
                limit
            };

            const data = await getScreenerData(numFilters) as any;

            setStocks(data.results || []);
            setSectors(data.sectors || []);
            setDataWarning(data.warning || '');
            setTotalPages(data.totalPages || 1);
            setTotalResults(data.total || 0);
            setPage(data.page || 1);
        } catch (error: any) {
            console.error('Error fetching screener data:', error);
            setStocks([]);
            setDataWarning(error?.message || 'Screener data is unavailable for the selected filters.');
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchScreenerData(1);
    }, [sortBy, sortOrder, filters]); // Debounce could be added here for sliders

    const handleSort = (column: string) => {
        if (sortBy === column) {
            setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
        } else {
            setSortBy(column);
            setSortOrder('desc');
        }
    };

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= totalPages) {
            fetchScreenerData(newPage);
            const tableContainer = document.querySelector('.screener-scrollbar');
            if (tableContainer) tableContainer.scrollTo(0, 0);
        }
    };

    const handleStockClick = (stock: ScreenerStock) => {
        selectStock({
            symbol: stock.symbol,
            name: stock.name,
            price: stock.price,
            change: stock.change,
            changePercent: stock.changePercent,
            type: 'EQUITY'
        });
        // Navigate to research tab if callback provided
        if (onSelectStock) {
            onSelectStock(stock.symbol);
        }
    };

    const formatMarketCap = (cap: number | null | undefined) => {
        if (cap === null || cap === undefined || !Number.isFinite(cap)) return 'N/A';
        if (!cap) return '-';
        if (cap >= 100000) return `₹${(cap / 100000).toFixed(1)}L Cr`;
        if (cap >= 1000) return `₹${(cap / 1000).toFixed(1)}K Cr`;
        return `₹${cap.toFixed(0)} Cr`;
    };

    return (
        <div className="h-full flex relative overflow-hidden bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0">
                {dataWarning && (
                    <div className="mx-3 mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[10px] text-amber-300">
                        {dataWarning}
                    </div>
                )}
                {/* Header */}
                <div className="p-3 border-b border-slate-700/50 flex items-center justify-between bg-slate-800/50">
                    <div className="flex flex-col">
                        <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                            Stock Screener
                        </h2>
                        <span className="text-[9px] text-amber-300 mt-1">
                            Live quote/PE enrichment is best-effort. ROE, broker ratings, sentiment and forward targets may be unavailable.
                        </span>
                        <span className="text-[10px] text-slate-400">
                            Showing {Math.min((page - 1) * limit + 1, totalResults)}-{Math.min(page * limit, totalResults)} of {totalResults.toLocaleString()} results
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setShowFilters(!showFilters)}
                            className={clsx(
                                "flex items-center gap-2 px-3 py-1.5 rounded transition-colors text-xs font-medium border",
                                showFilters
                                    ? "bg-primary/20 text-primary border-primary/30"
                                    : "bg-slate-800 border-slate-700 text-slate-400 hover:text-white hover:border-slate-600"
                            )}
                        >
                            <Filter className="w-3.5 h-3.5" />
                            Filters
                        </button>
                        <button
                            onClick={() => fetchScreenerData(page)}
                            disabled={loading}
                            className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                        >
                            <RefreshCw className={clsx("w-3.5 h-3.5 text-slate-400", loading && "animate-spin")} />
                        </button>
                    </div>
                </div>

                {/* Table Header */}
                <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-slate-800/80 border-b border-slate-700/50 text-[10px] text-muted font-medium uppercase tracking-wider">
                    <div className="col-span-3 flex items-center gap-1 cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('symbol')}>
                        Name {sortBy === 'symbol' && <ArrowUpDown className="w-3 h-3 text-primary" />}
                    </div>
                    <div className="col-span-1 text-right cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('price')}>
                        Price {sortBy === 'price' && <ArrowUpDown className="w-3 h-3 text-primary" />}
                    </div>
                    <div className="col-span-1 text-right cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('changePercent')}>
                        % {sortBy === 'changePercent' && <ArrowUpDown className="w-3 h-3 text-primary" />}
                    </div>
                    <div className="col-span-1 text-right cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('pe')}>
                        PE {sortBy === 'pe' && <ArrowUpDown className="w-3 h-3 text-primary" />}
                    </div>
                    <div className="col-span-2 text-center">
                        Rating
                    </div>
                    <div className="col-span-2 text-right">
                        2W Forecast
                    </div>
                    <div className="col-span-2 text-right cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('marketCap')}>
                        M.Cap {sortBy === 'marketCap' && <ArrowUpDown className="w-3 h-3 text-primary" />}
                    </div>
                </div>

                {/* Stock List */}
                <div className="flex-1 overflow-auto screener-scrollbar bg-slate-900/20">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center h-full gap-4">
                            <Loader2 className="w-8 h-8 animate-spin text-primary" />
                            <div className="text-xs text-muted font-bold uppercase tracking-widest">Scanning Market Universe...</div>
                        </div>
                    ) : stocks.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full gap-2 text-muted">
                            <Search className="w-8 h-8 opacity-20" />
                            <span className="text-sm">No stocks match your detailed criteria</span>
                            <button
                                onClick={() => setFilters({ ...defaultFilters, minPrice: '', maxPrice: '' })}
                                className="text-xs text-primary hover:underline mt-2"
                            >
                                Clear all filters
                            </button>
                        </div>
                    ) : (
                        <div className="divide-y divide-slate-800/80">
                            {stocks.map((stock) => (
                                <div
                                    key={stock.symbol}
                                    onClick={() => handleStockClick(stock)}
                                    className="grid grid-cols-12 gap-2 px-4 py-3 hover:bg-slate-700/30 cursor-pointer transition-all group items-center"
                                >
                                    <div className="col-span-3">
                                        <div className="flex items-center gap-3">
                                            <button
                                                className="text-slate-600 hover:text-yellow-400 transition-colors"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    // Toggle logic would go here (local state or API)
                                                }}
                                            >
                                                <Star className={clsx("w-4 h-4", stock.isWatchlisted ? "fill-yellow-400 text-yellow-400" : "")} />
                                            </button>

                                            <div className="relative w-8 h-8 rounded-full overflow-hidden bg-white flex items-center justify-center border border-slate-700 shrink-0">
                                                {stock.logoUrl ? (
                                                    <img src={stock.logoUrl} alt={stock.symbol} className="w-full h-full object-contain p-0.5" />
                                                ) : (
                                                    <span className="text-[10px] font-bold text-slate-900">{stock.symbol[0]}</span>
                                                )}
                                            </div>

                                            <div>
                                                <div className="text-sm font-bold text-slate-200 group-hover:text-primary transition-colors flex items-center gap-2">
                                                    {stock.name}
                                                    {stock.sector && <span className="text-[9px] font-normal font-mono bg-slate-800 text-slate-500 px-1 rounded truncate max-w-[80px]">{stock.sector}</span>}
                                                </div>
                                                <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                                                    {stock.symbol}.{stock.exchange}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-span-1 text-right text-sm font-mono text-slate-300">
                                        ₹{stock.price !== null && stock.price !== undefined ? stock.price.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : 'N/A'}
                                    </div>
                                    <div className={clsx(
                                        "col-span-1 text-right text-sm font-mono font-bold",
                                        stock.changePercent === null || stock.changePercent === undefined ? 'text-slate-500' :
                                            stock.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                    )}>
                                        {stock.changePercent === null || stock.changePercent === undefined
                                            ? 'N/A'
                                            : `${stock.changePercent > 0 ? '+' : ''}${stock.changePercent.toFixed(1)}%`}
                                    </div>
                                    <div className="col-span-1 text-right text-xs font-mono text-slate-400">
                                        {stock.pe !== null && stock.pe !== undefined && stock.pe > 0 ? stock.pe.toFixed(1) : 'N/A'}
                                    </div>
                                    <div className="col-span-2 flex justify-center flex-col gap-1 items-center">
                                        {/* Analyst Rating Badge */}
                                        {stock.analystRating ? (
                                            <span className={clsx(
                                                "text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase w-20 text-center",
                                                stock.analystRating.includes('BUY') ? "bg-emerald-950/50 text-emerald-400 border-emerald-800" :
                                                    stock.analystRating.includes('SELL') ? "bg-rose-950/50 text-rose-400 border-rose-800" :
                                                        "bg-amber-950/50 text-amber-400 border-amber-800"
                                            )}>
                                                {stock.analystRating}
                                            </span>
                                        ) : (
                                            <span className="text-[9px] text-slate-600">N/A</span>
                                        )}
                                        {/* Sentiment Bar */}
                                        {stock.sentimentScore !== undefined && stock.sentimentScore !== null && (
                                            <div className="w-16 h-1 bg-slate-800 rounded-full overflow-hidden flex">
                                                <div
                                                    className={clsx("h-full", stock.sentimentScore > 0.5 ? "bg-emerald-500" : "bg-rose-500")}
                                                    style={{ width: `${stock.sentimentScore * 100}%` }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                    <div className="col-span-2 text-right">
                                        {stock.prediction ? (
                                            <div className="flex flex-col items-end">
                                                <span className="text-xs font-mono text-slate-200">₹{stock.prediction.target}</span>
                                                {stock.prediction.percent != null ? (
                                                    <span className={clsx("text-[9px]", stock.prediction.percent >= 0 ? "text-emerald-500" : "text-rose-500")}>
                                                        {stock.prediction.percent > 0 ? '+' : ''}{stock.prediction.percent}%
                                                    </span>
                                                ) : (
                                                    <span className="text-[9px] text-slate-500">N/A</span>
                                                )}
                                            </div>
                                        ) : (
                                            <span className="text-[9px] text-slate-600">Not validated</span>
                                        )}
                                    </div>
                                    <div className="col-span-2 text-right text-xs font-mono text-slate-400">
                                        {formatMarketCap(stock.marketCap)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Pagination Controls moved here for better layout */}
                <div className="px-3 py-2 border-t border-slate-700/50 flex items-center justify-between bg-slate-800/80 mt-auto">
                    <div className="text-[10px] text-muted">
                        Page <span className="text-text font-bold">{page}</span> of <span className="text-text font-bold">{totalPages}</span>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => handlePageChange(page - 1)}
                            disabled={page <= 1 || loading}
                            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 rounded text-[10px] border border-slate-700 transition-colors"
                        >
                            Prev
                        </button>
                        <button
                            onClick={() => handlePageChange(page + 1)}
                            disabled={page >= totalPages || loading}
                            className="px-2 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-30 rounded text-[10px] border border-slate-700 transition-colors"
                        >
                            Next
                        </button>
                    </div>
                </div>
            </div>

            {/* Filters Sidebar - Now a sibling to allow side-by-side flex layout */}
            {
                showFilters && (
                    <ScreenerFiltersSidebar
                        filters={filters as any}
                        onChange={setFilters as any}
                        sectors={sectors}
                        onClose={() => setShowFilters(false)}
                    />
                )
            }
        </div>
    );
}
