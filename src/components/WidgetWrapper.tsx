import React from 'react';
import { GripVertical, X, Maximize2 } from 'lucide-react';

interface WidgetWrapperProps {
    id: string;
    title: string;
    children: React.ReactNode;
    onRemove?: (id: string) => void;
    // Props passed from react-grid-layout
    style?: React.CSSProperties;
    className?: string;
    onMouseDown?: React.MouseEventHandler;
    onMouseUp?: React.MouseEventHandler;
    onTouchEnd?: React.TouchEventHandler;
}

export const WidgetWrapper = React.forwardRef<HTMLDivElement, WidgetWrapperProps>(({
    id,
    title,
    children,
    onRemove,
    style,
    className,
    onMouseDown,
    onMouseUp,
    onTouchEnd
}, ref) => {
    return (
        <div
            ref={ref}
            style={style}
            className={`${className} bg-[#161a29]/60 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col group backdrop-blur-md`}
            onMouseDown={onMouseDown}
            onMouseUp={onMouseUp}
            onTouchEnd={onTouchEnd}
        >
            {/* Widget Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-[#161a29]/80 cursor-default">
                <div className="flex items-center gap-2">
                    <div className="cursor-grab active:cursor-grabbing text-slate-500 hover:text-slate-300 transition-colors">
                        <GripVertical className="w-4 h-4" />
                    </div>
                    <h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-widest">{title}</h3>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button className="p-1 hover:bg-slate-700/50 rounded text-slate-500 transition-colors">
                        <Maximize2 className="w-3 h-3" />
                    </button>
                    {onRemove && (
                        <button
                            onClick={() => onRemove(id)}
                            className="p-1 hover:bg-rose-500/20 rounded text-slate-500 hover:text-rose-400 transition-colors"
                        >
                            <X className="w-3 h-3" />
                        </button>
                    )}
                </div>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden relative">
                {children}
            </div>
        </div>
    );
});

WidgetWrapper.displayName = 'WidgetWrapper';
