import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { clsx } from 'clsx';

interface InfoTooltipProps {
    content: string;
    position?: 'top' | 'bottom' | 'left' | 'right';
    className?: string;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
    content,
    position = 'bottom',
    className
}) => {
    const [isVisible, setIsVisible] = useState(false);

    const positionClasses = {
        top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
        bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
        left: 'right-full top-1/2 -translate-y-1/2 mr-2',
        right: 'left-full top-1/2 -translate-y-1/2 ml-2'
    };

    const arrowClasses = {
        top: 'bottom-[-4px] left-1/2 -translate-x-1/2 border-t-slate-800 border-l-transparent border-r-transparent border-b-transparent',
        bottom: 'top-[-4px] left-1/2 -translate-x-1/2 border-b-slate-800 border-l-transparent border-r-transparent border-t-transparent',
        left: 'right-[-4px] top-1/2 -translate-y-1/2 border-l-slate-800 border-t-transparent border-b-transparent border-r-transparent',
        right: 'left-[-4px] top-1/2 -translate-y-1/2 border-r-slate-800 border-t-transparent border-b-transparent border-l-transparent'
    };

    return (
        <div
            className={clsx("relative inline-block", className)}
            onMouseEnter={() => setIsVisible(true)}
            onMouseLeave={() => setIsVisible(false)}
        >
            <Info className="w-3.5 h-3.5 text-muted hover:text-primary transition-colors cursor-help" />

            {isVisible && (
                <div className={clsx(
                    "absolute z-50 w-48 p-2 bg-slate-800 border border-slate-700 rounded shadow-xl text-[10px] text-slate-200 leading-relaxed pointer-events-none animate-in fade-in zoom-in-95 duration-200",
                    positionClasses[position]
                )}>
                    {content}
                    <div className={clsx(
                        "absolute w-0 h-0 border-4",
                        arrowClasses[position]
                    )} />
                </div>
            )}
        </div>
    );
};
