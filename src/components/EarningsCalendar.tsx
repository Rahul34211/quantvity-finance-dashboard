import { useState, useEffect } from 'react';
import { Calendar, TrendingUp, TrendingDown, RefreshCw, Clock } from 'lucide-react';
import { clsx } from 'clsx';

interface EarningsEvent {
    symbol: string;
    name: string;
    date: string;
    quarter: string;
    estimatedEPS: number;
    previousEPS: number;
}

export function EarningsCalendar() {
    const [earnings, setEarnings] = useState<EarningsEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [days, setDays] = useState(30);

    const fetchEarnings = async () => {
        setLoading(true);
        try {
            const response = await fetch(`/api/earnings-calendar?days=${days}`);
            const data = await response.json();
            setEarnings(data.upcoming || []);
        } catch (error) {
            console.error('Error fetching earnings:', error);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchEarnings();
    }, [days]);

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        const diffDays = Math.ceil((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return 'Tomorrow';
        if (diffDays <= 7) return `In ${diffDays} days`;

        return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    };

    const getEPSChange = (estimated: number, previous: number) => {
        return ((estimated - previous) / previous * 100).toFixed(1);
    };

    return (
        <div className="h-full flex flex-col bg-surface/30 rounded-lg border border-slate-700/50">
            {/* Header */}
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Earnings Calendar
                </h2>
                <div className="flex items-center gap-2">
                    <select
                        value={days}
                        onChange={(e) => setDays(parseInt(e.target.value))}
                        className="px-2 py-1 bg-slate-800/50 border border-slate-700 rounded text-xs"
                    >
                        <option value={7}>7 Days</option>
                        <option value={14}>14 Days</option>
                        <option value={30}>30 Days</option>
                        <option value={60}>60 Days</option>
                    </select>
                    <button
                        onClick={fetchEarnings}
                        disabled={loading}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                    >
                        <RefreshCw className={clsx("w-4 h-4 text-muted", loading && "animate-spin")} />
                    </button>
                </div>
            </div>

            {/* Earnings List */}
            <div className="flex-1 overflow-auto">
                {loading ? (
                    <div className="flex items-center justify-center h-32">
                        <div className="animate-pulse text-muted">Loading earnings...</div>
                    </div>
                ) : earnings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-32 text-muted">
                        <Calendar className="w-8 h-8 mb-2 opacity-50" />
                        <p className="text-sm">No upcoming earnings</p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-700/30">
                        {earnings.map((event, index) => {
                            const epsChange = parseFloat(getEPSChange(event.estimatedEPS, event.previousEPS));
                            return (
                                <div
                                    key={`${event.symbol}-${index}`}
                                    className="p-3 hover:bg-slate-700/20 transition-colors"
                                >
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-bold">{event.symbol}</span>
                                                <span className="text-[10px] px-1.5 py-0.5 bg-slate-700/50 rounded">
                                                    {event.quarter}
                                                </span>
                                            </div>
                                            <div className="text-xs text-muted mt-0.5">{event.name}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="flex items-center gap-1 text-xs font-medium">
                                                <Clock className="w-3 h-3 text-muted" />
                                                {formatDate(event.date)}
                                            </div>
                                            <div className="text-[10px] text-muted mt-0.5">
                                                {new Date(event.date).toLocaleDateString('en-IN', {
                                                    weekday: 'short',
                                                    day: 'numeric',
                                                    month: 'short'
                                                })}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                                        <div className="bg-slate-800/30 rounded p-2">
                                            <div className="text-[10px] text-muted">Est. EPS</div>
                                            <div className="text-sm font-mono font-medium">
                                                ₹{event.estimatedEPS.toFixed(2)}
                                            </div>
                                        </div>
                                        <div className="bg-slate-800/30 rounded p-2">
                                            <div className="text-[10px] text-muted">Prev. EPS</div>
                                            <div className="text-sm font-mono">
                                                ₹{event.previousEPS.toFixed(2)}
                                            </div>
                                        </div>
                                        <div className="bg-slate-800/30 rounded p-2">
                                            <div className="text-[10px] text-muted">Expected</div>
                                            <div className={clsx(
                                                "text-sm font-mono font-medium flex items-center justify-center gap-0.5",
                                                epsChange >= 0 ? 'text-success' : 'text-danger'
                                            )}>
                                                {epsChange >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                                {epsChange}%
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="px-3 py-2 border-t border-slate-700/50 text-[10px] text-muted">
                {earnings.length} upcoming earnings in next {days} days
            </div>
        </div>
    );
}
