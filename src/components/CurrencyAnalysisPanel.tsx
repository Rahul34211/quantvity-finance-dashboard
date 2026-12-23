import { useState, useEffect } from 'react';
import { DollarSign, RefreshCw, Building2, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { clsx } from 'clsx';

interface CurrencyPair {
    symbol: string;
    name: string;
    rate: number;
    change: number;
    changePercent: number;
    priceSource: 'ONLINE' | 'OFFLINE';
    lastUpdated: Date;
}

interface CurrencyAnalysis {
    signal: 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL';
    confidence: number;
    trend: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    firmRatings: FirmRating[];
}

interface FirmRating {
    firm: string;
    rating: 'BUY' | 'HOLD' | 'SELL';
    target: number;
    date: string;
}

export function CurrencyAnalysisPanel() {
    const [currencies, setCurrencies] = useState<CurrencyPair[]>([]);
    const [selectedCurrency, setSelectedCurrency] = useState<string>('USDINR');
    const [analysis, setAnalysis] = useState<CurrencyAnalysis | null>(null);
    const [loading, setLoading] = useState(true);
    const [isOnline, setIsOnline] = useState(true);

    const fetchCurrencyData = async () => {
        setLoading(true);
        try {
            // Use new /api/currency endpoint
            const response = await fetch('/api/currency');
            const data = await response.json();

            if (data && Array.isArray(data) && data.length > 0) {
                const fetchedCurrencies: CurrencyPair[] = data.map((c: any) => ({
                    symbol: c.symbol,
                    name: c.name,
                    rate: c.rate,
                    change: c.change || 0,
                    changePercent: c.changePercent || 0,
                    priceSource: c.source === 'YAHOO' ? 'ONLINE' : 'OFFLINE',
                    lastUpdated: new Date()
                }));

                setCurrencies(fetchedCurrencies);
                setIsOnline(fetchedCurrencies.some(c => c.priceSource === 'ONLINE'));
                generateAnalysis(selectedCurrency);
            } else {
                throw new Error('No data');
            }
        } catch (error) {
            console.error('Error fetching currencies:', error);
            setCurrencies([
                getMockCurrency('USDINR'),
                getMockCurrency('EURINR'),
                getMockCurrency('GBPINR'),
                getMockCurrency('JPYINR'),
                getMockCurrency('AEDINR'),
            ]);
            setIsOnline(false);
            generateAnalysis(selectedCurrency);
        }
        setLoading(false);
    };

    const getCurrencyName = (pair: string): string => {
        const names: Record<string, string> = {
            'USDINR': 'US Dollar / INR',
            'EURINR': 'Euro / INR',
            'GBPINR': 'British Pound / INR',
            'JPYINR': 'Japanese Yen / INR',
            'AEDINR': 'UAE Dirham / INR',
        };
        return names[pair] || pair;
    };

    const getMockCurrency = (pair: string): CurrencyPair => {
        const mockRates: Record<string, number> = {
            'USDINR': 84.45,
            'EURINR': 89.12,
            'GBPINR': 106.85,
            'JPYINR': 0.56,
            'AEDINR': 22.99,
        };
        return {
            symbol: pair,
            name: getCurrencyName(pair),
            rate: mockRates[pair] || 1,
            change: (Math.random() - 0.5) * 0.5,
            changePercent: (Math.random() - 0.5) * 0.6,
            priceSource: 'OFFLINE',
            lastUpdated: new Date()
        };
    };

    const generateAnalysis = (currencySymbol: string) => {
        // Simulated firm ratings
        const firmRatings: FirmRating[] = [
            { firm: 'Goldman Sachs', rating: 'BUY', target: 85.50, date: 'Dec 2024' },
            { firm: 'Morgan Stanley', rating: 'HOLD', target: 84.00, date: 'Nov 2024' },
            { firm: 'JP Morgan', rating: 'BUY', target: 86.00, date: 'Dec 2024' },
            { firm: 'Citibank', rating: 'SELL', target: 82.50, date: 'Nov 2024' },
            { firm: 'HSBC', rating: 'HOLD', target: 84.25, date: 'Dec 2024' },
            { firm: 'UBS', rating: 'BUY', target: 85.00, date: 'Dec 2024' },
        ];

        const buyCount = firmRatings.filter(r => r.rating === 'BUY').length;
        const sellCount = firmRatings.filter(r => r.rating === 'SELL').length;
        const consensus = buyCount > sellCount ? 'BUY' : buyCount < sellCount ? 'SELL' : 'HOLD';

        setAnalysis({
            signal: consensus === 'BUY' ? 'BUY' : consensus === 'SELL' ? 'SELL' : 'HOLD',
            confidence: Math.floor(60 + Math.random() * 30),
            trend: buyCount > 3 ? 'BULLISH' : sellCount > 3 ? 'BEARISH' : 'NEUTRAL',
            firmRatings
        });
    };

    useEffect(() => {
        fetchCurrencyData();
        const interval = setInterval(fetchCurrencyData, 60000);
        return () => clearInterval(interval);
    }, []);

    const getSignalColor = (signal: string) => {
        if (signal.includes('BUY')) return 'text-success';
        if (signal.includes('SELL')) return 'text-danger';
        return 'text-warning';
    };

    const getSignalBg = (signal: string) => {
        if (signal.includes('BUY')) return 'bg-success/20 border-success/50';
        if (signal.includes('SELL')) return 'bg-danger/20 border-danger/50';
        return 'bg-warning/20 border-warning/50';
    };

    const selectedCurrencyData = currencies.find(c => c.symbol === selectedCurrency);

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header with Online/Offline Status */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-blue-400 flex items-center gap-2">
                    <DollarSign className="w-4 h-4" />
                    Currency Analysis
                </h2>
                <div className="flex items-center gap-2">
                    {/* Connection Status */}
                    <div className={clsx(
                        "flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium",
                        isOnline ? "bg-success/20 text-success" : "bg-danger/20 text-danger"
                    )}>
                        <div className={clsx(
                            "w-2 h-2 rounded-full animate-pulse",
                            isOnline ? "bg-success" : "bg-danger"
                        )} />
                        {isOnline ? 'ONLINE' : 'OFFLINE'}
                    </div>
                    <button
                        onClick={fetchCurrencyData}
                        disabled={loading}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    >
                        <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                    </button>
                </div>
            </div>

            {/* Currency Selector */}
            <div className="p-3 border-b border-slate-700/50 flex gap-2 overflow-x-auto">
                {currencies.map(currency => (
                    <button
                        key={currency.symbol}
                        onClick={() => {
                            setSelectedCurrency(currency.symbol);
                            generateAnalysis(currency.symbol);
                        }}
                        className={clsx(
                            "px-3 py-2 rounded-lg border text-xs font-medium transition-all whitespace-nowrap flex-shrink-0",
                            selectedCurrency === currency.symbol
                                ? "bg-blue-500/20 border-blue-500/50 text-blue-400"
                                : "bg-slate-800/50 border-slate-700 hover:border-blue-500/50"
                        )}
                    >
                        <div className="font-medium">{currency.symbol}</div>
                        <div className="font-mono mt-0.5 flex items-center gap-1">
                            ₹{currency.rate.toFixed(2)}
                            <span className={currency.changePercent >= 0 ? 'text-success' : 'text-danger'}>
                                {currency.changePercent >= 0 ? '+' : ''}{currency.changePercent.toFixed(2)}%
                            </span>
                        </div>
                        <div className={clsx(
                            "text-[9px] mt-0.5 flex items-center gap-0.5",
                            currency.priceSource === 'ONLINE' ? 'text-success' : 'text-danger'
                        )}>
                            <div className={clsx(
                                "w-1.5 h-1.5 rounded-full",
                                currency.priceSource === 'ONLINE' ? 'bg-success' : 'bg-danger'
                            )} />
                            {currency.priceSource}
                        </div>
                    </button>
                ))}
            </div>

            {/* Analysis Section */}
            <div className="flex-1 overflow-auto p-3 space-y-3">
                {analysis && (
                    <>
                        {/* Signal Card */}
                        <div className={clsx("p-4 rounded-lg border", getSignalBg(analysis.signal))}>
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-xs text-muted">Consensus Rating</div>
                                    <div className={clsx("text-2xl font-bold", getSignalColor(analysis.signal))}>
                                        {analysis.signal}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-xs text-muted">Confidence</div>
                                    <div className="text-xl font-bold font-mono">{analysis.confidence}%</div>
                                </div>
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                                <span className="text-xs text-muted">Trend:</span>
                                <span className={clsx(
                                    "text-xs font-medium flex items-center gap-1",
                                    analysis.trend === 'BULLISH' ? 'text-success' :
                                        analysis.trend === 'BEARISH' ? 'text-danger' : 'text-warning'
                                )}>
                                    {analysis.trend === 'BULLISH' ? <ArrowUpRight className="w-3 h-3" /> :
                                        analysis.trend === 'BEARISH' ? <ArrowDownRight className="w-3 h-3" /> : null}
                                    {analysis.trend}
                                </span>
                            </div>
                        </div>

                        {/* Firm Ratings */}
                        <div>
                            <h3 className="text-xs font-medium mb-2 flex items-center gap-1">
                                <Building2 className="w-3 h-3 text-blue-400" />
                                Analyst Firm Ratings
                            </h3>
                            <div className="space-y-1">
                                {analysis.firmRatings.map((rating, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-between p-2 bg-slate-800/30 rounded text-xs"
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className={clsx(
                                                "px-2 py-0.5 rounded text-[10px] font-bold",
                                                rating.rating === 'BUY' ? 'bg-success/20 text-success' :
                                                    rating.rating === 'SELL' ? 'bg-danger/20 text-danger' :
                                                        'bg-warning/20 text-warning'
                                            )}>
                                                {rating.rating}
                                            </span>
                                            <span className="font-medium">{rating.firm}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-muted">
                                            <span className="font-mono">Target: ₹{rating.target.toFixed(2)}</span>
                                            <span>•</span>
                                            <span>{rating.date}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Summary Stats */}
                        <div className="bg-slate-800/50 rounded-lg p-3">
                            <div className="text-xs text-muted mb-2">Rating Distribution</div>
                            <div className="grid grid-cols-3 gap-2 text-center">
                                <div className="bg-success/10 rounded p-2">
                                    <div className="text-lg font-bold text-success">
                                        {analysis.firmRatings.filter(r => r.rating === 'BUY').length}
                                    </div>
                                    <div className="text-[10px] text-success">BUY</div>
                                </div>
                                <div className="bg-warning/10 rounded p-2">
                                    <div className="text-lg font-bold text-warning">
                                        {analysis.firmRatings.filter(r => r.rating === 'HOLD').length}
                                    </div>
                                    <div className="text-[10px] text-warning">HOLD</div>
                                </div>
                                <div className="bg-danger/10 rounded p-2">
                                    <div className="text-lg font-bold text-danger">
                                        {analysis.firmRatings.filter(r => r.rating === 'SELL').length}
                                    </div>
                                    <div className="text-[10px] text-danger">SELL</div>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Footer with clear status */}
            <div className="px-3 py-2 border-t border-slate-700/50 text-[10px] flex items-center justify-between">
                <span className="text-muted">{loading ? 'Updating...' : 'Updated just now'}</span>
                <span className={clsx(
                    "flex items-center gap-1 font-medium",
                    selectedCurrencyData?.priceSource === 'ONLINE' ? 'text-success' : 'text-danger'
                )}>
                    <div className={clsx(
                        "w-2 h-2 rounded-full",
                        selectedCurrencyData?.priceSource === 'ONLINE' ? 'bg-success animate-pulse' : 'bg-danger'
                    )} />
                    {selectedCurrencyData?.priceSource === 'ONLINE' ? 'Live Rates' : 'Offline Mode'}
                </span>
            </div>
        </div>
    );
}
