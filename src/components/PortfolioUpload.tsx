import { useState, useCallback, useRef } from 'react';
import { Upload, FileSpreadsheet, AlertCircle, Check, TrendingUp, TrendingDown, Minus, X, Download, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import * as XLSX from 'xlsx';

interface PortfolioHolding {
    stockName: string;
    isin?: string;
    symbol?: string;
    quantity: number;
    buyDate?: string;
    buyPrice: number;
    buyValue: number;
    currentPrice?: number;
    currentValue?: number;
    pnl?: number;
    pnlPercent?: number;
    recommendation?: 'BUY' | 'SELL' | 'HOLD';
    confidence?: number;
}

interface UploadStatus {
    status: 'idle' | 'parsing' | 'enriching' | 'done' | 'error';
    message: string;
    progress: number;
}

export function PortfolioUpload() {
    const [holdings, setHoldings] = useState<PortfolioHolding[]>([]);
    const [uploadStatus, setUploadStatus] = useState<UploadStatus>({ status: 'idle', message: '', progress: 0 });
    const [dragActive, setDragActive] = useState(false);
    const [summary, setSummary] = useState<{ totalInvested: number; currentValue: number; totalPnl: number; pnlPercent: number } | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const parseExcelFile = useCallback(async (file: File) => {
        setUploadStatus({ status: 'parsing', message: 'Reading Excel file...', progress: 10 });

        try {
            const buffer = await file.arrayBuffer();
            const workbook = XLSX.read(buffer, { type: 'array' });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const jsonData = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

            if (jsonData.length === 0) {
                throw new Error('No data found in Excel file');
            }

            setUploadStatus({ status: 'parsing', message: `Found ${jsonData.length} holdings...`, progress: 30 });

            // Map columns dynamically based on headers
            const parsed: PortfolioHolding[] = jsonData.map((row: any) => {
                // Try to detect column names flexibly
                const stockName = row['Stock name'] || row['Company Name'] || row['Name'] || row['Stock'] || '';
                const isin = row['ISIN'] || row['isin'] || '';
                const symbol = row['Symbol'] || row['symbol'] || row['Ticker'] || '';
                const quantity = parseFloat(row['Quantity'] || row['Qty'] || row['Units'] || 0);
                const buyDate = row['Buy date'] || row['Purchase Date'] || row['Date'] || '';
                const buyPrice = parseFloat(row['Buy price'] || row['Purchase Price'] || row['Avg Price'] || row['Avg. Price'] || 0);
                const buyValue = parseFloat(row['Buy value'] || row['Investment Value'] || row['Invested'] || 0) || (quantity * buyPrice);

                return {
                    stockName,
                    isin,
                    symbol,
                    quantity,
                    buyDate,
                    buyPrice,
                    buyValue
                };
            }).filter((h: PortfolioHolding) => h.stockName && h.quantity > 0);

            if (parsed.length === 0) {
                throw new Error('Could not parse any valid holdings. Please check column names.');
            }

            setUploadStatus({ status: 'enriching', message: 'Fetching current prices...', progress: 50 });

            // Enrich with current prices and recommendations
            const enriched = await enrichHoldings(parsed);

            setHoldings(enriched);

            // Calculate summary
            const totalInvested = enriched.reduce((acc, h) => acc + h.buyValue, 0);
            const currentValue = enriched.reduce((acc, h) => acc + (h.currentValue || h.buyValue), 0);
            const totalPnl = currentValue - totalInvested;
            const pnlPercent = totalInvested > 0 ? (totalPnl / totalInvested) * 100 : 0;

            setSummary({ totalInvested, currentValue, totalPnl, pnlPercent });
            setUploadStatus({ status: 'done', message: `Successfully analyzed ${enriched.length} holdings`, progress: 100 });

        } catch (error: any) {
            console.error('Parse error:', error);
            setUploadStatus({ status: 'error', message: error.message || 'Failed to parse file', progress: 0 });
        }
    }, []);

    const enrichHoldings = async (holdings: PortfolioHolding[]): Promise<PortfolioHolding[]> => {
        const enriched: PortfolioHolding[] = [];

        for (let i = 0; i < holdings.length; i++) {
            const holding = holdings[i];
            setUploadStatus({
                status: 'enriching',
                message: `Analyzing ${holding.stockName || holding.symbol}... (${i + 1}/${holdings.length})`,
                progress: 50 + Math.floor((i / holdings.length) * 40)
            });

            try {
                // Try to get current price from server
                const symbolToFetch = holding.symbol || holding.stockName.split(' ')[0];
                const response = await fetch(`/api/stock/${symbolToFetch}`);

                if (response.ok) {
                    const data = await response.json();
                    const currentPrice = data.regularMarketPrice || holding.buyPrice;
                    const currentValue = currentPrice * holding.quantity;
                    const pnl = currentValue - holding.buyValue;
                    const pnlPercent = holding.buyValue > 0 ? (pnl / holding.buyValue) * 100 : 0;

                    // Generate recommendation based on P&L and momentum
                    let recommendation: 'BUY' | 'SELL' | 'HOLD' = 'HOLD';
                    let confidence = 60;

                    if (pnlPercent < -15) {
                        recommendation = 'SELL';
                        confidence = 75;
                    } else if (pnlPercent < -5) {
                        recommendation = 'HOLD';
                        confidence = 65;
                    } else if (pnlPercent > 20) {
                        recommendation = 'HOLD'; // Book partial profits
                        confidence = 70;
                    } else if (pnlPercent > 0 && pnlPercent < 10) {
                        recommendation = 'BUY'; // Accumulate
                        confidence = 68;
                    } else {
                        recommendation = 'HOLD';
                        confidence = 55;
                    }

                    enriched.push({
                        ...holding,
                        currentPrice,
                        currentValue,
                        pnl,
                        pnlPercent,
                        recommendation,
                        confidence
                    });
                } else {
                    // Fallback if API fails
                    enriched.push({
                        ...holding,
                        currentPrice: holding.buyPrice,
                        currentValue: holding.buyValue,
                        pnl: 0,
                        pnlPercent: 0,
                        recommendation: 'HOLD',
                        confidence: 50
                    });
                }
            } catch (error) {
                // Fallback on error
                enriched.push({
                    ...holding,
                    currentPrice: holding.buyPrice,
                    currentValue: holding.buyValue,
                    pnl: 0,
                    pnlPercent: 0,
                    recommendation: 'HOLD',
                    confidence: 50
                });
            }

            // Small delay to prevent rate limiting
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        return enriched;
    };

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true);
        } else if (e.type === 'dragleave') {
            setDragActive(false);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);

        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            const file = e.dataTransfer.files[0];
            if (file.name.match(/\.(xlsx|xls)$/i)) {
                parseExcelFile(file);
            } else {
                setUploadStatus({ status: 'error', message: 'Please upload an Excel file (.xlsx or .xls)', progress: 0 });
            }
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            parseExcelFile(e.target.files[0]);
        }
    };

    const clearData = () => {
        setHoldings([]);
        setSummary(null);
        setUploadStatus({ status: 'idle', message: '', progress: 0 });
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const downloadSampleTemplate = () => {
        const sampleData = [
            { 'Stock name': 'Reliance Industries', 'ISIN': 'INE002A01018', 'Symbol': 'RELIANCE', 'Quantity': 10, 'Buy date': '2024-01-15', 'Buy price': 2500, 'Buy value': 25000 },
            { 'Stock name': 'Tata Consultancy Services', 'ISIN': 'INE467B01029', 'Symbol': 'TCS', 'Quantity': 5, 'Buy date': '2024-02-20', 'Buy price': 3800, 'Buy value': 19000 },
            { 'Stock name': 'HDFC Bank', 'ISIN': 'INE040A01034', 'Symbol': 'HDFCBANK', 'Quantity': 15, 'Buy date': '2024-03-10', 'Buy price': 1600, 'Buy value': 24000 },
        ];

        const ws = XLSX.utils.json_to_sheet(sampleData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Portfolio');
        XLSX.writeFile(wb, 'portfolio_template.xlsx');
    };

    const getRecommendationStyles = (rec: string) => {
        switch (rec) {
            case 'BUY':
                return 'bg-emerald-500/20 text-emerald-400';
            case 'SELL':
                return 'bg-rose-500/20 text-rose-400';
            default:
                return 'bg-amber-500/20 text-amber-400';
        }
    };

    const getRecommendationIcon = (rec: string) => {
        switch (rec) {
            case 'BUY':
                return <TrendingUp className="w-3 h-3" />;
            case 'SELL':
                return <TrendingDown className="w-3 h-3" />;
            default:
                return <Minus className="w-3 h-3" />;
        }
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-4 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-lg font-bold text-primary flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5" />
                    Portfolio Import & Analysis
                </h2>
                <div className="flex items-center gap-2">
                    <button
                        onClick={downloadSampleTemplate}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
                    >
                        <Download className="w-3 h-3" />
                        Sample Template
                    </button>
                    {holdings.length > 0 && (
                        <button
                            onClick={clearData}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 rounded-lg transition-colors"
                        >
                            <X className="w-3 h-3" />
                            Clear
                        </button>
                    )}
                </div>
            </div>

            {/* Upload Zone or Results */}
            <div className="flex-1 overflow-auto p-4">
                {holdings.length === 0 ? (
                    // Upload Zone
                    <div
                        onDragEnter={handleDrag}
                        onDragLeave={handleDrag}
                        onDragOver={handleDrag}
                        onDrop={handleDrop}
                        className={clsx(
                            "h-full border-2 border-dashed rounded-xl transition-all flex flex-col items-center justify-center gap-4",
                            dragActive ? 'border-primary bg-primary/10' : 'border-slate-600 hover:border-slate-500',
                            uploadStatus.status === 'error' && 'border-rose-500 bg-rose-500/10'
                        )}
                    >
                        {uploadStatus.status === 'parsing' || uploadStatus.status === 'enriching' ? (
                            <div className="flex flex-col items-center gap-4">
                                <Loader2 className="w-12 h-12 animate-spin text-primary" />
                                <div className="text-center">
                                    <p className="text-sm font-medium text-text">{uploadStatus.message}</p>
                                    <div className="w-48 h-2 bg-slate-700 rounded-full mt-3 overflow-hidden">
                                        <div
                                            className="h-full bg-primary rounded-full transition-all duration-300"
                                            style={{ width: `${uploadStatus.progress}%` }}
                                        />
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                {uploadStatus.status === 'error' ? (
                                    <AlertCircle className="w-12 h-12 text-rose-400" />
                                ) : (
                                    <Upload className="w-12 h-12 text-muted" />
                                )}

                                <div className="text-center">
                                    {uploadStatus.status === 'error' ? (
                                        <p className="text-sm text-rose-400">{uploadStatus.message}</p>
                                    ) : (
                                        <>
                                            <p className="text-sm font-medium text-text">
                                                Drop your portfolio Excel file here
                                            </p>
                                            <p className="text-xs text-muted mt-1">
                                                or click to browse
                                            </p>
                                        </>
                                    )}
                                </div>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".xlsx,.xls"
                                    onChange={handleFileSelect}
                                    className="hidden"
                                    id="portfolio-file"
                                />
                                <label
                                    htmlFor="portfolio-file"
                                    className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 cursor-pointer transition-colors"
                                >
                                    Select Excel File
                                </label>

                                <p className="text-[10px] text-muted mt-4">
                                    Expected columns: Stock name, ISIN, Quantity, Buy date, Buy price, Buy value
                                </p>
                            </>
                        )}
                    </div>
                ) : (
                    // Results
                    <div className="space-y-4">
                        {/* Summary Cards */}
                        {summary && (
                            <div className="grid grid-cols-4 gap-3">
                                <div className="bg-slate-800/50 rounded-lg p-4">
                                    <div className="text-[10px] text-muted uppercase">Total Invested</div>
                                    <div className="text-xl font-bold font-mono">
                                        ₹{summary.totalInvested.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                                <div className="bg-slate-800/50 rounded-lg p-4">
                                    <div className="text-[10px] text-muted uppercase">Current Value</div>
                                    <div className="text-xl font-bold font-mono text-primary">
                                        ₹{summary.currentValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                                <div className="bg-slate-800/50 rounded-lg p-4">
                                    <div className="text-[10px] text-muted uppercase">Total P&L</div>
                                    <div className={clsx(
                                        "text-xl font-bold font-mono",
                                        summary.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                    )}>
                                        {summary.totalPnl >= 0 ? '+' : ''}₹{summary.totalPnl.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </div>
                                </div>
                                <div className="bg-slate-800/50 rounded-lg p-4">
                                    <div className="text-[10px] text-muted uppercase">Returns</div>
                                    <div className={clsx(
                                        "text-xl font-bold font-mono flex items-center gap-1",
                                        summary.pnlPercent >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                    )}>
                                        {summary.pnlPercent >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                                        {summary.pnlPercent >= 0 ? '+' : ''}{summary.pnlPercent.toFixed(2)}%
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Holdings Table */}
                        <div className="bg-slate-800/30 rounded-lg overflow-hidden">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-slate-800/50 text-[10px] text-muted uppercase">
                                        <th className="text-left p-3">Stock</th>
                                        <th className="text-right p-3">Qty</th>
                                        <th className="text-right p-3">Buy Price</th>
                                        <th className="text-right p-3">Current Price</th>
                                        <th className="text-right p-3">P&L</th>
                                        <th className="text-right p-3">P&L %</th>
                                        <th className="text-center p-3">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-700/30">
                                    {holdings.map((holding, idx) => (
                                        <tr key={idx} className="hover:bg-slate-700/20 transition-colors">
                                            <td className="p-3">
                                                <div className="font-medium">{holding.symbol || holding.stockName.split(' ')[0]}</div>
                                                <div className="text-[10px] text-muted truncate max-w-[200px]">{holding.stockName}</div>
                                            </td>
                                            <td className="text-right p-3 font-mono">{holding.quantity}</td>
                                            <td className="text-right p-3 font-mono">₹{holding.buyPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            <td className="text-right p-3 font-mono text-primary">
                                                ₹{(holding.currentPrice || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td className={clsx(
                                                "text-right p-3 font-mono",
                                                (holding.pnl || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                            )}>
                                                {(holding.pnl || 0) >= 0 ? '+' : ''}₹{(holding.pnl || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                            <td className={clsx(
                                                "text-right p-3 font-mono font-bold",
                                                (holding.pnlPercent || 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'
                                            )}>
                                                {(holding.pnlPercent || 0) >= 0 ? '+' : ''}{(holding.pnlPercent || 0).toFixed(2)}%
                                            </td>
                                            <td className="p-3">
                                                <div className="flex items-center justify-center">
                                                    <span className={clsx(
                                                        "flex items-center gap-1 px-2 py-1 rounded text-xs font-bold",
                                                        getRecommendationStyles(holding.recommendation || 'HOLD')
                                                    )}>
                                                        {getRecommendationIcon(holding.recommendation || 'HOLD')}
                                                        {holding.recommendation || 'HOLD'}
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2 border-t border-slate-700/50 flex items-center justify-between text-[10px] text-muted bg-slate-900/50">
                <span>
                    {holdings.length > 0 ? `${holdings.length} holdings analyzed` : 'Upload Excel file to analyze portfolio'}
                </span>
                {uploadStatus.status === 'done' && (
                    <span className="flex items-center gap-1 text-emerald-400">
                        <Check className="w-3 h-3" />
                        Analysis complete
                    </span>
                )}
            </div>
        </div>
    );
}
