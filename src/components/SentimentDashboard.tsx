import { useState, useEffect } from 'react';
import { createChart, ColorType, LineSeries } from 'lightweight-charts';
import { clsx } from 'clsx';
import { Users, Activity, User } from 'lucide-react';
import { SectorRotationMap } from './SectorRotationMap';

// Types
interface InsiderTrade {
    date: string;
    company: string;
    insiderName: string;
    designation: string;
    transactionType: 'BUY' | 'SELL';
    shares: number;
    value: number;
    mode: string;
    simulated?: boolean;
}

interface AnalystRating {
    symbol: string;
    rating: string;
    targetPrice: number;
    analystCount: number;
    buyCount: number;
    holdCount: number;
    sellCount: number;
}

export default function SentimentDashboard() {
    const [loading, setLoading] = useState(true);
    const [timeline, setTimeline] = useState<any[]>([]);
    const [insiderTrades, setInsiderTrades] = useState<InsiderTrade[]>([]);
    const [analystRatings, setAnalystRatings] = useState<AnalystRating[]>([]);
    const [marketMood, setMarketMood] = useState('UNAVAILABLE');
    const [timelineStatus, setTimelineStatus] = useState('UNAVAILABLE');
    const [analystStatus, setAnalystStatus] = useState('UNAVAILABLE');

    useEffect(() => {
        async function fetchData() {
            setLoading(true);
            try {
                // Fetch in parallel
                const [timelineRes, insiderRes, ratingsRes] = await Promise.all([
                    fetch('/api/sentiment/timeline').then(r => r.json()),
                    fetch('/api/smart-money/insider-trades').then(r => r.json()),
                    fetch('/api/analyst-ratings').then(r => r.json())
                ]);

                setTimeline(timelineRes.timeline || []);
                setTimelineStatus(timelineRes.dataStatus || 'UNAVAILABLE');
                setInsiderTrades(Array.isArray(insiderRes) ? insiderRes : []);
                setAnalystRatings(Array.isArray(ratingsRes) ? ratingsRes : (ratingsRes.ratings || []));
                setAnalystStatus(ratingsRes.dataStatus || 'UNAVAILABLE');

                // Do not derive a market mood from a missing or generated timeline.
                if (timelineRes.dataStatus === 'UNAVAILABLE' || !timelineRes.timeline?.length) {
                    setMarketMood('UNAVAILABLE');
                } else {
                    const latest = timelineRes.timeline[timelineRes.timeline.length - 1].sentiment;
                    if (latest > 0.3) setMarketMood('EXTREME GREED');
                    else if (latest > 0.1) setMarketMood('GREED');
                    else if (latest < -0.3) setMarketMood('EXTREME FEAR');
                    else if (latest < -0.1) setMarketMood('FEAR');
                    else setMarketMood('NEUTRAL');
                }

            } catch (error) {
                console.error("Failed to load sentiment data", error);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, []);

    // Chart Effect
    useEffect(() => {
        if (!timeline.length) return;
        const chartContainer = document.getElementById('sentiment-chart');
        if (!chartContainer) return;
        chartContainer.innerHTML = ''; // Clear previous

        const chart = createChart(chartContainer, {
            layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#94a3b8' },
            grid: { vertLines: { color: '#33415530' }, horzLines: { color: '#33415530' } },
            width: chartContainer.clientWidth,
            height: 250,
            timeScale: { timeVisible: true, secondsVisible: false }
        });

        const updatedSeries = chart.addSeries(LineSeries, { color: '#fbbf24', lineWidth: 2 });

        updatedSeries.setData(timeline.map(t => ({
            time: Math.floor(new Date(t.time).getTime() / 1000) as any,
            value: t.sentiment
        })));

        // Normalize/Scale Nifty to fit? Or just dual axis? 
        // For simplicity, we just show sentiment line mainly.
        // Or we scale Nifty to be around 0 for visual correlation? No, keep it simple.

        chart.timeScale().fitContent();

        return () => chart.remove();
    }, [timeline]);

    if (loading) return <div className="p-10 text-center animate-pulse text-muted">Scanning Market Sentiment...</div>;

    return (
        <div className="h-full flex flex-col bg-[#0a0c14] text-white overflow-y-auto p-6 space-y-6">
            {(timelineStatus === 'UNAVAILABLE' || analystStatus === 'UNAVAILABLE' || insiderTrades.some(trade => trade.simulated)) && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-300">
                    Data availability warning: the sentiment timeline and broker consensus are not connected. Insider trades below are static example records, not verified recent filings. No market-mood or analyst-consensus conclusion is presented.
                </div>
            )}

            {/* Header / Mood Meter */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="col-span-1 bg-slate-900/50 border border-slate-800 rounded-xl p-6 flex flex-col items-center justify-center relative overflow-hidden group">
                    {/* Dynamic Background Glow */}
                    <div className={clsx(
                        "absolute inset-0 opacity-20 blur-xl transition-colors duration-1000",
                        marketMood.includes('GREED') ? "bg-emerald-500" : marketMood.includes('FEAR') ? "bg-red-500" : "bg-blue-500"
                    )} />

                    <h2 className="text-sm font-medium text-slate-400 relative z-10">Market Mood Index</h2>
                    <div className={clsx(
                        "text-4xl font-black mt-2 tracking-tighter relative z-10",
                        marketMood.includes('GREED') ? "text-emerald-400" : marketMood.includes('FEAR') ? "text-red-400" : "text-blue-400"
                    )}>
                        {marketMood}
                    </div>
                    <div className="mt-4 w-full h-2 bg-slate-800 rounded-full overflow-hidden relative z-10">
                        {/* Gauge Bar */}
                        <div className="h-full w-full bg-gradient-to-r from-red-600 via-yellow-400 to-emerald-600 relative">
                            {/* Marker */}
                            <div className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_10px_white] transition-all duration-1000"
                                style={{
                                    left: marketMood === 'UNAVAILABLE' ? '50%' :
                                    marketMood === 'EXTREME FEAR' ? '10%' :
                                        marketMood === 'FEAR' ? '30%' :
                                            marketMood === 'NEUTRAL' ? '50%' :
                                                marketMood === 'GREED' ? '70%' : '90%'
                                }}
                            />
                        </div>
                    </div>
                    <p className="text-xs text-slate-500 mt-2 relative z-10">Verified news-sentiment time series is not connected</p>
                </div>

                <div className="col-span-2 bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex flex-col">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-sm font-semibold flex items-center gap-2">
                            <Activity className="w-4 h-4 text-amber-400" />
                            24h Sentiment Trend
                        </h3>
                        <div className="flex gap-2">
                            <div className="flex items-center gap-1 text-[10px] text-amber-400"><div className="w-2 h-2 rounded-full bg-amber-400" /> News Sentiment</div>
                        </div>
                    </div>
                    <div id="sentiment-chart" className="flex-1 w-full min-h-[200px]" />
                </div>
            </div>

            {/* Sector Rotation Analysis */}
            <div>
                <SectorRotationMap />
            </div>

            {/* Smart Money & Analysts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* Insider Trades */}
                <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-slate-200">
                        <User className="w-4 h-4 text-purple-400" />
                        Insider Trades (Last 7 Days)
                    </h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b border-slate-800 text-slate-500">
                                    <th className="py-2 px-2">Company</th>
                                    <th className="py-2 px-2">Insider</th>
                                    <th className="py-2 px-2 text-right">Action</th>
                                    <th className="py-2 px-2 text-right">Value (Cr)</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/50">
                                {insiderTrades.map((trade, i) => (
                                    <tr key={i} className="hover:bg-white/5 transition-colors">
                                        <td className="py-3 px-2 font-medium text-slate-300">{trade.company}</td>
                                        <td className="py-3 px-2 text-slate-400">
                                            <div>{trade.insiderName}</div>
                                            <div className="text-[10px] text-slate-600">{trade.designation}{trade.simulated ? ' • DEMO' : ''}</div>
                                        </td>
                                        <td className="py-3 px-2 text-right">
                                            <span className={clsx(
                                                "px-1.5 py-0.5 rounded text-[10px] font-bold",
                                                trade.transactionType === 'BUY' ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
                                            )}>
                                                {trade.transactionType}
                                            </span>
                                        </td>
                                        <td className="py-3 px-2 text-right font-mono text-slate-300">
                                            ₹{(trade.value / 10000000).toFixed(1)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Analyst Consensus */}
                <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2 mb-4 text-slate-200">
                        <Users className="w-4 h-4 text-blue-400" />
                        Broker Analyst Consensus
                    </h3>
                    <div className="space-y-4">
                        {analystRatings.length === 0 ? (
                            <p className="text-xs text-slate-500">Unavailable: no verified broker-consensus provider is connected. Analyst counts, ratings and price targets are not displayed.</p>
                        ) : analystRatings.map((rating, i) => (
                            <div key={i} className="flex items-center gap-4 group">
                                <div className="w-16 font-bold text-sm text-slate-300">{rating.symbol}</div>
                                <div className="flex-1">
                                    <div className="flex justify-between text-[10px] mb-1 text-slate-500">
                                        <span>{rating.rating}</span>
                                        <span>Target: ₹{rating.targetPrice}</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden flex">
                                        <div style={{ width: `${(rating.buyCount / rating.analystCount) * 100}%` }} className="bg-emerald-500" />
                                        <div style={{ width: `${(rating.holdCount / rating.analystCount) * 100}%` }} className="bg-yellow-500" />
                                        <div style={{ width: `${(rating.sellCount / rating.analystCount) * 100}%` }} className="bg-red-500" />
                                    </div>
                                </div>
                                <div className={clsx(
                                    "text-xs font-bold w-20 text-right",
                                    rating.rating.includes('BUY') ? "text-emerald-400" : rating.rating.includes('SELL') ? "text-red-400" : "text-yellow-400"
                                )}>
                                    {rating.rating}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

            </div>
        </div>
    );
}
