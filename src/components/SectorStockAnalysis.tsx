import { useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export function SectorStockAnalysis() {
    const [loading, setLoading] = useState(true);
    const [warning, setWarning] = useState('Verified sector-index and benchmark history are not connected.');

    const checkAvailability = async () => {
        setLoading(true);
        try {
            const response = await fetch('/api/stocks/sector-analysis');
            const data = await response.json();
            setWarning(data?.warning || 'Verified sector analysis is unavailable.');
        } catch (error) {
            console.error('Sector analysis unavailable:', error);
            setWarning('Sector analysis could not be loaded. No sample recommendations are displayed.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        checkAvailability();
    }, []);

    return (
        <div className="h-full flex items-center justify-center p-6 bg-slate-950/50">
            <div className="max-w-2xl w-full rounded-2xl border border-slate-700 bg-slate-900/60 p-6">
                <div className="flex items-center justify-between gap-3 mb-4">
                    <div>
                        <h2 className="text-lg font-bold text-white">Sector Stock Analysis</h2>
                        <p className="text-xs text-slate-500">Relative strength and sector-level screening</p>
                    </div>
                    <button onClick={checkAvailability} disabled={loading}
                        className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-50"
                        aria-label="Refresh sector data">
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
                <div className="flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-amber-300" />
                    <div className="text-xs leading-relaxed text-amber-200">
                        {loading ? 'Checking sector-data availability...' : warning}
                    </div>
                </div>
                <p className="mt-4 text-[10px] text-slate-500">
                    A valid sector view requires dated constituent prices, sector-index history, a benchmark series, and comparable corporate-action-adjusted returns. No weekly price target or BUY/SELL label is inferred from a single day's change.
                </p>
            </div>
        </div>
    );
}
