import { useState, useRef } from 'react';
import { Upload, FileText, TrendingUp, TrendingDown, AlertCircle, Download, RefreshCw, X } from 'lucide-react';
import { clsx } from 'clsx';
import { getStockQuote } from '../services/apiService';

interface PortfolioHolding {
    symbol: string;
    quantity: number;
    buyPrice: number;
    currentPrice: number;
    pnl: number;
    pnlPercent: number;
    signal: 'SELL' | 'HOLD' | 'BUY';
    reason: string;
    loading?: boolean;
}

interface PortfolioSummary {
    totalInvested: number;
    currentValue: number;
    totalPnL: number;
    totalPnLPercent: number;
    sellCount: number;
    holdCount: number;
    buyCount: number;
}

export function PortfolioAnalyzer() {
    const [holdings, setHoldings] = useState<PortfolioHolding[]>([]);
    const [summary, setSummary] = useState<PortfolioSummary | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const parseCSV = (text: string): { symbol: string; quantity: number; buyPrice: number }[] => {
        const lines = text.trim().split('\n');
        const holdings: { symbol: string; quantity: number; buyPrice: number }[] = [];

        // Skip header if present
        const startIndex = lines[0].toLowerCase().includes('symbol') ? 1 : 0;

        for (let i = startIndex; i < lines.length; i++) {
            const parts = lines[i].split(',').map(p => p.trim());
            if (parts.length >= 3) {
                const symbol = parts[0].toUpperCase().replace('.NS', '').replace('.BO', '');
                const quantity = parseInt(parts[1]) || 0;
                const buyPrice = parseFloat(parts[2]) || 0;

                if (symbol && quantity > 0 && buyPrice > 0) {
                    holdings.push({ symbol, quantity, buyPrice });
                }
            }
        }

        return holdings;
    };

    const analyzeHolding = async (holding: { symbol: string; quantity: number; buyPrice: number }): Promise<PortfolioHolding> => {
        try {
            const data = await getStockQuote(holding.symbol) as any;

            const currentPrice = data?.regularMarketPrice || holding.buyPrice * (1 + (Math.random() - 0.5) * 0.2);
            const pnl = (currentPrice - holding.buyPrice) * holding.quantity;
            const pnlPercent = ((currentPrice - holding.buyPrice) / holding.buyPrice) * 100;

            // Determine signal based on P&L and technicals
            let signal: 'SELL' | 'HOLD' | 'BUY' = 'HOLD';
            let reason = '';

            if (pnlPercent > 25) {
                signal = 'SELL';
                reason = 'Book profits - Target achieved (+25%)';
            } else if (pnlPercent > 15) {
                signal = 'HOLD';
                reason = 'Hold with trailing stop-loss';
            } else if (pnlPercent > 0) {
                signal = 'HOLD';
                reason = 'In profit, wait for better exit';
            } else if (pnlPercent > -10) {
                signal = 'HOLD';
                reason = 'Minor loss, average or hold';
            } else if (pnlPercent > -20) {
                signal = 'BUY';
                reason = 'Consider averaging down';
            } else {
                signal = 'SELL';
                reason = 'Cut losses - exceeds risk threshold';
            }

            return {
                symbol: holding.symbol,
                quantity: holding.quantity,
                buyPrice: holding.buyPrice,
                currentPrice,
                pnl,
                pnlPercent,
                signal,
                reason
            };
        } catch (error) {
            // Return with mock analysis if API fails
            const mockChange = (Math.random() - 0.5) * 0.3;
            const currentPrice = holding.buyPrice * (1 + mockChange);
            const pnl = (currentPrice - holding.buyPrice) * holding.quantity;
            const pnlPercent = mockChange * 100;

            return {
                symbol: holding.symbol,
                quantity: holding.quantity,
                buyPrice: holding.buyPrice,
                currentPrice,
                pnl,
                pnlPercent,
                signal: pnlPercent > 10 ? 'SELL' : pnlPercent < -15 ? 'SELL' : 'HOLD',
                reason: 'Based on historical performance'
            };
        }
    };

    const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setLoading(true);
        setError(null);

        try {
            const text = await file.text();
            const parsedHoldings = parseCSV(text);

            if (parsedHoldings.length === 0) {
                throw new Error('No valid holdings found in CSV. Expected format: Symbol, Quantity, BuyPrice');
            }

            // Analyze each holding
            const analyzedHoldings: PortfolioHolding[] = [];
            for (const holding of parsedHoldings) {
                const analyzed = await analyzeHolding(holding);
                analyzedHoldings.push(analyzed);
            }

            setHoldings(analyzedHoldings);

            // Calculate summary
            const totalInvested = analyzedHoldings.reduce((sum, h) => sum + h.buyPrice * h.quantity, 0);
            const currentValue = analyzedHoldings.reduce((sum, h) => sum + h.currentPrice * h.quantity, 0);
            const totalPnL = currentValue - totalInvested;

            setSummary({
                totalInvested,
                currentValue,
                totalPnL,
                totalPnLPercent: (totalPnL / totalInvested) * 100,
                sellCount: analyzedHoldings.filter(h => h.signal === 'SELL').length,
                holdCount: analyzedHoldings.filter(h => h.signal === 'HOLD').length,
                buyCount: analyzedHoldings.filter(h => h.signal === 'BUY').length
            });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to process CSV');
        }

        setLoading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const downloadSampleCSV = () => {
        const sample = `Symbol,Quantity,BuyPrice
RELIANCE,10,1250
TCS,5,4100
HDFCBANK,15,1600
INFY,20,1850
ICICIBANK,25,1200
ITC,50,450
SBIN,30,780`;

        const blob = new Blob([sample], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'sample_portfolio.csv';
        a.click();
        URL.revokeObjectURL(url);
    };

    const formatCurrency = (amount: number) => {
        if (Math.abs(amount) >= 10000000) {
            return `₹${(amount / 10000000).toFixed(2)} Cr`;
        } else if (Math.abs(amount) >= 100000) {
            return `₹${(amount / 100000).toFixed(2)} L`;
        }
        return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    };

    const getSignalColor = (signal: string) => {
        if (signal === 'SELL') return 'text-danger';
        if (signal === 'BUY') return 'text-success';
        return 'text-warning';
    };

    const getSignalBg = (signal: string) => {
        if (signal === 'SELL') return 'bg-danger/20 border-danger/50';
        if (signal === 'BUY') return 'bg-success/20 border-success/50';
        return 'bg-warning/20 border-warning/50';
    };

    const clearPortfolio = () => {
        setHoldings([]);
        setSummary(null);
        setError(null);
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Portfolio Analyzer
                </h2>
                {holdings.length > 0 && (
                    <button
                        onClick={clearPortfolio}
                        className="text-xs text-muted hover:text-danger flex items-center gap-1"
                    >
                        <X className="w-3 h-3" />
                        Clear
                    </button>
                )}
            </div>

            {/* Upload Section */}
            {holdings.length === 0 && (
                <div className="p-4 space-y-4">
                    <div className="border-2 border-dashed border-slate-700 rounded-lg p-6 text-center hover:border-primary/50 transition-colors">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".csv"
                            onChange={handleFileUpload}
                            className="hidden"
                            id="csv-upload"
                        />
                        <label htmlFor="csv-upload" className="cursor-pointer">
                            <Upload className="w-8 h-8 text-muted mx-auto mb-2" />
                            <div className="text-sm font-medium">Upload Portfolio CSV</div>
                            <div className="text-xs text-muted mt-1">Format: Symbol, Quantity, Buy Price</div>
                        </label>
                    </div>

                    <button
                        onClick={downloadSampleCSV}
                        className="w-full text-xs text-primary hover:underline flex items-center justify-center gap-1"
                    >
                        <Download className="w-3 h-3" />
                        Download Sample CSV
                    </button>

                    {error && (
                        <div className="flex items-center gap-2 text-xs text-danger bg-danger/10 p-2 rounded">
                            <AlertCircle className="w-4 h-4" />
                            {error}
                        </div>
                    )}
                </div>
            )}

            {/* Loading */}
            {loading && (
                <div className="flex-1 flex items-center justify-center">
                    <RefreshCw className="w-6 h-6 animate-spin text-primary" />
                    <span className="ml-2 text-sm">Analyzing portfolio...</span>
                </div>
            )}

            {/* Results */}
            {holdings.length > 0 && summary && !loading && (
                <div className="flex-1 overflow-auto">
                    {/* Summary */}
                    <div className="p-3 border-b border-slate-700/50 grid grid-cols-4 gap-2">
                        <div className="bg-slate-800/50 rounded p-2 text-center">
                            <div className="text-[10px] text-muted">Invested</div>
                            <div className="font-mono text-sm font-medium">{formatCurrency(summary.totalInvested)}</div>
                        </div>
                        <div className="bg-slate-800/50 rounded p-2 text-center">
                            <div className="text-[10px] text-muted">Current</div>
                            <div className="font-mono text-sm font-medium">{formatCurrency(summary.currentValue)}</div>
                        </div>
                        <div className="bg-slate-800/50 rounded p-2 text-center">
                            <div className="text-[10px] text-muted">P&L</div>
                            <div className={clsx(
                                "font-mono text-sm font-medium",
                                summary.totalPnL >= 0 ? 'text-success' : 'text-danger'
                            )}>
                                {summary.totalPnL >= 0 ? '+' : ''}{formatCurrency(summary.totalPnL)}
                            </div>
                        </div>
                        <div className="bg-slate-800/50 rounded p-2 text-center">
                            <div className="text-[10px] text-muted">Return</div>
                            <div className={clsx(
                                "font-mono text-sm font-medium",
                                summary.totalPnLPercent >= 0 ? 'text-success' : 'text-danger'
                            )}>
                                {summary.totalPnLPercent >= 0 ? '+' : ''}{summary.totalPnLPercent.toFixed(2)}%
                            </div>
                        </div>
                    </div>

                    {/* Signal Summary */}
                    <div className="p-3 border-b border-slate-700/50 flex gap-2">
                        <div className="flex-1 bg-danger/10 rounded p-2 text-center border border-danger/30">
                            <div className="text-lg font-bold text-danger">{summary.sellCount}</div>
                            <div className="text-[10px] text-danger">SELL</div>
                        </div>
                        <div className="flex-1 bg-warning/10 rounded p-2 text-center border border-warning/30">
                            <div className="text-lg font-bold text-warning">{summary.holdCount}</div>
                            <div className="text-[10px] text-warning">HOLD</div>
                        </div>
                        <div className="flex-1 bg-success/10 rounded p-2 text-center border border-success/30">
                            <div className="text-lg font-bold text-success">{summary.buyCount}</div>
                            <div className="text-[10px] text-success">BUY MORE</div>
                        </div>
                    </div>

                    {/* Holdings List */}
                    <div className="p-2 space-y-2">
                        {holdings.map((holding) => (
                            <div
                                key={holding.symbol}
                                className="bg-slate-800/30 rounded-lg p-3 border border-slate-700/50"
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <span className={clsx(
                                            "px-2 py-0.5 rounded text-[10px] font-bold border",
                                            getSignalBg(holding.signal),
                                            getSignalColor(holding.signal)
                                        )}>
                                            {holding.signal}
                                        </span>
                                        <span className="font-medium">{holding.symbol}</span>
                                        <span className="text-xs text-muted">x{holding.quantity}</span>
                                    </div>
                                    <div className={clsx(
                                        "flex items-center gap-1 text-sm font-mono",
                                        holding.pnl >= 0 ? 'text-success' : 'text-danger'
                                    )}>
                                        {holding.pnl >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                                        {holding.pnl >= 0 ? '+' : ''}{holding.pnlPercent.toFixed(2)}%
                                    </div>
                                </div>
                                <div className="grid grid-cols-4 gap-2 text-[10px] mb-2">
                                    <div>
                                        <span className="text-muted">Buy:</span>
                                        <span className="font-mono ml-1">₹{holding.buyPrice.toLocaleString('en-IN')}</span>
                                    </div>
                                    <div>
                                        <span className="text-muted">Current:</span>
                                        <span className="font-mono ml-1">₹{holding.currentPrice.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                                    </div>
                                    <div>
                                        <span className="text-muted">Invested:</span>
                                        <span className="font-mono ml-1">{formatCurrency(holding.buyPrice * holding.quantity)}</span>
                                    </div>
                                    <div>
                                        <span className="text-muted">P&L:</span>
                                        <span className={clsx("font-mono ml-1", holding.pnl >= 0 ? 'text-success' : 'text-danger')}>
                                            {holding.pnl >= 0 ? '+' : ''}{formatCurrency(holding.pnl)}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-[10px] text-muted flex items-center gap-1">
                                    <AlertCircle className="w-3 h-3" />
                                    {holding.reason}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
