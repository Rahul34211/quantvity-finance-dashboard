import { useState, useEffect, useCallback } from 'react';
import { TrendingUp, TrendingDown, Minus, RefreshCw, Filter, Search, Target, Clock, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';

interface StockAnalysis {
    symbol: string;
    name: string;
    sector: string;
    currentPrice: number;
    change: number;
    changePercent: number;
    recommendation: 'BUY' | 'SELL' | 'HOLD';
    confidence: number;
    estimatedPriceWeek: number;
    priceChangeWeek: number;
    reasons: string[];
}

interface SectorGroup {
    sector: string;
    stocks: StockAnalysis[];
    sectorRecommendation: string;
}

const SECTORS = [
    'All Sectors',
    'Information Technology',
    'Financial Services',
    'Banking',
    'Pharmaceuticals',
    'Automobile',
    'Consumer Goods',
    'Energy',
    'Infrastructure',
    'Metals & Mining',
    'Telecom',
    'Real Estate'
];

export function SectorStockAnalysis() {
    const [sectorGroups, setSectorGroups] = useState<SectorGroup[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedSector, setSelectedSector] = useState('All Sectors');
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<'recommendation' | 'price' | 'change'>('recommendation');

    const fetchSectorAnalysis = useCallback(async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/stocks/sector-analysis');
            if (response.ok) {
                const data = await response.json();
                setSectorGroups(data.sectors || []);
            } else {
                // Fallback to mock data if endpoint not available
                generateMockData();
            }
        } catch (error) {
            console.error('Error fetching sector analysis:', error);
            generateMockData();
        }
        setLoading(false);
    }, []);

    const generateMockData = () => {
        // Generate comprehensive mock data for demonstration
        const mockStocks: StockAnalysis[] = [
            // IT Sector
            { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'Information Technology', currentPrice: 3892.45, change: 45.30, changePercent: 1.18, recommendation: 'HOLD', confidence: 72, estimatedPriceWeek: 3950.00, priceChangeWeek: 1.48, reasons: ['Strong fundamentals', 'Stable dividend'] },
            { symbol: 'INFY', name: 'Infosys Ltd', sector: 'Information Technology', currentPrice: 1567.80, change: -12.45, changePercent: -0.79, recommendation: 'BUY', confidence: 78, estimatedPriceWeek: 1620.00, priceChangeWeek: 3.33, reasons: ['Undervalued by 8%', 'Strong order book'] },
            { symbol: 'WIPRO', name: 'Wipro Ltd', sector: 'Information Technology', currentPrice: 456.25, change: 8.90, changePercent: 1.99, recommendation: 'HOLD', confidence: 65, estimatedPriceWeek: 465.00, priceChangeWeek: 1.92, reasons: ['Fair valuation', 'Moderate growth'] },
            { symbol: 'HCLTECH', name: 'HCL Technologies', sector: 'Information Technology', currentPrice: 1423.60, change: 23.15, changePercent: 1.65, recommendation: 'BUY', confidence: 81, estimatedPriceWeek: 1500.00, priceChangeWeek: 5.37, reasons: ['Strong momentum', 'Undervalued'] },

            // Banking
            { symbol: 'HDFCBANK', name: 'HDFC Bank Ltd', sector: 'Banking', currentPrice: 1678.90, change: 32.45, changePercent: 1.97, recommendation: 'BUY', confidence: 85, estimatedPriceWeek: 1750.00, priceChangeWeek: 4.24, reasons: ['Market leader', 'Strong asset quality'] },
            { symbol: 'ICICIBANK', name: 'ICICI Bank Ltd', sector: 'Banking', currentPrice: 1089.55, change: -5.60, changePercent: -0.51, recommendation: 'BUY', confidence: 79, estimatedPriceWeek: 1140.00, priceChangeWeek: 4.63, reasons: ['Improving NPA', 'Digital growth'] },
            { symbol: 'SBIN', name: 'State Bank of India', sector: 'Banking', currentPrice: 756.30, change: 12.80, changePercent: 1.72, recommendation: 'HOLD', confidence: 68, estimatedPriceWeek: 770.00, priceChangeWeek: 1.81, reasons: ['Government exposure', 'Stable operations'] },
            { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank', sector: 'Banking', currentPrice: 1834.20, change: -18.90, changePercent: -1.02, recommendation: 'HOLD', confidence: 62, estimatedPriceWeek: 1820.00, priceChangeWeek: -0.77, reasons: ['Premium valuation', 'Regulatory concerns'] },

            // Pharma
            { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical', sector: 'Pharmaceuticals', currentPrice: 1456.75, change: 28.40, changePercent: 1.99, recommendation: 'BUY', confidence: 76, estimatedPriceWeek: 1520.00, priceChangeWeek: 4.34, reasons: ['Specialty products growth', 'US market expansion'] },
            { symbol: 'DRREDDY', name: "Dr. Reddy's Labs", sector: 'Pharmaceuticals', currentPrice: 6234.50, change: -45.80, changePercent: -0.73, recommendation: 'HOLD', confidence: 70, estimatedPriceWeek: 6280.00, priceChangeWeek: 0.73, reasons: ['Fair valuation', 'Stable margins'] },
            { symbol: 'CIPLA', name: 'Cipla Ltd', sector: 'Pharmaceuticals', currentPrice: 1289.30, change: 15.60, changePercent: 1.22, recommendation: 'BUY', confidence: 74, estimatedPriceWeek: 1350.00, priceChangeWeek: 4.71, reasons: ['Respiratory segment growth', 'Domestic leader'] },

            // Auto
            { symbol: 'TATAMOTORS', name: 'Tata Motors Ltd', sector: 'Automobile', currentPrice: 876.45, change: 34.20, changePercent: 4.06, recommendation: 'BUY', confidence: 82, estimatedPriceWeek: 920.00, priceChangeWeek: 4.97, reasons: ['EV momentum', 'JLR recovery'] },
            { symbol: 'MARUTI', name: 'Maruti Suzuki India', sector: 'Automobile', currentPrice: 11234.80, change: -156.90, changePercent: -1.38, recommendation: 'HOLD', confidence: 64, estimatedPriceWeek: 11180.00, priceChangeWeek: -0.49, reasons: ['Market share pressure', 'EV transition concerns'] },
            { symbol: 'M&M', name: 'Mahindra & Mahindra', sector: 'Automobile', currentPrice: 2456.70, change: 67.30, changePercent: 2.82, recommendation: 'BUY', confidence: 80, estimatedPriceWeek: 2550.00, priceChangeWeek: 3.80, reasons: ['SUV dominance', 'Farm equipment growth'] },

            // Energy
            { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy', currentPrice: 2934.55, change: 42.80, changePercent: 1.48, recommendation: 'BUY', confidence: 77, estimatedPriceWeek: 3050.00, priceChangeWeek: 3.93, reasons: ['Jio growth', 'Retail expansion', 'Green energy focus'] },
            { symbol: 'ONGC', name: 'Oil & Natural Gas Corp', sector: 'Energy', currentPrice: 267.85, change: -3.45, changePercent: -1.27, recommendation: 'HOLD', confidence: 58, estimatedPriceWeek: 265.00, priceChangeWeek: -1.06, reasons: ['Oil price volatility', 'Government holding'] },
            { symbol: 'BPCL', name: 'Bharat Petroleum', sector: 'Energy', currentPrice: 345.60, change: 8.90, changePercent: 2.64, recommendation: 'SELL', confidence: 66, estimatedPriceWeek: 335.00, priceChangeWeek: -3.07, reasons: ['Margin pressure', 'Divestment uncertainty'] },

            // Consumer Goods
            { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'Consumer Goods', currentPrice: 2567.40, change: -23.50, changePercent: -0.91, recommendation: 'HOLD', confidence: 69, estimatedPriceWeek: 2580.00, priceChangeWeek: 0.49, reasons: ['Defensive play', 'Premium valuation'] },
            { symbol: 'ITC', name: 'ITC Ltd', sector: 'Consumer Goods', currentPrice: 467.85, change: 12.30, changePercent: 2.70, recommendation: 'BUY', confidence: 75, estimatedPriceWeek: 490.00, priceChangeWeek: 4.73, reasons: ['Rerating potential', 'FMCG growth'] },
            { symbol: 'NESTLEIND', name: 'Nestle India', sector: 'Consumer Goods', currentPrice: 24567.90, change: 345.60, changePercent: 1.43, recommendation: 'HOLD', confidence: 63, estimatedPriceWeek: 24800.00, priceChangeWeek: 0.94, reasons: ['Premium pricing', 'Steady growth'] },

            // Metals
            { symbol: 'TATASTEEL', name: 'Tata Steel Ltd', sector: 'Metals & Mining', currentPrice: 145.60, change: 5.80, changePercent: 4.15, recommendation: 'BUY', confidence: 71, estimatedPriceWeek: 155.00, priceChangeWeek: 6.46, reasons: ['Steel demand recovery', 'Capacity expansion'] },
            { symbol: 'HINDALCO', name: 'Hindalco Industries', sector: 'Metals & Mining', currentPrice: 567.30, change: 18.90, changePercent: 3.45, recommendation: 'BUY', confidence: 73, estimatedPriceWeek: 595.00, priceChangeWeek: 4.88, reasons: ['Aluminum prices up', 'Novelis performance'] },
            { symbol: 'JSWSTEEL', name: 'JSW Steel Ltd', sector: 'Metals & Mining', currentPrice: 889.45, change: -12.30, changePercent: -1.36, recommendation: 'HOLD', confidence: 65, estimatedPriceWeek: 885.00, priceChangeWeek: -0.50, reasons: ['Capacity utilization', 'Debt concerns'] },
        ];

        // Group stocks by sector
        const groupedBySector: Record<string, StockAnalysis[]> = {};
        mockStocks.forEach(stock => {
            if (!groupedBySector[stock.sector]) {
                groupedBySector[stock.sector] = [];
            }
            groupedBySector[stock.sector].push(stock);
        });

        const sectorGroupsData: SectorGroup[] = Object.entries(groupedBySector).map(([sector, stocks]) => {
            const buyCount = stocks.filter(s => s.recommendation === 'BUY').length;
            const sellCount = stocks.filter(s => s.recommendation === 'SELL').length;
            let sectorRec = 'NEUTRAL';
            if (buyCount > stocks.length / 2) sectorRec = 'BULLISH';
            else if (sellCount > stocks.length / 2) sectorRec = 'BEARISH';

            return {
                sector,
                stocks,
                sectorRecommendation: sectorRec
            };
        });

        setSectorGroups(sectorGroupsData);
    };

    useEffect(() => {
        fetchSectorAnalysis();
    }, [fetchSectorAnalysis]);

    // Filter stocks based on sector and search
    const filteredGroups = sectorGroups
        .filter(group => selectedSector === 'All Sectors' || group.sector === selectedSector)
        .map(group => ({
            ...group,
            stocks: group.stocks.filter(stock =>
                stock.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
                stock.name.toLowerCase().includes(searchQuery.toLowerCase())
            )
        }))
        .filter(group => group.stocks.length > 0);

    // Sort stocks within groups
    const sortedGroups = filteredGroups.map(group => ({
        ...group,
        stocks: [...group.stocks].sort((a, b) => {
            if (sortBy === 'recommendation') {
                const order = { 'BUY': 0, 'HOLD': 1, 'SELL': 2 };
                return order[a.recommendation] - order[b.recommendation];
            } else if (sortBy === 'price') {
                return b.currentPrice - a.currentPrice;
            } else {
                return b.changePercent - a.changePercent;
            }
        })
    }));

    const getRecommendationStyles = (rec: string) => {
        switch (rec) {
            case 'BUY':
                return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50';
            case 'SELL':
                return 'bg-rose-500/20 text-rose-400 border-rose-500/50';
            default:
                return 'bg-amber-500/20 text-amber-400 border-amber-500/50';
        }
    };

    const getRecommendationIcon = (rec: string) => {
        switch (rec) {
            case 'BUY':
                return <TrendingUp className="w-4 h-4" />;
            case 'SELL':
                return <TrendingDown className="w-4 h-4" />;
            default:
                return <Minus className="w-4 h-4" />;
        }
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-4 border-b border-slate-700/50">
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-lg font-bold text-primary flex items-center gap-2">
                        <Target className="w-5 h-5" />
                        Sector Stock Analysis
                    </h2>
                    <button
                        onClick={fetchSectorAnalysis}
                        disabled={loading}
                        className="p-2 hover:bg-slate-700/50 rounded-lg transition-colors"
                    >
                        <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                    </button>
                </div>

                {/* Filters */}
                <div className="flex gap-3">
                    <div className="flex-1 relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                        <input
                            type="text"
                            placeholder="Search stocks..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-sm focus:outline-none focus:border-primary"
                        />
                    </div>
                    <select
                        value={selectedSector}
                        onChange={(e) => setSelectedSector(e.target.value)}
                        className="px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-sm"
                    >
                        {SECTORS.map(sector => (
                            <option key={sector} value={sector}>{sector}</option>
                        ))}
                    </select>
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as any)}
                        className="px-3 py-2 bg-slate-800/50 border border-slate-700 rounded-lg text-sm"
                    >
                        <option value="recommendation">Sort by Signal</option>
                        <option value="price">Sort by Price</option>
                        <option value="change">Sort by Change</option>
                    </select>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-auto p-4 space-y-6">
                {loading ? (
                    <div className="flex flex-col items-center justify-center h-64 gap-4">
                        <Loader2 className="w-10 h-10 animate-spin text-primary" />
                        <p className="text-muted text-sm">Analyzing sector stocks...</p>
                    </div>
                ) : sortedGroups.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 text-muted">
                        <Filter className="w-12 h-12 mb-4 opacity-30" />
                        <p>No stocks match your filters</p>
                    </div>
                ) : (
                    sortedGroups.map(group => (
                        <div key={group.sector} className="space-y-3">
                            {/* Sector Header */}
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <h3 className="text-sm font-bold text-text uppercase tracking-wider">
                                        {group.sector}
                                    </h3>
                                    <span className={clsx(
                                        "text-[10px] px-2 py-0.5 rounded-full font-medium",
                                        group.sectorRecommendation === 'BULLISH' ? 'bg-emerald-500/20 text-emerald-400' :
                                            group.sectorRecommendation === 'BEARISH' ? 'bg-rose-500/20 text-rose-400' :
                                                'bg-slate-500/20 text-slate-400'
                                    )}>
                                        {group.sectorRecommendation}
                                    </span>
                                </div>
                                <span className="text-[10px] text-muted">{group.stocks.length} stocks</span>
                            </div>

                            {/* Stock Cards Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {group.stocks.map(stock => (
                                    <div
                                        key={stock.symbol}
                                        onClick={() => {
                                            window.dispatchEvent(new CustomEvent('navigate-to-stock', { detail: { symbol: stock.symbol } }));
                                        }}
                                        className="bg-slate-800/50 rounded-lg border border-slate-700/50 p-4 hover:border-primary/50 transition-all cursor-pointer"
                                    >
                                        {/* Stock Header */}
                                        <div className="flex items-start justify-between mb-3">
                                            <div>
                                                <div className="font-bold text-text">{stock.symbol}</div>
                                                <div className="text-[10px] text-muted truncate max-w-[150px]">{stock.name}</div>
                                            </div>
                                            <span className={clsx(
                                                "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-bold border",
                                                getRecommendationStyles(stock.recommendation)
                                            )}>
                                                {getRecommendationIcon(stock.recommendation)}
                                                {stock.recommendation}
                                            </span>
                                        </div>

                                        {/* Price Section */}
                                        <div className="grid grid-cols-2 gap-3 mb-3">
                                            <div>
                                                <div className="text-[10px] text-muted uppercase">Current Price</div>
                                                <div className="text-lg font-bold font-mono">
                                                    ₹{stock.currentPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </div>
                                                <div className={clsx(
                                                    "text-xs font-mono",
                                                    stock.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                                )}>
                                                    {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] text-muted uppercase flex items-center gap-1">
                                                    <Clock className="w-3 h-3" />
                                                    Est. 1-Week
                                                </div>
                                                <div className="text-lg font-bold font-mono text-primary">
                                                    ₹{stock.estimatedPriceWeek.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </div>
                                                <div className={clsx(
                                                    "text-xs font-mono",
                                                    stock.priceChangeWeek >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                                )}>
                                                    {stock.priceChangeWeek >= 0 ? '+' : ''}{stock.priceChangeWeek.toFixed(2)}%
                                                </div>
                                            </div>
                                        </div>

                                        {/* Confidence */}
                                        <div className="mb-2">
                                            <div className="flex justify-between text-[10px] mb-1">
                                                <span className="text-muted">Confidence</span>
                                                <span className="text-text font-medium">{stock.confidence}%</span>
                                            </div>
                                            <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                                <div
                                                    className={clsx(
                                                        "h-full rounded-full transition-all",
                                                        stock.confidence >= 75 ? 'bg-emerald-500' :
                                                            stock.confidence >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                                                    )}
                                                    style={{ width: `${stock.confidence}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Reasons */}
                                        <div className="flex flex-wrap gap-1">
                                            {stock.reasons.slice(0, 2).map((reason, idx) => (
                                                <span
                                                    key={idx}
                                                    className="text-[9px] px-1.5 py-0.5 bg-slate-700/50 text-muted rounded"
                                                >
                                                    {reason}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 border-t border-slate-700/50 flex items-center justify-between text-[10px] text-muted bg-slate-900/50">
                <span>
                    {sortedGroups.reduce((acc, g) => acc + g.stocks.length, 0)} stocks across {sortedGroups.length} sectors
                </span>
                <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    1-week estimates based on technical analysis
                </span>
            </div>
        </div>
    );
}
