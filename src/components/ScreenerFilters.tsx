import React, { useState } from 'react';
import { Search, ChevronDown, ChevronUp, X, Filter, RotateCcw } from 'lucide-react';
import { clsx } from 'clsx';

export interface ScreenerFiltersState {
    sector: string;
    minPe: string;
    maxPe: string;
    minRoe: string;
    maxRoe: string;
    minMarketCap: string;
    maxMarketCap: string;
    minPrice: string;
    maxPrice: string;
    sentiment?: string; // 'all', 'bullish', 'bearish'
    rating?: string; // comma separated 'BUY', 'SELL', 'HOLD'
}

interface Props {
    filters: ScreenerFiltersState;
    onChange: (filters: ScreenerFiltersState) => void;
    sectors: string[];
    onClose: () => void;
}

const FilterSection = ({
    title,
    isOpen,
    onToggle,
    children,
    activeCount = 0
}: {
    title: string;
    isOpen: boolean;
    onToggle: () => void;
    children: React.ReactNode;
    activeCount?: number;
}) => (
    <div className="border-b border-slate-700/50">
        <button
            onClick={onToggle}
            className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-800/30 transition-colors"
        >
            <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-300">{title}</span>
                {activeCount > 0 && (
                    <span className="text-[10px] bg-primary/20 text-primary px-1.5 rounded-full font-bold">
                        {activeCount}
                    </span>
                )}
            </div>
            {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </button>
        {isOpen && (
            <div className="px-4 pb-4">
                {children}
            </div>
        )}
    </div>
);

const RangeInput = ({
    label,
    min,
    max,
    onMinChange,
    onMaxChange,
    unit = ''
}: {
    label?: string;
    min: string;
    max: string;
    onMinChange: (val: string) => void;
    onMaxChange: (val: string) => void;
    unit?: string;
}) => (
    <div className="space-y-2">
        {label && <div className="text-xs text-slate-400">{label}</div>}
        <div className="flex items-center gap-2">
            <div className="relative flex-1">
                <input
                    type="number"
                    value={min}
                    onChange={(e) => onMinChange(e.target.value)}
                    placeholder="Min"
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-primary placeholder:text-slate-600"
                />
                {unit && <span className="absolute right-2 top-1.5 text-xs text-slate-500 pointer-events-none">{unit}</span>}
            </div>
            <span className="text-slate-500">-</span>
            <div className="relative flex-1">
                <input
                    type="number"
                    value={max}
                    onChange={(e) => onMaxChange(e.target.value)}
                    placeholder="Max"
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-xs text-white focus:outline-none focus:border-primary placeholder:text-slate-600"
                />
                {unit && <span className="absolute right-2 top-1.5 text-xs text-slate-500 pointer-events-none">{unit}</span>}
            </div>
        </div>
    </div>
);

export const ScreenerFilters = ({ filters, onChange, sectors, onClose }: Props) => {
    const [openSections, setOpenSections] = useState<Record<string, boolean>>({
        price: true,
        ratios: true,
        sectors: true,
        ratings: true,
        sentiment: true
    });
    const [sectorSearch, setSectorSearch] = useState('');

    const toggleSection = (id: string) => {
        setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));
    };

    const updateFilter = (key: keyof ScreenerFiltersState, value: string) => {
        onChange({ ...filters, [key]: value });
    };

    const toggleSector = (sector: string) => {
        let current = filters.sector === 'all' ? [] : filters.sector.split(',');
        if (filters.sector === 'all') current = []; // Clear 'all' if selecting specific

        if (current.includes(sector.toLowerCase())) {
            current = current.filter(s => s !== sector.toLowerCase());
        } else {
            current.push(sector.toLowerCase());
        }

        updateFilter('sector', current.length > 0 ? current.join(',') : 'all');
    };

    const filteredSectors = sectors.filter(s =>
        s.toLowerCase().includes(sectorSearch.toLowerCase())
    );

    const activeSectorCount = filters.sector === 'all' ? 0 : filters.sector.split(',').length;
    const activePriceCount = filters.minPrice || filters.maxPrice || filters.minMarketCap || filters.maxMarketCap ? 1 : 0;
    const activeRatioCount = filters.minPe || filters.maxPe || filters.minRoe || filters.maxRoe ? 1 : 0;
    const activeRatingCount = (filters.rating && filters.rating !== 'all') ? filters.rating.split(',').length : 0;
    const activeSentimentCount = filters.sentiment && filters.sentiment !== 'all' ? 1 : 0;

    return (
        <div className="h-full flex flex-col bg-slate-800/90 border-l border-slate-700/50 backdrop-blur-sm w-80">
            {/* Header */}
            <div className="p-4 border-b border-slate-700/50 flex items-center justify-between bg-slate-800">
                <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-primary" />
                    <h3 className="text-sm font-bold text-slate-200">Filters</h3>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => {
                            onChange({
                                sector: 'all',
                                minPe: '', maxPe: '',
                                minRoe: '', maxRoe: '',
                                minMarketCap: '', maxMarketCap: '',
                                minPrice: '', maxPrice: '',
                                sentiment: 'all', rating: 'all'
                            });
                        }}
                        className="p-1.5 hover:bg-slate-700/50 text-slate-400 hover:text-white rounded transition-colors"
                        title="Reset All"
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <button
                        onClick={onClose}
                        className="p-1.5 hover:bg-slate-700/50 text-slate-400 hover:text-white rounded transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {/* Price & Market Cap */}
                <FilterSection
                    title="Price & Valuation"
                    isOpen={openSections.price}
                    onToggle={() => toggleSection('price')}
                    activeCount={activePriceCount + activeRatioCount}
                >
                    <div className="space-y-4">
                        <RangeInput
                            label="Price Range"
                            min={filters.minPrice}
                            max={filters.maxPrice}
                            onMinChange={v => updateFilter('minPrice', v)}
                            onMaxChange={v => updateFilter('maxPrice', v)}
                            unit="₹"
                        />
                        <RangeInput
                            label="Market Cap (Cr)"
                            min={filters.minMarketCap}
                            max={filters.maxMarketCap}
                            onMinChange={v => updateFilter('minMarketCap', v)}
                            onMaxChange={v => updateFilter('maxMarketCap', v)}
                            unit="Cr"
                        />
                        <RangeInput
                            label="P/E Ratio"
                            min={filters.minPe}
                            max={filters.maxPe}
                            onMinChange={v => updateFilter('minPe', v)}
                            onMaxChange={v => updateFilter('maxPe', v)}
                        />
                        <RangeInput
                            label="ROE %"
                            min={filters.minRoe}
                            max={filters.maxRoe}
                            onMinChange={v => updateFilter('minRoe', v)}
                            onMaxChange={v => updateFilter('maxRoe', v)}
                            unit="%"
                        />
                    </div>
                </FilterSection>

                {/* Analyst Ratings */}
                <FilterSection
                    title="Analyst Ratings"
                    isOpen={openSections.ratings}
                    onToggle={() => toggleSection('ratings')}
                    activeCount={activeRatingCount}
                >
                    <div className="space-y-2">
                        {['STRONG BUY', 'BUY', 'HOLD', 'SELL', 'STRONG SELL'].map(r => {
                            const current = filters.rating ? filters.rating.split(',') : [];
                            const isSelected = current.includes(r);
                            return (
                                <label key={r} className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-700/30 rounded cursor-pointer group">
                                    <div className={clsx(
                                        "w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors",
                                        isSelected ? "bg-primary border-primary" : "border-slate-600 group-hover:border-slate-500"
                                    )}>
                                        {isSelected && <div className="w-2 h-2 text-white"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></div>}
                                    </div>
                                    <input
                                        type="checkbox"
                                        className="hidden"
                                        checked={isSelected}
                                        onChange={() => {
                                            let newRatings = [...current];
                                            if (isSelected) {
                                                newRatings = newRatings.filter(x => x !== r);
                                            } else {
                                                if (newRatings.includes('all')) newRatings = [];
                                                newRatings.push(r);
                                            }
                                            updateFilter('rating', newRatings.length > 0 ? newRatings.join(',') : 'all');
                                        }}
                                    />
                                    <span className={clsx(
                                        "text-xs font-bold transition-colors",
                                        r.includes('BUY') ? "text-emerald-400" : r.includes('SELL') ? "text-rose-400" : "text-amber-400"
                                    )}>
                                        {r}
                                    </span>
                                </label>
                            );
                        })}
                    </div>
                </FilterSection>

                {/* Sentiment */}
                <FilterSection
                    title="Market Sentiment"
                    isOpen={openSections.sentiment}
                    onToggle={() => toggleSection('sentiment')}
                    activeCount={activeSentimentCount}
                >
                    <div className="flex gap-2">
                        <button
                            onClick={() => updateFilter('sentiment', filters.sentiment === 'bullish' ? 'all' : 'bullish')}
                            className={clsx(
                                "flex-1 py-1.5 px-2 rounded text-xs font-bold border transition-colors",
                                filters.sentiment === 'bullish'
                                    ? "bg-emerald-950/50 border-emerald-500 text-emerald-400"
                                    : "bg-slate-900 border-slate-700 text-slate-400 hover:border-emerald-500/50 hover:text-emerald-400/80"
                            )}
                        >
                            Bullish
                        </button>
                        <button
                            onClick={() => updateFilter('sentiment', filters.sentiment === 'bearish' ? 'all' : 'bearish')}
                            className={clsx(
                                "flex-1 py-1.5 px-2 rounded text-xs font-bold border transition-colors",
                                filters.sentiment === 'bearish'
                                    ? "bg-rose-950/50 border-rose-500 text-rose-400"
                                    : "bg-slate-900 border-slate-700 text-slate-400 hover:border-rose-500/50 hover:text-rose-400/80"
                            )}
                        >
                            Bearish
                        </button>
                    </div>
                </FilterSection>

                {/* Sectors */}
                <FilterSection
                    title="Sectors"
                    isOpen={openSections.sectors}
                    onToggle={() => toggleSection('sectors')}
                    activeCount={activeSectorCount}
                >
                    <div className="space-y-3">
                        <div className="relative">
                            <input
                                type="text"
                                placeholder="Search sectors..."
                                value={sectorSearch}
                                onChange={(e) => setSectorSearch(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded px-2 pl-8 py-1.5 text-xs text-white focus:outline-none focus:border-primary placeholder:text-slate-600"
                            />
                            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                        </div>

                        <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-1">
                            <label className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-700/30 rounded cursor-pointer group">
                                <div className={clsx(
                                    "w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors",
                                    filters.sector === 'all' ? "bg-primary border-primary" : "border-slate-600 group-hover:border-slate-500"
                                )}>
                                    {filters.sector === 'all' && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                                </div>
                                <input
                                    type="checkbox"
                                    className="hidden"
                                    checked={filters.sector === 'all'}
                                    onChange={() => updateFilter('sector', 'all')}
                                />
                                <span className={clsx("text-xs transition-colors", filters.sector === 'all' ? "text-white font-medium" : "text-slate-400 group-hover:text-slate-300")}>
                                    All Sectors
                                </span>
                            </label>

                            {filteredSectors.map(sector => {
                                const isSelected = filters.sector.split(',').includes(sector.toLowerCase());
                                return (
                                    <label key={sector} className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-700/30 rounded cursor-pointer group">
                                        <div className={clsx(
                                            "w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors",
                                            isSelected ? "bg-primary border-primary" : "border-slate-600 group-hover:border-slate-500"
                                        )}>
                                            {isSelected && <div className="w-2 h-2 text-white"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg></div>}
                                        </div>
                                        <input
                                            type="checkbox"
                                            className="hidden"
                                            checked={isSelected}
                                            onChange={() => toggleSector(sector)}
                                        />
                                        <span className={clsx("text-xs transition-colors", isSelected ? "text-white font-medium" : "text-slate-400 group-hover:text-slate-300")}>
                                            {sector}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                </FilterSection>
            </div>
        </div>
    );
};
