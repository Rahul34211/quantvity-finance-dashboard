import { useState } from 'react';
import {
    GitCompare, RefreshCw
} from 'lucide-react';
import { clsx } from 'clsx';

const ASSETS = ['NIFTY', 'BANK', 'IT', 'GOLD', 'OIL', 'USDINR', 'VIX'];

// Mock Correlation Matrix (1.0 diagonal, symmetric)
// Values: -1 to 1
const DATA_MATRIX = [
    [1.00, 0.82, 0.65, -0.12, 0.45, -0.35, -0.65], // NIFTY
    [0.82, 1.00, 0.45, -0.15, 0.38, -0.42, -0.58], // BANK
    [0.65, 0.45, 1.00, 0.05, 0.25, 0.15, -0.45],   // IT
    [-0.12, -0.15, 0.05, 1.00, 0.35, 0.45, 0.25],  // GOLD
    [0.45, 0.38, 0.25, 0.35, 1.00, -0.10, -0.15],  // OIL
    [-0.35, -0.42, 0.15, 0.45, -0.10, 1.00, 0.12], // USDINR
    [-0.65, -0.58, -0.45, 0.25, -0.15, 0.12, 1.00], // VIX
];

const getColor = (val: number) => {
    if (val === 1) return 'bg-primary text-white';
    if (val > 0.7) return 'bg-green-500 text-white';
    if (val > 0.4) return 'bg-green-500/60 text-white';
    if (val > 0) return 'bg-green-500/20 text-green-400';
    if (val === 0) return 'bg-slate-800 text-slate-500';
    if (val > -0.4) return 'bg-red-500/20 text-red-400';
    if (val > -0.7) return 'bg-red-500/60 text-white';
    return 'bg-red-500 text-white';
};

export default function CorrelationMatrix() {
    const [hoveredCell, setHoveredCell] = useState<{ r: number, c: number } | null>(null);

    return (
        <div className="h-full flex flex-col bg-[#0a0c14]">
            {/* Header */}
            <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-blue-500/20 rounded-lg">
                        <GitCompare className="w-4 h-4 text-blue-400" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-white">Cross-Asset Correlation</h3>
                        <p className="text-[10px] text-slate-500">30-Day Rolling Correlation</p>
                    </div>
                </div>
                <button className="p-1.5 hover:bg-slate-800 rounded transition-colors text-slate-500 hover:text-white">
                    <RefreshCw className="w-3.5 h-3.5" />
                </button>
            </div>

            {/* Matrix Grid */}
            <div className="flex-1 p-4 flex flex-col items-center justify-center">
                <div className="grid grid-cols-[auto_repeat(7,1fr)] gap-1">
                    {/* Header Row */}
                    <div className="h-8"></div>
                    {ASSETS.map((asset, i) => (
                        <div key={i} className="h-8 flex items-end justify-center pb-2">
                            <span className="text-[10px] font-bold text-slate-400 writing-mode-vertical rotate-180 transform origin-center">
                                {asset}
                            </span>
                        </div>
                    ))}

                    {/* Matrix Rows */}
                    {DATA_MATRIX.map((row, r) => (
                        <>
                            {/* Row Label */}
                            <div className="h-10 flex items-center justify-end pr-3">
                                <span className="text-[10px] font-bold text-slate-400">{ASSETS[r]}</span>
                            </div>

                            {/* Cells */}
                            {row.map((val, c) => (
                                <div
                                    key={`${r}-${c}`}
                                    onMouseEnter={() => setHoveredCell({ r, c })}
                                    onMouseLeave={() => setHoveredCell(null)}
                                    className={clsx(
                                        "h-10 w-10 min-w-[40px] rounded flex items-center justify-center text-[10px] font-mono cursor-pointer transition-all hover:scale-110 hover:shadow-lg hover:z-10 border border-transparent hover:border-white/20",
                                        getColor(val),
                                        hoveredCell?.r === r && hoveredCell?.c === c ? "ring-2 ring-white" : ""
                                    )}
                                    title={`${ASSETS[r]} vs ${ASSETS[c]}: ${val}`}
                                >
                                    {val.toFixed(2)}
                                </div>
                            ))}
                        </>
                    ))}
                </div>
            </div>

            {/* Footer */}
            <div className="p-2 border-t border-slate-800 bg-slate-900/30 text-center">
                <div className="flex items-center justify-center gap-4 text-[9px] text-slate-500">
                    <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded bg-green-500"></span> Positive
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded bg-slate-800 border border-slate-700"></span> Neutral
                    </div>
                    <div className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded bg-red-500"></span> Negative
                    </div>
                </div>
            </div>
        </div>
    );
}
