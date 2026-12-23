
import React from 'react';
import { MousePointer2, TrendingUp, Minus, Hash, Trash2 } from 'lucide-react';
import { clsx } from 'clsx';
import type { DrawingType } from '../types/chart';

interface ChartToolbarProps {
    activeTool: DrawingType | 'pointer';
    onToolSelect: (tool: DrawingType | 'pointer') => void;
    onClearAll: () => void;
}

export const ChartToolbar: React.FC<ChartToolbarProps> = ({ activeTool, onToolSelect, onClearAll }) => {
    const tools = [
        { id: 'pointer', icon: MousePointer2, label: 'Cursor' },
        { id: 'trendline', icon: TrendingUp, label: 'Trendline' },
        { id: 'horizontal_line', icon: Minus, label: 'Horizontal Line' },
        { id: 'fibonacci', icon: Hash, label: 'Fibonacci' },
    ];

    return (
        <div className="absolute left-2 top-1/2 -translate-y-1/2 flex flex-col gap-1 bg-slate-900/80 backdrop-blur-md border border-slate-700/50 p-1 rounded-lg z-20 shadow-2xl ring-1 ring-white/5">
            {tools.map((tool) => (
                <button
                    key={tool.id}
                    onClick={() => onToolSelect(tool.id as any)}
                    className={clsx(
                        'p-2 rounded-md transition-all duration-200 group relative',
                        activeTool === tool.id
                            ? 'bg-primary text-white shadow-lg shadow-primary/20'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    )}
                    title={tool.label}
                >
                    <tool.icon className="w-4 h-4" />
                    <span className="absolute left-full ml-2 px-2 py-1 bg-slate-950 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity font-bold uppercase tracking-widest z-50">
                        {tool.label}
                    </span>
                </button>
            ))}
            <div className="h-px bg-slate-800 my-1 mx-1" />
            <button
                onClick={onClearAll}
                className="p-2 text-slate-400 hover:text-danger hover:bg-danger/10 rounded-md transition-all group relative"
                title="Clear All"
            >
                <Trash2 className="w-4 h-4" />
                <span className="absolute left-full ml-2 px-2 py-1 bg-slate-950 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity font-bold uppercase tracking-widest z-50">
                    Clear All
                </span>
            </button>
        </div>
    );
};
