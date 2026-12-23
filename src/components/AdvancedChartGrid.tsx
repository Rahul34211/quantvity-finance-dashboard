import { useState, useCallback, memo } from 'react';
import {
    LayoutGrid, Maximize2, Minimize2, X, Plus,
    Grid2X2, Grid3X3, Rows, Columns, RefreshCw,
    TrendingUp, Settings, ChevronDown
} from 'lucide-react';
import { clsx } from 'clsx';
import { MainChart } from './MainChartV2';

// Layout configurations
type LayoutType = '1x1' | '1x2' | '2x1' | '2x2' | '3x3' | '1x3' | '3x1';

interface ChartCell {
    id: string;
    symbol: string;
    name: string;
}

interface LayoutConfig {
    id: LayoutType;
    label: string;
    icon: any;
    rows: number;
    cols: number;
}

const LAYOUTS: LayoutConfig[] = [
    { id: '1x1', label: 'Single', icon: Maximize2, rows: 1, cols: 1 },
    { id: '1x2', label: '1×2 Horizontal', icon: Columns, rows: 1, cols: 2 },
    { id: '2x1', label: '2×1 Vertical', icon: Rows, rows: 2, cols: 1 },
    { id: '2x2', label: '2×2 Grid', icon: Grid2X2, rows: 2, cols: 2 },
    { id: '1x3', label: '1×3 Horizontal', icon: Columns, rows: 1, cols: 3 },
    { id: '3x1', label: '3×1 Vertical', icon: Rows, rows: 3, cols: 1 },
    { id: '3x3', label: '3×3 Grid', icon: Grid3X3, rows: 3, cols: 3 },
];

// Default stocks for multi-chart view
const DEFAULT_STOCKS = [
    { symbol: 'RELIANCE', name: 'Reliance Industries' },
    { symbol: 'TCS', name: 'Tata Consultancy' },
    { symbol: 'HDFCBANK', name: 'HDFC Bank' },
    { symbol: 'INFY', name: 'Infosys' },
    { symbol: 'ICICIBANK', name: 'ICICI Bank' },
    { symbol: 'ITC', name: 'ITC Limited' },
    { symbol: 'SBIN', name: 'State Bank of India' },
    { symbol: 'BHARTIARTL', name: 'Bharti Airtel' },
    { symbol: 'KOTAKBANK', name: 'Kotak Mahindra' },
];

