import { useState } from 'react';
import { Upload, FileSpreadsheet, Play, Download, Check, X, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { bulkAnalyze } from '../services/apiService';

interface AnalysisResult {
    symbol: string;
    price?: number;
    changePercent?: number;
    fiftyDayAvg?: number;
    twoHundredDayAvg?: number;
    recommendation: string;
    status: 'success' | 'error';
    error?: string;
}

export function BulkAnalyzer() {
    const [symbols, setSymbols] = useState('');
    const [results, setResults] = useState<AnalysisResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [mode, setMode] = useState<'input' | 'results'>('input');

    const handleAnalyze = async () => {
        const symbolList = symbols
            .split(/[,\n\s]+/)
            .map(s => s.trim().toUpperCase())
            .filter(s => s.length > 0);

        if (symbolList.length === 0) return;

        setLoading(true);
        try {
            const data = await bulkAnalyze(symbolList) as { results: AnalysisResult[] };
            setResults(data.results);
            setMode('results');
        } catch (error) {
            console.error('Error analyzing symbols:', error);
        }
        setLoading(false);
    };

    const handleCSVUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const lines = text.split('\n');
            const extractedSymbols: string[] = [];

            lines.forEach(line => {
                const cells = line.split(',');
                cells.forEach(cell => {
                    const cleaned = cell.trim().replace(/["']/g, '').toUpperCase();
                    if (cleaned && /^[A-Z0-9]{1,20}$/.test(cleaned)) {
                        extractedSymbols.push(cleaned);
                    }
                });
            });

            setSymbols(extractedSymbols.join('\n'));
        };
        reader.readAsText(file);
    };

    const exportResults = () => {
        const csv = [
            'Symbol,Price,Change%,50-Day Avg,200-Day Avg,Recommendation,Status',
            ...results.map(r =>
                `${r.symbol},${r.price || ''},${r.changePercent || ''},${r.fiftyDayAvg || ''},${r.twoHundredDayAvg || ''},${r.recommendation || ''},${r.status}`
            )
        ].join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `bulk_analysis_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const getRecommendationColor = (rec: string) => {
        if (rec?.includes('BUY')) return 'text-success bg-success/10';
        if (rec?.includes('SELL')) return 'text-danger bg-danger/10';
        return 'text-accent bg-accent/10';
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4" />
                    Bulk Analyzer
                </h2>
                {mode === 'results' && (
                    <button
                        onClick={() => { setMode('input'); setResults([]); }}
                        className="text-xs text-muted hover:text-text"
                    >
                        ← New Analysis
                    </button>
                )}
            </div>

            {mode === 'input' ? (
                <div className="flex-1 p-3 flex flex-col gap-3">
                    {/* Upload Button */}
                    <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-slate-700 rounded-lg cursor-pointer hover:border-primary/50 transition-colors">
                        <Upload className="w-4 h-4 text-muted" />
                        <span className="text-xs text-muted">Upload CSV</span>
                        <input
                            type="file"
                            accept=".csv,.txt"
                            onChange={handleCSVUpload}
                            className="hidden"
                        />
                    </label>

                    {/* Manual Input */}
                    <div className="flex-1">
                        <textarea
                            value={symbols}
                            onChange={(e) => setSymbols(e.target.value)}
                            placeholder="Enter symbols (one per line or comma-separated):&#10;RELIANCE&#10;TCS&#10;INFY&#10;HDFCBANK"
                            className="w-full h-full p-3 bg-slate-900/50 border border-slate-700 rounded-lg text-xs font-mono resize-none focus:outline-none focus:border-primary"
                        />
                    </div>

                    {/* Analyze Button */}
                    <button
                        onClick={handleAnalyze}
                        disabled={loading || !symbols.trim()}
                        className={clsx(
                            "flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors",
                            loading || !symbols.trim()
                                ? "bg-slate-700 text-slate-500 cursor-not-allowed"
                                : "bg-primary text-white hover:bg-primary/90"
                        )}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Analyzing...
                            </>
                        ) : (
                            <>
                                <Play className="w-4 h-4" />
                                Analyze All
                            </>
                        )}
                    </button>
                </div>
            ) : (
                <div className="flex-1 flex flex-col overflow-hidden">
                    {/* Summary */}
                    <div className="p-3 bg-slate-800/30 border-b border-slate-700/50">
                        <div className="grid grid-cols-4 gap-2 text-center text-xs">
                            <div>
                                <div className="text-muted">Total</div>
                                <div className="font-bold">{results.length}</div>
                            </div>
                            <div>
                                <div className="text-muted">Buy</div>
                                <div className="font-bold text-success">
                                    {results.filter(r => r.recommendation?.includes('BUY')).length}
                                </div>
                            </div>
                            <div>
                                <div className="text-muted">Hold</div>
                                <div className="font-bold text-accent">
                                    {results.filter(r => r.recommendation === 'HOLD').length}
                                </div>
                            </div>
                            <div>
                                <div className="text-muted">Sell</div>
                                <div className="font-bold text-danger">
                                    {results.filter(r => r.recommendation?.includes('SELL')).length}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Results List */}
                    <div className="flex-1 overflow-auto">
                        <table className="w-full text-xs">
                            <thead className="bg-slate-800/50 sticky top-0">
                                <tr>
                                    <th className="p-2 text-left text-muted font-medium">Symbol</th>
                                    <th className="p-2 text-right text-muted font-medium">Price</th>
                                    <th className="p-2 text-right text-muted font-medium">Change</th>
                                    <th className="p-2 text-right text-muted font-medium">50 DMA</th>
                                    <th className="p-2 text-right text-muted font-medium">200 DMA</th>
                                    <th className="p-2 text-center text-muted font-medium">Signal</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-700/30">
                                {results.map((result) => (
                                    <tr key={result.symbol} className="hover:bg-slate-700/20">
                                        <td className="p-2 font-mono font-medium">{result.symbol}</td>
                                        <td className="p-2 text-right font-mono">
                                            {result.status === 'success' ? `₹${result.price?.toFixed(2)}` : '-'}
                                        </td>
                                        <td className={clsx(
                                            "p-2 text-right font-mono",
                                            (result.changePercent || 0) >= 0 ? 'text-success' : 'text-danger'
                                        )}>
                                            {result.status === 'success'
                                                ? `${(result.changePercent || 0) >= 0 ? '+' : ''}${result.changePercent?.toFixed(2)}%`
                                                : '-'
                                            }
                                        </td>
                                        <td className="p-2 text-right font-mono text-slate-400">
                                            {result.status === 'success' ? `₹${result.fiftyDayAvg?.toFixed(1)}` : '-'}
                                        </td>
                                        <td className="p-2 text-right font-mono text-slate-400">
                                            {result.status === 'success' ? `₹${result.twoHundredDayAvg?.toFixed(1)}` : '-'}
                                        </td>
                                        <td className="p-2 text-center">
                                            {result.status === 'success' ? (
                                                <span className={clsx(
                                                    "px-2 py-0.5 rounded text-[10px] font-bold",
                                                    getRecommendationColor(result.recommendation)
                                                )}>
                                                    {result.recommendation}
                                                </span>
                                            ) : (
                                                <span className="text-danger text-[10px]">Error</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Export Button */}
                    <div className="p-3 border-t border-slate-700/50">
                        <button
                            onClick={exportResults}
                            className="w-full flex items-center justify-center gap-2 py-2 bg-slate-700 hover:bg-slate-600 rounded text-xs font-medium transition-colors"
                        >
                            <Download className="w-3 h-3" />
                            Export CSV
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
