import { useState, useEffect } from 'react';
import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Cell, ReferenceLine } from 'recharts';
import { Layers, ArrowRight, TrendingUp } from 'lucide-react';
import { getSectorRotation } from '../services/apiService';

interface SectorPoint {
    sector: string;
    rsRatio: number;
    rsMomentum: number;
    quadrant: string;
    performance1m: string;
    topStocks: string[];
}

export function SectorRotationMap() {
    const [data, setData] = useState<SectorPoint[]>([]);
    const [loading, setLoading] = useState(true);
    const [warning, setWarning] = useState('Verified sector-index and benchmark history are not connected.');

    useEffect(() => {
        async function fetchData() {
            setLoading(true);
            try {
                const res: any = await getSectorRotation();
                const rows = Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []);
                setData(rows);
                if (!rows.length) setWarning(res?.warning || 'Verified relative-strength data is unavailable.');
            } catch (error) {
                console.error("Failed to fetch sector rotation", error);
                setData([]);
                setWarning('Sector rotation is unavailable because verified sector and benchmark history could not be loaded.');
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, []);

    if (loading) return <div className="h-96 flex items-center justify-center text-slate-500 animate-pulse text-xs">Mapping Sector Capital Flows...</div>;

    if (data.length === 0) {
        return (
            <div className="bg-slate-900/60 border border-amber-500/30 rounded-xl p-6">
                <h3 className="text-sm font-bold text-slate-200">Sector Rotation (RRG)</h3>
                <p className="mt-2 text-xs text-amber-300">{warning}</p>
                <p className="mt-1 text-[10px] text-slate-500">The previous sector positions were generated from a fixed seed, not market prices; they are no longer displayed.</p>
            </div>
        );
    }

    const renderCustomTooltip = ({ active, payload }: any) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            return (
                <div className="bg-slate-900 border border-slate-800 p-3 rounded-lg shadow-xl">
                    <p className="text-xs font-bold text-slate-200 mb-1">{data.sector}</p>
                    <div className="space-y-1">
                        <p className="text-[10px] text-slate-400">Quadrant: <span className="text-blue-400 font-bold">{data.quadrant}</span></p>
                        <p className="text-[10px] text-slate-400">1M Perf: <span className={data.performance1m.startsWith('-') ? 'text-rose-400' : 'text-emerald-400'}>{data.performance1m}</span></p>
                        <p className="text-[10px] text-slate-400">Top Stocks: {data.topStocks.join(', ')}</p>
                    </div>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-6 flex flex-col h-[500px]">
            <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-500/20 rounded-lg">
                        <Layers className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-slate-200">Sector Rotation (RRG)</h3>
                        <p className="text-xs text-slate-500 font-medium italic">Capital flow relative to NIFTY 50</p>
                    </div>
                </div>
                <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Leading</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Improving</span>
                    </div>
                </div>
            </div>

            <div className="flex-1 relative">
                {/* Quadrant Labels */}
                <div className="absolute top-4 right-4 text-[10px] font-black text-emerald-500/30 uppercase tracking-widest pointer-events-none">Leading</div>
                <div className="absolute top-4 left-4 text-[10px] font-black text-blue-500/30 uppercase tracking-widest pointer-events-none">Improving</div>
                <div className="absolute bottom-4 left-4 text-[10px] font-black text-rose-500/30 uppercase tracking-widest pointer-events-none">Lagging</div>
                <div className="absolute bottom-4 right-4 text-[10px] font-black text-amber-500/30 uppercase tracking-widest pointer-events-none">Weakening</div>

                <ResponsiveContainer width="100%" height="100%">
                    <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis
                            type="number"
                            dataKey="rsRatio"
                            name="RS Ratio"
                            domain={[95, 105]}
                            stroke="#475569"
                            fontSize={10}
                            label={{ value: 'Relative Strength (RS Ratio)', position: 'bottom', fill: '#64748b', fontSize: 10 }}
                        />
                        <YAxis
                            type="number"
                            dataKey="rsMomentum"
                            name="RS Momentum"
                            domain={[95, 105]}
                            stroke="#475569"
                            fontSize={10}
                            label={{ value: 'Momentum (RS Momentum)', angle: -90, position: 'left', fill: '#64748b', fontSize: 10 }}
                        />
                        <ZAxis type="number" range={[100, 100]} />
                        <Tooltip content={renderCustomTooltip} cursor={{ strokeDasharray: '3 3' }} />

                        <ReferenceLine x={100} stroke="#334155" strokeWidth={2} />
                        <ReferenceLine y={100} stroke="#334155" strokeWidth={2} />

                        <Scatter name="Sectors" data={data}>
                            {data.map((entry, index) => {
                                let color = '#94a3b8'; // Lagging
                                if (entry.quadrant === 'Leading') color = '#10b981';
                                else if (entry.quadrant === 'Improving') color = '#3b82f6';
                                else if (entry.quadrant === 'Weakening') color = '#f59e0b';
                                else color = '#f43f5e';

                                return (
                                    <Cell key={`cell-${index}`} fill={color} stroke={color} fillOpacity={0.6} />
                                );
                            })}
                            <LabelList dataKey="sector" position="top" style={{ fill: '#94a3b8', fontSize: '9px', fontWeight: 'bold' }} />
                        </Scatter>
                    </ScatterChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-6 pt-6 border-t border-slate-800 grid grid-cols-4 gap-4">
                {data.sort((a, b) => b.rsRatio - a.rsRatio).slice(0, 4).map((s, i) => (
                    <div key={i} className="bg-slate-950/50 p-3 rounded-lg border border-slate-800/50 flex flex-col gap-1">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] text-slate-500 font-bold uppercase truncate pr-2">{s.sector}</span>
                            <TrendingUp className="w-3 h-3 text-emerald-400" />
                        </div>
                        <div className="text-sm font-bold text-slate-200">
                            RS: {s.rsRatio}
                        </div>
                        <div className="flex items-center text-[9px] text-slate-400 gap-1">
                            <ArrowRight className="w-2 h-2" />
                            {s.topStocks.join(', ')}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
