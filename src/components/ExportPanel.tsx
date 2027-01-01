import { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Loader2, Check } from 'lucide-react';
import { clsx } from 'clsx';
import { useMarketData } from '../context/MarketDataContext';

interface ExportableStock {
    symbol: string;
    name: string;
    price?: number;
    change?: number;
    changePercent?: number;
    [key: string]: any;
}

interface ExportData {
    stocks: any[];
    timestamp: string;
}

export function ExportPanel() {
    const { watchlist } = useMarketData();
    const [exporting, setExporting] = useState<string | null>(null);
    const [exported, setExported] = useState<string | null>(null);

    const downloadFile = (content: string, filename: string, type: string) => {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const exportToCSV = async () => {
        setExporting('csv');
        try {
            // Fetch latest data for watchlist
            const stocksData = await Promise.all(
                watchlist.map(async (stock: ExportableStock) => {
                    try {
                        const response = await fetch(`/api/stock/${stock.symbol}`);
                        const data = await response.json();
                        return {
                            symbol: stock.symbol,
                            name: stock.name,
                            price: data.regularMarketPrice || stock.price,
                            change: data.regularMarketChange || stock.change,
                            changePercent: data.regularMarketChangePercent || stock.changePercent,
                            volume: data.regularMarketVolume || 0,
                            dayHigh: data.regularMarketDayHigh || 0,
                            dayLow: data.regularMarketDayLow || 0,
                            marketCap: data.marketCap || 0,
                        };
                    } catch {
                        return stock;
                    }
                })
            );

            // Create CSV content
            const headers = ['Symbol', 'Name', 'Price', 'Change', 'Change %', 'Volume', 'Day High', 'Day Low', 'Market Cap'];
            const rows = stocksData.map(s => [
                s.symbol,
                s.name,
                s.price?.toFixed(2) || '',
                s.change?.toFixed(2) || '',
                s.changePercent?.toFixed(2) || '',
                s.volume?.toLocaleString() || '',
                s.dayHigh?.toFixed(2) || '',
                s.dayLow?.toFixed(2) || '',
                s.marketCap?.toLocaleString() || ''
            ]);

            const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
            const filename = `quantvity_export_${new Date().toISOString().split('T')[0]}.csv`;

            downloadFile(csv, filename, 'text/csv');
            setExported('csv');
            setTimeout(() => setExported(null), 3000);
        } catch (error) {
            console.error('Export error:', error);
        }
        setExporting(null);
    };

    const exportToJSON = async () => {
        setExporting('json');
        try {
            const stocksData = await Promise.all(
                watchlist.map(async (stock: ExportableStock) => {
                    try {
                        const [quoteRes, analysisRes] = await Promise.all([
                            fetch(`/api/stock/${stock.symbol}`),
                            fetch(`/api/analyze/${stock.symbol}`)
                        ]);
                        const quote = await quoteRes.json();
                        const analysis = await analysisRes.json();
                        return {
                            ...stock,
                            quote,
                            analysis
                        };
                    } catch {
                        return stock;
                    }
                })
            );

            const exportData: ExportData = {
                stocks: stocksData,
                timestamp: new Date().toISOString()
            };

            const json = JSON.stringify(exportData, null, 2);
            const filename = `quantvity_export_${new Date().toISOString().split('T')[0]}.json`;

            downloadFile(json, filename, 'application/json');
            setExported('json');
            setTimeout(() => setExported(null), 3000);
        } catch (error) {
            console.error('Export error:', error);
        }
        setExporting(null);
    };

    const exportToHTML = async () => {
        setExporting('html');
        try {
            const stocksData = await Promise.all(
                watchlist.map(async (stock: ExportableStock) => {
                    try {
                        const [quoteRes, analysisRes] = await Promise.all([
                            fetch(`/api/stock/${stock.symbol}`),
                            fetch(`/api/analyze/${stock.symbol}`)
                        ]);
                        return {
                            ...stock,
                            quote: await quoteRes.json(),
                            analysis: await analysisRes.json()
                        };
                    } catch {
                        return stock;
                    }
                })
            );

            const html = `
<!DOCTYPE html>
<html>
<head>
    <title>Quantvity AI Finance Report - ${new Date().toLocaleDateString()}</title>
    <style>
        body { font-family: 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; padding: 20px; }
        h1 { color: #818cf8; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #334155; }
        th { background: #1e293b; color: #94a3b8; font-weight: 600; }
        .positive { color: #22c55e; }
        .negative { color: #ef4444; }
        .buy { background: #22c55e20; color: #22c55e; padding: 4px 8px; border-radius: 4px; }
        .sell { background: #ef444420; color: #ef4444; padding: 4px 8px; border-radius: 4px; }
        .hold { background: #eab30820; color: #eab308; padding: 4px 8px; border-radius: 4px; }
        .footer { margin-top: 40px; color: #64748b; font-size: 12px; }
    </style>
</head>
<body>
    <h1>🚀 Quantvity AI Finance Report</h1>
    <p>Generated: ${new Date().toLocaleString()}</p>
    
    <table>
        <tr>
            <th>Symbol</th>
            <th>Name</th>
            <th>Price</th>
            <th>Change</th>
            <th>Recommendation</th>
            <th>Confidence</th>
        </tr>
        ${stocksData.map(s => `
        <tr>
            <td><strong>${s.symbol}</strong></td>
            <td>${s.name}</td>
            <td>₹${(s.quote?.regularMarketPrice || s.price)?.toFixed(2)}</td>
            <td class="${(s.quote?.regularMarketChangePercent || s.changePercent) >= 0 ? 'positive' : 'negative'}">
                ${(s.quote?.regularMarketChangePercent || s.changePercent)?.toFixed(2)}%
            </td>
            <td><span class="${(s.analysis?.recommendation || '').toLowerCase().includes('buy') ? 'buy' : (s.analysis?.recommendation || '').toLowerCase().includes('sell') ? 'sell' : 'hold'}">${s.analysis?.recommendation || 'N/A'}</span></td>
            <td>${s.analysis?.confidence || '-'}%</td>
        </tr>
        `).join('')}
    </table>
    
    <div class="footer">
        <p>This report is for informational purposes only. Not financial advice.</p>
        <p>Powered by Quantvity AI Finance Terminal</p>
    </div>
</body>
</html>`;

            const filename = `quantvity_report_${new Date().toISOString().split('T')[0]}.html`;
            downloadFile(html, filename, 'text/html');
            setExported('html');
            setTimeout(() => setExported(null), 3000);
        } catch (error) {
            console.error('Export error:', error);
        }
        setExporting(null);
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <Download className="w-4 h-4" />
                    Export Reports
                </h2>
                <p className="text-[10px] text-muted mt-1">
                    Export your watchlist data and analysis
                </p>
            </div>

            {/* Export Options */}
            <div className="flex-1 p-3 space-y-3">
                {/* CSV Export */}
                <button
                    onClick={exportToCSV}
                    disabled={exporting !== null}
                    className={clsx(
                        "w-full p-4 rounded-lg border transition-all text-left",
                        exported === 'csv'
                            ? "border-success bg-success/10"
                            : "border-slate-700 hover:border-primary hover:bg-slate-800/50"
                    )}
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <FileSpreadsheet className="w-8 h-8 text-green-400" />
                            <div>
                                <div className="font-medium">Export to CSV</div>
                                <div className="text-[11px] text-muted">Spreadsheet format for Excel/Google Sheets</div>
                            </div>
                        </div>
                        {exporting === 'csv' ? (
                            <Loader2 className="w-5 h-5 animate-spin text-muted" />
                        ) : exported === 'csv' ? (
                            <Check className="w-5 h-5 text-success" />
                        ) : (
                            <Download className="w-5 h-5 text-muted" />
                        )}
                    </div>
                </button>

                {/* JSON Export */}
                <button
                    onClick={exportToJSON}
                    disabled={exporting !== null}
                    className={clsx(
                        "w-full p-4 rounded-lg border transition-all text-left",
                        exported === 'json'
                            ? "border-success bg-success/10"
                            : "border-slate-700 hover:border-primary hover:bg-slate-800/50"
                    )}
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <FileText className="w-8 h-8 text-blue-400" />
                            <div>
                                <div className="font-medium">Export to JSON</div>
                                <div className="text-[11px] text-muted">Full data with analysis for developers</div>
                            </div>
                        </div>
                        {exporting === 'json' ? (
                            <Loader2 className="w-5 h-5 animate-spin text-muted" />
                        ) : exported === 'json' ? (
                            <Check className="w-5 h-5 text-success" />
                        ) : (
                            <Download className="w-5 h-5 text-muted" />
                        )}
                    </div>
                </button>

                {/* HTML Report */}
                <button
                    onClick={exportToHTML}
                    disabled={exporting !== null}
                    className={clsx(
                        "w-full p-4 rounded-lg border transition-all text-left",
                        exported === 'html'
                            ? "border-success bg-success/10"
                            : "border-slate-700 hover:border-primary hover:bg-slate-800/50"
                    )}
                >
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <FileText className="w-8 h-8 text-purple-400" />
                            <div>
                                <div className="font-medium">Export HTML Report</div>
                                <div className="text-[11px] text-muted">Styled report with recommendations</div>
                            </div>
                        </div>
                        {exporting === 'html' ? (
                            <Loader2 className="w-5 h-5 animate-spin text-muted" />
                        ) : exported === 'html' ? (
                            <Check className="w-5 h-5 text-success" />
                        ) : (
                            <Download className="w-5 h-5 text-muted" />
                        )}
                    </div>
                </button>
            </div>

            {/* Footer */}
            <div className="px-3 py-2 border-t border-slate-700/50 text-[10px] text-muted">
                {watchlist.length} stocks in watchlist
            </div>
        </div>
    );
}