// Stock selector dropdown
const StockSelector = memo(function StockSelector({
    currentSymbol,
    onSelect
}: {
    currentSymbol: string;
    onSelect: (symbol: string, name: string) => void;
}) {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-1 px-2 py-1 bg-slate-800/50 hover:bg-slate-700/50 rounded text-xs font-semibold text-white transition-colors"
            >
                <span>{currentSymbol}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {isOpen && (
                <>
                    <div
                        className="fixed inset-0 z-10"
                        onClick={() => setIsOpen(false)}
                    />
                    <div className="absolute top-full left-0 mt-1 w-48 bg-slate-900 border border-slate-700 rounded-lg shadow-xl z-20 overflow-hidden">
                        <div className="max-h-64 overflow-y-auto custom-scrollbar">
                            {DEFAULT_STOCKS.map((stock) => (
                                <button
                                    key={stock.symbol}
                                    onClick={() => {
                                        onSelect(stock.symbol, stock.name);
                                        setIsOpen(false);
                                    }}
                                    className={clsx(
                                        "w-full px-3 py-2 text-left text-xs hover:bg-slate-800 transition-colors flex items-center justify-between",
                                        currentSymbol === stock.symbol ? "bg-primary/20 text-primary" : "text-slate-300"
                                    )}
                                >
                                    <span className="font-semibold">{stock.symbol}</span>
                                    <span className="text-slate-500 text-[10px] truncate ml-2">{stock.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
});

// Individual chart cell
const ChartCell = memo(function ChartCell({
    cell,
    isFullscreen,
    onToggleFullscreen,
    onClose,
    onChangeSymbol,
    showControls = true
}: {
    cell: ChartCell;
    isFullscreen: boolean;
    onToggleFullscreen: () => void;
    onClose: () => void;
    onChangeSymbol: (symbol: string, name: string) => void;
    showControls?: boolean;
}) {
    return (
        <div className={clsx(
            "flex flex-col bg-slate-900/50 border border-slate-800 rounded-lg overflow-hidden",
            isFullscreen && "fixed inset-4 z-50"
        )}>
            {/* Cell Header */}
            {showControls && (
                <div className="h-8 px-2 flex items-center justify-between bg-slate-900/80 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                        <TrendingUp className="w-3 h-3 text-primary" />
                        <StockSelector
                            currentSymbol={cell.symbol}
                            onSelect={onChangeSymbol}
                        />
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={onToggleFullscreen}
                            className="p-1 text-slate-500 hover:text-white rounded transition-colors"
                            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
                        >
                            {isFullscreen ? (
                                <Minimize2 className="w-3 h-3" />
                            ) : (
                                <Maximize2 className="w-3 h-3" />
                            )}
                        </button>
                        <button
                            onClick={onClose}
                            className="p-1 text-slate-500 hover:text-red-400 rounded transition-colors"
                            title="Remove Chart"
                        >
                            <X className="w-3 h-3" />
                        </button>
                    </div>
                </div>
            )}

            {/* Chart Content */}
            <div className="flex-1 min-h-0">
                <MainChart symbol={cell.symbol} compact={true} />
            </div>
        </div>
    );
});

// Layout selector
const LayoutSelector = memo(function LayoutSelector({
    currentLayout,
    onSelect
}: {
    currentLayout: LayoutType;
    onSelect: (layout: LayoutType) => void;
}) {
    const [isOpen, setIsOpen] = useState(false);

    const current = LAYOUTS.find(l => l.id === currentLayout) || LAYOUTS[0];

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-xs font-medium text-white transition-colors"
            >
                <current.icon className="w-4 h-4 text-primary" />
                <span>{current.label}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {isOpen && (
                <>
                    <div
                        className="fixed inset-0 z-10"
                        onClick={() => setIsOpen(false)}
                    />
                    <div className="absolute top-full right-0 mt-1 w-48 bg-slate-900 border border-slate-700 rounded-lg shadow-xl z-20 overflow-hidden">
                        {LAYOUTS.map((layout) => (
                            <button
                                key={layout.id}
                                onClick={() => {
                                    onSelect(layout.id);
                                    setIsOpen(false);
                                }}
                                className={clsx(
                                    "w-full px-3 py-2 text-left text-xs hover:bg-slate-800 transition-colors flex items-center gap-3",
                                    currentLayout === layout.id ? "bg-primary/20 text-primary" : "text-slate-300"
                                )}
                            >
                                <layout.icon className="w-4 h-4" />
                                <span>{layout.label}</span>
                            </button>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
});

export function AdvancedChartGrid() {
    const [layout, setLayout] = useState<LayoutType>('2x2');
    const [cells, setCells] = useState<ChartCell[]>(() =>
        DEFAULT_STOCKS.slice(0, 4).map((stock, i) => ({
            id: `cell-${i}`,
            symbol: stock.symbol,
            name: stock.name
        }))
    );
    const [fullscreenId, setFullscreenId] = useState<string | null>(null);

    const currentLayout = LAYOUTS.find(l => l.id === layout) || LAYOUTS[3];
    const maxCells = currentLayout.rows * currentLayout.cols;

    // Ensure we have enough cells for the layout
    const handleLayoutChange = useCallback((newLayout: LayoutType) => {
        setLayout(newLayout);
        const newLayoutConfig = LAYOUTS.find(l => l.id === newLayout)!;
        const newMaxCells = newLayoutConfig.rows * newLayoutConfig.cols;

        setCells(prev => {
            if (prev.length >= newMaxCells) {
                return prev.slice(0, newMaxCells);
            }
            // Add more cells if needed
            const additionalCells: ChartCell[] = [];
            for (let i = prev.length; i < newMaxCells; i++) {
                const stockIndex = i % DEFAULT_STOCKS.length;
                additionalCells.push({
                    id: `cell-${Date.now()}-${i}`,
                    symbol: DEFAULT_STOCKS[stockIndex].symbol,
                    name: DEFAULT_STOCKS[stockIndex].name
                });
            }
            return [...prev, ...additionalCells];
        });
    }, []);

    const handleChangeSymbol = useCallback((cellId: string, symbol: string, name: string) => {
        setCells(prev => prev.map(cell =>
            cell.id === cellId ? { ...cell, symbol, name } : cell
        ));
    }, []);

    const handleRemoveCell = useCallback((cellId: string) => {
        setCells(prev => {
            if (prev.length <= 1) return prev;
            return prev.filter(cell => cell.id !== cellId);
        });
    }, []);

    const handleAddCell = useCallback(() => {
        if (cells.length >= maxCells) return;
        const stockIndex = cells.length % DEFAULT_STOCKS.length;
        setCells(prev => [...prev, {
            id: `cell-${Date.now()}`,
            symbol: DEFAULT_STOCKS[stockIndex].symbol,
            name: DEFAULT_STOCKS[stockIndex].name
        }]);
    }, [cells.length, maxCells]);

    const handleRefreshAll = useCallback(() => {
        // Force refresh by updating cell IDs
        setCells(prev => prev.map(cell => ({
            ...cell,
            id: `cell-${Date.now()}-${cell.symbol}`
        })));
    }, []);

    // Grid style based on layout
    const gridStyle = {
        display: 'grid',
        gridTemplateColumns: `repeat(${currentLayout.cols}, 1fr)`,
        gridTemplateRows: `repeat(${currentLayout.rows}, 1fr)`,
        gap: '8px',
    };

    return (
        <div className="h-full flex flex-col bg-[#0a0c14]">
            {/* Header */}
            <div className="h-12 px-4 flex items-center justify-between border-b border-slate-800 bg-slate-900/50">
                <div className="flex items-center gap-3">
                    <LayoutGrid className="w-5 h-5 text-primary" />
                    <h2 className="text-sm font-bold text-white">Multi-Chart Workspace</h2>
                    <span className="text-[10px] text-slate-500 px-2 py-0.5 bg-slate-800 rounded">
                        {cells.length} Charts
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={handleRefreshAll}
                        className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                        title="Refresh All Charts"
                    >
                        <RefreshCw className="w-4 h-4" />
                    </button>

                    {cells.length < maxCells && (
                        <button
                            onClick={handleAddCell}
                            className="flex items-center gap-1 px-3 py-1.5 bg-primary/20 hover:bg-primary/30 text-primary rounded-lg text-xs font-medium transition-colors"
                        >
                            <Plus className="w-3 h-3" />
                            Add Chart
                        </button>
                    )}

                    <LayoutSelector
                        currentLayout={layout}
                        onSelect={handleLayoutChange}
                    />
                </div>
            </div>

            {/* Chart Grid */}
            <div className="flex-1 p-2 overflow-hidden" style={gridStyle}>
                {cells.slice(0, maxCells).map((cell) => (
                    <ChartCell
                        key={cell.id}
                        cell={cell}
                        isFullscreen={fullscreenId === cell.id}
                        onToggleFullscreen={() => setFullscreenId(
                            fullscreenId === cell.id ? null : cell.id
                        )}
                        onClose={() => handleRemoveCell(cell.id)}
                        onChangeSymbol={(symbol, name) => handleChangeSymbol(cell.id, symbol, name)}
                        showControls={cells.length > 1 || layout !== '1x1'}
                    />
                ))}
            </div>

            {/* Fullscreen Overlay */}
            {fullscreenId && (
                <div
                    className="fixed inset-0 bg-black/80 z-40"
                    onClick={() => setFullscreenId(null)}
                />
            )}
        </div>
    );
}

export default AdvancedChartGrid;
