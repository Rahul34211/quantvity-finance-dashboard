import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { TrendingUp, TrendingDown, DollarSign } from 'lucide-react';
import { getEarningsData } from '../services/apiService';

interface EarningsPoint {
    quarter: string;
    estimate: number;
    actual: number;
    surprise: number;
}

export function EarningsSurpriseChart({ symbol }: { symbol: string }) {
    const [data, setData] = useState<EarningsPoint[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchEarnings() {
            setLoading(true);
            try {
                const res = await getEarningsData(symbol);
                setData(res.history);
            } catch (error) {
                console.error("Failed to fetch earnings", error);
            } finally {
                setLoading(false);
            }
        }
        fetchEarnings();
    }, [symbol]);

    if (loading) return <div className="h-64 flex items-center justify-center text-slate-500 animate-pulse text-xs">Crunching Earnings History...</div>;
    if (!data.length) return null;

    const avgSurprise = data.reduce((acc, curr) => acc + curr.surprise, 0) / data.length;

    return (
        <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 flex flex-col h-full">
            <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-blue-500/20 rounded-lg">
                        <DollarSign className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-slate-200">Earnings Surprise</h3>
                        <p className="text-[10px] text-slate-500 uppercase font-semibold">Actual vs Analysts Estimate</p>
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-[10px] text-slate-500 uppercase font-bold">Avg. Surprise</div>
                    <div className={`text-sm font-bold flex items-center gap-1 justify-end ${avgSurprise >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {avgSurprise >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {avgSurprise.toFixed(1)}%
                    </div>
                </div>
            </div>

            <div className="flex-1 min-h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 20, right: 30, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                        <XAxis
                            dataKey="quarter"
                            stroke="#64748b"
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                        />
                        <YAxis
                            stroke="#64748b"
                            fontSize={10}
                            tickLine={false}
                            axisLine={false}
                        />
                        <Tooltip
                            contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '8px' }}
                            itemStyle={{ fontSize: '10px' }}
                            labelStyle={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '4px' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                        <Bar
                            name="Estimate"
                            dataKey="estimate"
                            fill="#334155"
                            radius={[4, 4, 0, 0]}
                            barSize={15}
                        />
                        <Bar
                            name="Actual"
                            dataKey="actual"
                            radius={[4, 4, 0, 0]}
                            barSize={15}
                        >
                            {data.map((entry, index) => (
                                <Cell
                                    key={`cell-${index}`}
                                    fill={entry.surprise >= 0 ? '#10b981' : '#f43f5e'}
                                />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="bg-slate-950/50 p-2 rounded-lg border border-slate-800/50">
                    <div className="text-[9px] text-slate-500 uppercase font-bold">Latest Surprise</div>
                    <div className={`text-xs font-bold ${data[0].surprise >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {data[0].surprise > 0 ? '+' : ''}{data[0].surprise}%
                    </div>
                </div>
                <div className="bg-slate-950/50 p-2 rounded-lg border border-slate-800/50">
                    <div className="text-[9px] text-slate-500 uppercase font-bold">Trend</div>
                    <div className="text-xs font-bold text-blue-400">
                        {data[0].actual > data[1].actual ? 'Improving' : 'Declining'}
                    </div>
                </div>
            </div>
        </div>
    );
}
