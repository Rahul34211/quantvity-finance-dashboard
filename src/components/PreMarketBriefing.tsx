import { useEffect, useState } from 'react';
import { Sunrise, RefreshCw, AlertTriangle, ExternalLink } from 'lucide-react';
import { getPreMarketBriefing } from '../services/apiService';

interface MarketSnapshot {
    symbol: string;
    name: string;
    price: number;
    change: number | null;
    changePercent: number | null;
    currency?: string | null;
    timestamp?: string | null;
}
interface Briefing {
    timestamp: string;
    dataStatus: string;
    globalMarkets: MarketSnapshot[];
    topMovers: Array<{ symbol: string; shortName?: string; regularMarketPrice?: number; regularMarketChangePercent?: number }>;
    topNews: Array<{ title: string; source?: string; publishedAt?: string; url?: string; simulated?: boolean }>;
    outlook: 'UNAVAILABLE';
    recommendation: string;
    warning?: string;
}

export function PreMarketBriefing() {
    const [data, setData] = useState<Briefing | null>(null);
    const [loading, setLoading] = useState(true);
    const [expanded, setExpanded] = useState(true);

    const fetchData = async () => {
        setLoading(true);
        try {
            const result = await getPreMarketBriefing() as Briefing;
            setData(result);
        } catch (error) {
            console.error('Error fetching market snapshot:', error);
            setData({
                timestamp: new Date().toISOString(),
                dataStatus: 'UNAVAILABLE',
                globalMarkets: [],
                topMovers: [],
                topNews: [],
                outlook: 'UNAVAILABLE',
                recommendation: 'Market snapshot unavailable. No market-wide trade signal is issued.',
                warning: 'Market data provider could not be reached.'
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    return (
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-lg border border-slate-700/50 overflow-hidden">
            <div
                className="p-3 flex items-center justify-between cursor-pointer hover:bg-slate-700/20 transition-colors"
                onClick={() => setExpanded(value => !value)}
            >
                <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-slate-700/50">
                        <Sunrise className="w-4 h-4 text-slate-300" />
                    </div>
                    <div>
                        <h2 className="text-sm font-bold">Market Snapshot</h2>
                        <p className="text-[10px] text-muted">
                            {data ? new Date(data.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Loading provider quotes'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <span className="px-2 py-1 rounded text-[10px] font-bold bg-amber-500/10 text-amber-300">
                        OUTLOOK UNAVAILABLE
                    </span>
                    <button
                        onClick={event => { event.stopPropagation(); fetchData(); }}
                        className="p-1.5 hover:bg-slate-700/50 rounded transition-colors"
                        aria-label="Refresh market snapshot"
                    >
                        <RefreshCw className={`w-4 h-4 text-muted ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>
            {expanded && (
                <div className="p-3 pt-0 space-y-3">
                    <div className="p-3 bg-amber-500/10 rounded border border-amber-500/30 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-300 mt-0.5 shrink-0" />
                        <p className="text-xs text-amber-200">
                            {data?.recommendation || 'Loading verified quote snapshots. No market-wide BUY/SELL signal is issued.'}
                        </p>
                    </div>
                    {data?.warning && <p className="text-[10px] text-slate-500">{data.warning}</p>}

                    <div>
                        <div className="text-[10px] text-muted font-medium uppercase tracking-wider mb-2">Provider quote snapshot</div>
                        {data?.globalMarkets?.length ? (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                                {data.globalMarkets.map(market => (
                                    <div key={market.symbol} className="p-2 bg-slate-800/50 rounded">
                                        <div className="text-[10px] text-muted truncate">{market.name}</div>
                                        <div className="text-sm font-mono text-white mt-1">
                                            {market.price.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                        </div>
                                        <div className={`text-[10px] mt-1 ${market.changePercent === null ? 'text-slate-500' : market.changePercent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                            {market.changePercent === null ? 'Change N/A' : `${market.changePercent > 0 ? '+' : ''}${market.changePercent.toFixed(2)}%`}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-slate-500">No verified provider quotes are currently available.</p>
                        )}
                    </div>

                    {data?.topNews?.length ? (
                        <div className="space-y-2">
                            <div className="text-[10px] text-muted font-medium uppercase tracking-wider">Verified RSS headlines</div>
                            {data.topNews.map((item, index) => (
                                <div key={index} className="flex items-start justify-between gap-3 p-2 bg-slate-800/30 rounded">
                                    <div className="min-w-0">
                                        <div className="text-xs text-slate-200">{item.title}</div>
                                        <div className="text-[10px] text-slate-500 mt-1">{item.source || 'RSS feed'} {item.publishedAt ? `• ${item.publishedAt}` : ''}</div>
                                    </div>
                                    {item.url && <a href={item.url} target="_blank" rel="noreferrer" className="text-slate-500 hover:text-white" aria-label="Open news source"><ExternalLink className="w-3 h-3" /></a>}
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-[10px] text-slate-500">No verified RSS headlines were returned. Static fallback headlines are excluded.</p>
                    )}
                </div>
            )}
        </div>
    );
}
