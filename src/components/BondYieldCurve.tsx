import { useState, memo } from 'react';
import {
    Activity, Info, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import { clsx } from 'clsx';

// Types
interface YieldData {
    maturity: string;
    years: number;
    us: number;
    in: number;
}

// Mock Data
const YIELD_DATA: YieldData[] = [
    { maturity: '3M', years: 0.25, us: 5.45, in: 6.90 },
    { maturity: '6M', years: 0.5, us: 5.30, in: 7.05 },
    { maturity: '1Y', years: 1, us: 4.90, in: 7.10 },
    { maturity: '2Y', years: 2, us: 4.45, in: 7.15 },
    { maturity: '5Y', years: 5, us: 4.05, in: 7.25 },
    { maturity: '10Y', years: 10, us: 4.10, in: 7.35 },
    { maturity: '30Y', years: 30, us: 4.35, in: 7.45 },
];

// Helper to calculate spreads
const calculateSpread = (data: YieldData[], m1: string, m2: string, country: 'us' | 'in') => {
    const y1 = data.find(d => d.maturity === m1)?.[country] || 0;
    const y2 = data.find(d => d.maturity === m2)?.[country] || 0;
    return (y2 - y1).toFixed(2);
};

// Chart Component (SVG)
const YieldChart = memo(function YieldChart({
    data,
    width,
    height,
    hoveredIndex,
    setHoveredIndex
}: {
    data: YieldData[],
    width: number,
    height: number,
    hoveredIndex: number | null,
    setHoveredIndex: (i: number | null) => void
}) {
    const padding = { top: 20, right: 30, bottom: 30, left: 40 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Scales
    const maxYield = Math.max(...data.map(d => Math.max(d.us, d.in))) * 1.05;
    const minYield = Math.min(...data.map(d => Math.min(d.us, d.in))) * 0.95;

    const xScale = (index: number) => padding.left + (index / (data.length - 1)) * chartWidth;
    const yScale = (y: number) => padding.top + chartHeight - ((y - minYield) / (maxYield - minYield)) * chartHeight;

    // Generate Paths
    const createPath = (key: 'us' | 'in') => {
        return data.map((d, i) =>
            `${i === 0 ? 'M' : 'L'} ${xScale(i)},${yScale(d[key])}`
        ).join(' ');
    };

    return (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
            {/* Grid */}
            {[minYield, (minYield + maxYield) / 2, maxYield].map((y, i) => (
                <g key={i}>
                    <line
                        x1={padding.left}
                        y1={yScale(y)}
                        x2={padding.left + chartWidth}
                        y2={yScale(y)}
                        className="stroke-slate-800"
                        strokeDasharray="4,4"
                        strokeWidth="1"
                    />
                    <text
                        x={padding.left - 10}
                        y={yScale(y)}
                        dominantBaseline="middle"
                        textAnchor="end"
                        className="fill-slate-500 text-[10px]"
                    >
                        {y.toFixed(2)}%
                    </text>
                </g>
            ))}

            {/* X Axis */}
            {data.map((d, i) => (
                <text
                    key={d.maturity}
                    x={xScale(i)}
                    y={height - 10}
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px]"
                >
                    {d.maturity}
                </text>
            ))}

            {/* Lines */}
            <path
                d={createPath('in')}
                fill="none"
                stroke="#f97316" // Orange for India
                strokeWidth="2"
                className="drop-shadow-lg"
            />
            <path
                d={createPath('us')}
                fill="none"
                stroke="#3b82f6" // Blue for US
                strokeWidth="2"
                className="drop-shadow-lg"
            />

            {/* Hover Points */}
            {data.map((d, i) => (
                <g
                    key={i}
                    onMouseEnter={() => setHoveredIndex(i)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className="cursor-crosshair"
                >
                    <rect
                        x={xScale(i) - 10}
                        y={padding.top}
                        width={20}
                        height={chartHeight}
                        fill="transparent"
                    />
                    {(hoveredIndex === i) && (
                        <>
                            <line
                                x1={xScale(i)}
                                y1={padding.top}
                                x2={xScale(i)}
                                y2={height - padding.bottom}
                                className="stroke-slate-600"
                                strokeDasharray="2,2"
                            />
                            {/* India Point */}
                            <circle
                                cx={xScale(i)}
                                cy={yScale(d.in)}
                                r={4}
                                className="fill-orange-500 stroke-white stroke-2"
                            />
                            {/* US Point */}
                            <circle
                                cx={xScale(i)}
                                cy={yScale(d.us)}
                                r={4}
                                className="fill-blue-500 stroke-white stroke-2"
                            />
                        </>
                    )}
                </g>
            ))}

            {/* Tooltip Overlay */}
            {hoveredIndex !== null && (
                <foreignObject
                    x={xScale(hoveredIndex) < width / 2 ? xScale(hoveredIndex) + 10 : xScale(hoveredIndex) - 130}
                    y={padding.top}
                    width={120}
                    height={100}
                >
                    <div className="bg-slate-900/90 backdrop-blur border border-slate-700 p-2 rounded-lg shadow-xl text-xs">
                        <div className="font-bold text-slate-300 mb-1">{data[hoveredIndex].maturity} Yield</div>
                        <div className="flex justify-between items-center mb-1">
                            <span className="text-orange-400">India</span>
                            <span className="font-mono">{data[hoveredIndex].in.toFixed(2)}%</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-blue-400">US</span>
                            <span className="font-mono">{data[hoveredIndex].us.toFixed(2)}%</span>
                        </div>
                        <div className="mt-1 pt-1 border-t border-slate-700 flex justify-between text-[10px] text-slate-500">
                            <span>Spread</span>
                            <span>{Math.abs(data[hoveredIndex].in - data[hoveredIndex].us).toFixed(2)}%</span>
                        </div>
                    </div>
                </foreignObject>
            )}
        </svg>
    );
});

export default function BondYieldCurve() {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    const usInversion = Number(calculateSpread(YIELD_DATA, '2Y', '10Y', 'us'));
    const inSpread = Number(calculateSpread(YIELD_DATA, '2Y', '10Y', 'in'));
    const usInverted = usInversion < 0;

    return (
        <div className="h-full flex flex-col bg-[#0a0c14] border-r border-slate-800">
            {/* Header */}
            <div className="p-4 border-b border-slate-800 bg-slate-900/50">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-indigo-500/20 rounded-lg">
                            <Activity className="w-4 h-4 text-indigo-400" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-white">Govt Bond Yields</h3>
                            <p className="text-[10px] text-slate-500">US Treasuries vs India G-Sec</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                        <div className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                            <span className="text-slate-400">India</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                            <span className="text-slate-400">US</span>
                        </div>
                    </div>
                </div>

                {/* Key Metrics */}
                <div className="grid grid-cols-2 gap-3">
                    <div className={clsx(
                        "p-2 rounded border",
                        usInverted ? "bg-red-500/10 border-red-500/30" : "bg-slate-800/50 border-slate-700"
                    )}>
                        <div className="text-[10px] text-slate-500">US 10Y-2Y Spread</div>
                        <div className={clsx("text-lg font-bold font-mono flex items-center gap-1", usInverted ? "text-red-400" : "text-slate-200")}>
                            {usInversion.toFixed(2)} bps
                            {usInverted ? <ArrowDownRight className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                        </div>
                        <div className="text-[10px] text-slate-500">
                            {usInverted ? "Inverted (Recession Signal)" : "Normal Curve"}
                        </div>
                    </div>

                    <div className="p-2 rounded bg-slate-800/50 border border-slate-700">
                        <div className="text-[10px] text-slate-500">India 10Y-2Y Spread</div>
                        <div className="text-lg font-bold font-mono text-green-400 flex items-center gap-1">
                            +{inSpread.toFixed(2)} bps
                            <ArrowUpRight className="w-4 h-4" />
                        </div>
                        <div className="text-[10px] text-slate-500">Normal Curve</div>
                    </div>
                </div>
            </div>

            {/* Chart */}
            <div className="flex-1 p-4">
                <YieldChart
                    data={YIELD_DATA}
                    width={400}
                    height={200}
                    hoveredIndex={hoveredIndex}
                    setHoveredIndex={setHoveredIndex}
                />
            </div>

            {/* Footer */}
            <div className="p-2 border-t border-slate-800 text-center bg-slate-900/30">
                <span className="text-[9px] text-slate-600 flex items-center justify-center gap-1">
                    <Info className="w-3 h-3" />
                    US Curve is inverted, signalling potential economic slowdown
                </span>
            </div>
        </div>
    );
}
