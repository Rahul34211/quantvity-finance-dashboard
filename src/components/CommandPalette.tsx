import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
    Search, Command, TrendingUp,
    LayoutDashboard, LineChart, Briefcase, Filter, Wrench,
    Bitcoin, Lightbulb, Brain, Zap, Target, FileSpreadsheet,
    Clock, Star, Sparkles, ChevronRight, X, Hash, Trash2,
    BarChart3, Globe, Building2, Activity, Users, ShieldCheck, BookOpen, Binary, Eye
} from 'lucide-react';

import { clsx } from 'clsx';
import { NLPService } from '../services/nlpService';
import { useTheme, type ThemeId } from '../context/ThemeContext';
import { useMarketData } from '../context/MarketDataContext';

// Types
interface CommandItem {
    id: string;
    type: 'stock' | 'crypto' | 'commodity' | 'currency' | 'navigation' | 'action' | 'function';
    label: string;
    description?: string;
    icon?: any;
    shortcut?: string;
    category?: string;
    symbol?: string;
    price?: number;
    change?: number;
    action?: () => void;
}

interface CommandPaletteProps {
    isOpen: boolean;
    onClose: () => void;
    onNavigate: (tabId: string) => void;
    onSelectStock?: (symbol: string) => void;
}

// Navigation commands
const NAVIGATION_COMMANDS: CommandItem[] = [
    { id: 'nav-dashboard', type: 'navigation', label: 'Dashboard', description: 'Main overview', icon: LayoutDashboard, shortcut: '⌃1', category: 'Navigation' },
    { id: 'nav-intelligence', type: 'navigation', label: 'Intelligence Hub', description: 'AI insights & signals', icon: Zap, shortcut: '⌃2', category: 'Navigation' },
    { id: 'nav-sectors', type: 'navigation', label: 'Sector Analysis', description: 'Sector-wise stocks', icon: Target, shortcut: '⌃3', category: 'Navigation' },
    { id: 'nav-research', type: 'navigation', label: 'Deep Research', description: 'Fundamental analysis', icon: Search, shortcut: '⌃4', category: 'Navigation' },
    { id: 'nav-trading', type: 'navigation', label: 'Trading View', description: 'Charts & technicals', icon: LineChart, shortcut: '⌃5', category: 'Navigation' },
    { id: 'nav-portfolio', type: 'navigation', label: 'Portfolio', description: 'Track holdings', icon: Briefcase, shortcut: '⌃6', category: 'Navigation' },
    { id: 'nav-screener', type: 'navigation', label: 'Stock Screener', description: 'Filter stocks', icon: Filter, shortcut: '⌃7', category: 'Navigation' },
    { id: 'nav-advisory', type: 'navigation', label: 'Investment Advisor', description: 'AI recommendations', icon: Lightbulb, shortcut: '⌃8', category: 'Navigation' },
    { id: 'nav-crypto', type: 'navigation', label: 'Crypto Analysis', description: 'Bitcoin & Altcoins', icon: Bitcoin, shortcut: '⌃9', category: 'Navigation' },
    { id: 'nav-tools', type: 'navigation', label: 'Tools', description: 'Alerts & exports', icon: Wrench, category: 'Navigation' },
    { id: 'nav-master', type: 'navigation', label: 'Master AI', description: '5-strategy analysis', icon: Brain, category: 'Navigation' },
    { id: 'nav-import', type: 'navigation', label: 'Portfolio Import', description: 'Upload Excel', icon: FileSpreadsheet, category: 'Navigation' },
    { id: 'nav-charts', type: 'navigation', label: 'Multi-Chart Grid', description: 'Advanced charting workspace', icon: BarChart3, category: 'Navigation' },
    { id: 'nav-options', type: 'navigation', label: 'Options Chain', description: 'F&O analytics & Greeks', icon: Activity, category: 'Navigation' },
    { id: 'nav-calendar', type: 'navigation', label: 'Economic Calendar', description: 'Global macro events', icon: Globe, category: 'Navigation' },
    { id: 'nav-optimizer', type: 'navigation', label: 'Portfolio Optimizer', description: 'Mean-variance optimization', icon: Sparkles, category: 'Navigation' },
    { id: 'nav-zen', type: 'navigation', label: 'Zen Mode', description: 'Jobs-inspired minimalism', icon: Sparkles, category: 'Navigation' },
    { id: 'nav-allocator', type: 'navigation', label: 'Capital Allocator', description: 'Buffett-grade fundamentals', icon: ShieldCheck, category: 'Navigation' },
    { id: 'nav-lynch', type: 'navigation', label: 'Magellan Desk', description: 'Lynch-grade growth stories', icon: BookOpen, category: 'Navigation' },
    { id: 'nav-bull', type: 'navigation', label: 'Big Bull Mode', description: 'Aggressive growth trajectory', icon: TrendingUp, category: 'Navigation' },
    { id: 'nav-quant', type: 'navigation', label: 'Quant Mode', description: 'Simons-inspired terminal', icon: Binary, category: 'Navigation' },
    { id: 'nav-soros', type: 'navigation', label: 'Soros Mode', description: 'Alchemy of finance reflexivity', icon: Eye, category: 'Navigation' },
];


// Quick actions
const ACTION_COMMANDS: CommandItem[] = [
    { id: 'action-refresh', type: 'action', label: 'Refresh All Data', description: 'Reload market data', icon: Activity, shortcut: '⌃R', category: 'Actions' },
    { id: 'action-export', type: 'action', label: 'Export Portfolio', description: 'Download as CSV', icon: FileSpreadsheet, category: 'Actions' },
    { id: 'action-alerts', type: 'action', label: 'Manage Alerts', description: 'Price notifications', icon: Lightbulb, category: 'Actions' },
    { id: 'theme-classic', type: 'action', label: 'Set Theme: Classic Dark', description: 'Default high-fidelity dark', icon: Sparkles, category: 'Themes' },
    { id: 'theme-bloomberg', type: 'action', label: 'Set Theme: Bloomberg', description: 'Deep black & amber', icon: Sparkles, category: 'Themes' },
    { id: 'theme-cyberpunk', type: 'action', label: 'Set Theme: Cyberpunk', description: 'Neon & high-density', icon: Sparkles, category: 'Themes' },
    { id: 'theme-forest', type: 'action', label: 'Set Theme: Forest Trader', description: 'Emerald & moss', icon: Sparkles, category: 'Themes' },
];

// Bloomberg-style functions
const FUNCTION_COMMANDS: CommandItem[] = [
    { id: 'func-fa', type: 'function', label: 'FA - Fundamentals', description: 'Financial statements & ratios', icon: BarChart3, category: 'Functions' },
    { id: 'func-gp', type: 'function', label: 'GP - Price Chart', description: 'Interactive charts', icon: LineChart, category: 'Functions' },
    { id: 'func-des', type: 'function', label: 'DES - Description', description: 'Company profile', icon: Building2, category: 'Functions' },
    { id: 'func-news', type: 'function', label: 'N - News', description: 'Latest headlines', icon: Globe, category: 'Functions' },
    { id: 'func-comp', type: 'function', label: 'COMP - Comparison', description: 'Compare securities', icon: Activity, category: 'Functions' },
    { id: 'func-ov', type: 'function', label: 'OV - Option Valuation', description: 'Options analytics', icon: Activity, category: 'Functions' },
    { id: 'func-risk', type: 'function', label: 'RISK', description: 'Monte Carlo Simulation', icon: Activity, category: 'Functions' },
    { id: 'func-pred', type: 'function', label: 'PRED', description: 'Master Predictions', icon: Brain, category: 'Functions' },
    { id: 'func-sent', type: 'function', label: 'SENT', description: 'Sentiment & Insider', icon: Users, category: 'Functions' },
    { id: 'func-eco', type: 'function', label: 'ECO', description: 'Economic Calendar', icon: Globe, category: 'Functions' },
    { id: 'func-port', type: 'function', label: 'PORT - Portfolio', description: 'Portfolio analysis', icon: Briefcase, category: 'Functions' },
];

// Popular stocks for quick access
const POPULAR_STOCKS = [
    { symbol: 'RELIANCE', name: 'Reliance Industries' },
    { symbol: 'TCS', name: 'Tata Consultancy' },
    { symbol: 'HDFCBANK', name: 'HDFC Bank' },
    { symbol: 'INFY', name: 'Infosys' },
    { symbol: 'ICICIBANK', name: 'ICICI Bank' },
    { symbol: 'HINDUNILVR', name: 'Hindustan Unilever' },
    { symbol: 'ITC', name: 'ITC Limited' },
    { symbol: 'SBIN', name: 'State Bank of India' },
    { symbol: 'BHARTIARTL', name: 'Bharti Airtel' },
    { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank' },
    { symbol: 'LT', name: 'Larsen & Toubro' },
    { symbol: 'AXISBANK', name: 'Axis Bank' },
    { symbol: 'ASIANPAINT', name: 'Asian Paints' },
    { symbol: 'MARUTI', name: 'Maruti Suzuki' },
    { symbol: 'TITAN', name: 'Titan Company' },
    { symbol: 'BAJFINANCE', name: 'Bajaj Finance' },
    { symbol: 'WIPRO', name: 'Wipro' },
    { symbol: 'ULTRACEMCO', name: 'UltraTech Cement' },
    { symbol: 'NESTLEIND', name: 'Nestle India' },
    { symbol: 'SUNPHARMA', name: 'Sun Pharma' },
];

const CRYPTO_ASSETS = [
    { symbol: 'BTC', name: 'Bitcoin' },
    { symbol: 'ETH', name: 'Ethereum' },
    { symbol: 'SOL', name: 'Solana' },
    { symbol: 'BNB', name: 'Binance Coin' },
    { symbol: 'XRP', name: 'Ripple' },
    { symbol: 'ADA', name: 'Cardano' },
    { symbol: 'DOGE', name: 'Dogecoin' },
    { symbol: 'MATIC', name: 'Polygon' },
];

export function CommandPalette({ isOpen, onClose, onNavigate, onSelectStock }: CommandPaletteProps) {
    const { setThemeId } = useTheme();
    const { selectedSymbol } = useMarketData();
    const [query, setQuery] = useState('');
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [recentSearches, setRecentSearches] = useState<string[]>([]);
    const [commandHistory, setCommandHistory] = useState<CommandItem[]>([]);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    // const { watchlist } = useMarketData();

    // Load recent searches from localStorage
    useEffect(() => {
        const savedRecent = localStorage.getItem('commandPalette_recent');
        if (savedRecent) {
            setRecentSearches(JSON.parse(savedRecent).slice(0, 5));
        }

        const savedHistory = localStorage.getItem('quantvity_command_history');
        if (savedHistory) {
            setCommandHistory(JSON.parse(savedHistory));
        }
    }, []);

    // Focus input when opened
    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setSelectedIndex(0);
            setTimeout(() => inputRef.current?.focus(), 50);
        }
    }, [isOpen]);

    // Build search results
    const results = useMemo(() => {
        const items: CommandItem[] = [];
        const q = query.toLowerCase().trim();

        if (q === '') {
            // Priority 1: Command History
            if (commandHistory.length > 0) {
                items.push(...commandHistory.map(cmd => ({
                    ...cmd,
                    category: 'Recents',
                    icon: Clock
                })));
            }

            // Priority 2: Recent Stock Searches
            if (recentSearches.length > 0) {
                recentSearches.forEach((symbol, i) => {
                    const stock = POPULAR_STOCKS.find(s => s.symbol === symbol);
                    if (stock && !commandHistory.some(c => c.symbol === symbol)) {
                        items.push({
                            id: `recent-${i}`,
                            type: 'stock',
                            label: stock.symbol,
                            description: stock.name,
                            icon: Star,
                            symbol: stock.symbol,
                            category: 'Recent Stocks'
                        });
                    }
                });
            }

            // Add default quick navigation if history is small
            if (items.length < 5) {
                items.push(...NAVIGATION_COMMANDS.slice(0, 4));
            }

            return items;
        }

        // --- NLP INTEGRATION ---
        const nlpResult = NLPService.parse(q, POPULAR_STOCKS);
        if (nlpResult.type !== 'UNKNOWN' && nlpResult.type !== 'NAVIGATE') {
            const { type, entities } = nlpResult;
            let label = '';
            let icon = Sparkles;
            let action: () => void = () => { };

            if (type === 'SHOW_RISK' && entities.symbol) {
                label = `Analyze Risk for ${entities.symbol}`;
                icon = Zap;
                action = () => { onSelectStock?.(entities.symbol!); onNavigate('risk'); };
            } else if (type === 'PREDICTION' && entities.symbol) {
                label = `Forecast for ${entities.symbol}`;
                icon = Brain;
                action = () => { onSelectStock?.(entities.symbol!); onNavigate('predictions'); };
            } else if (type === 'ANALYZE_STOCK' && entities.symbol) {
                label = `Deep Analysis: ${entities.symbol}`;
                icon = Search;
                action = () => { onSelectStock?.(entities.symbol!); onNavigate('research'); };
            } else if (type === 'COMPARE') {
                const s1 = selectedSymbol;
                const s2 = entities.symbol;
                if (s1 && s2) {
                    label = `Compare ${s1} vs ${s2}`;
                    icon = Activity;
                    action = () => {
                        onSelectStock?.(s1);
                        onNavigate('trading');
                        // Use a short delay to allow context to update
                        setTimeout(() => (window as any).addComparison?.(s2), 200);
                    };
                }
            }

            if (label) {
                items.push({
                    id: `ai-action-${Date.now()}`,
                    type: 'action',
                    label: label,
                    description: '✨ AI Action',
                    icon: icon,
                    category: 'AI Command',
                    action: action
                });
            }
        }
        // -----------------------

        // Search stocks
        const matchingStocks = POPULAR_STOCKS.filter(stock =>
            stock.symbol.toLowerCase().includes(q) ||
            stock.name.toLowerCase().includes(q)
        );

        matchingStocks.forEach(stock => {
            items.push({
                id: `stock-${stock.symbol}`,
                type: 'stock',
                label: stock.symbol,
                description: stock.name,
                icon: TrendingUp,
                symbol: stock.symbol,
                category: 'Stocks'
            });
        });

        // Search crypto
        const matchingCrypto = CRYPTO_ASSETS.filter(crypto =>
            crypto.symbol.toLowerCase().includes(q) ||
            crypto.name.toLowerCase().includes(q)
        );

        matchingCrypto.forEach(crypto => {
            items.push({
                id: `crypto-${crypto.symbol}`,
                type: 'crypto',
                label: crypto.symbol,
                description: crypto.name,
                icon: Bitcoin,
                symbol: crypto.symbol,
                category: 'Crypto'
            });
        });

        // Search navigation
        const matchingNav = NAVIGATION_COMMANDS.filter(cmd =>
            cmd.label.toLowerCase().includes(q) ||
            cmd.description?.toLowerCase().includes(q)
        );
        items.push(...matchingNav);

        // Search functions
        const matchingFunc = FUNCTION_COMMANDS.filter(cmd =>
            cmd.label.toLowerCase().includes(q) ||
            cmd.description?.toLowerCase().includes(q)
        );
        items.push(...matchingFunc);

        // Search actions
        const matchingActions = ACTION_COMMANDS.filter(cmd =>
            cmd.label.toLowerCase().includes(q) ||
            cmd.description?.toLowerCase().includes(q)
        );
        items.push(...matchingActions);

        return items;
    }, [query, recentSearches]);

    // Handle keyboard navigation
    const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                setSelectedIndex(prev => Math.min(prev + 1, results.length - 1));
                break;
            case 'ArrowUp':
                e.preventDefault();
                setSelectedIndex(prev => Math.max(prev - 1, 0));
                break;
            case 'Enter':
                e.preventDefault();
                if (results[selectedIndex]) {
                    handleSelect(results[selectedIndex]);
                }
                break;
            case 'Escape':
                onClose();
                break;
        }
    }, [results, selectedIndex, onClose]);

    // Handle item selection
    const handleSelect = useCallback((item: CommandItem) => {
        // Add to history (except for temporary items)
        if (!item.id.includes('recent-') && !item.id.includes('ai-action-')) {
            const historyItem = { ...item, category: 'Recents' };
            const updatedHistory = [
                historyItem,
                ...commandHistory.filter(h => h.id !== item.id)
            ].slice(0, 10);

            setCommandHistory(updatedHistory);
            localStorage.setItem('quantvity_command_history', JSON.stringify(updatedHistory));
        }

        if (item.type === 'stock' && item.symbol) {
            // Save to recent searches
            const updated = [item.symbol, ...recentSearches.filter(s => s !== item.symbol)].slice(0, 5);
            setRecentSearches(updated);
            localStorage.setItem('commandPalette_recent', JSON.stringify(updated));

            onSelectStock?.(item.symbol);
            onNavigate('research'); // Navigate to research view
        } else if (item.type === 'crypto' && item.symbol) {
            onNavigate('crypto');
        } else if (item.type === 'navigation') {
            const tabId = item.id.replace('nav-', '');
            onNavigate(tabId);
        } else if (item.type === 'function') {
            // ... (rest of the switch remains the same)
            const funcId = item.id.replace('func-', '');
            switch (funcId) {
                case 'fa': onNavigate('research'); break;
                case 'gp': onNavigate('trading'); break;
                case 'news': onNavigate('intelligence'); break;
                case 'ov': onNavigate('options'); break;
                case 'eco': onNavigate('calendar'); break;
                case 'port': onNavigate('portfolio'); break;
                case 'risk': onNavigate('risk'); break;
                case 'pred': onNavigate('predictions'); break;
                case 'sent': onNavigate('sentiment'); break;
                default: onNavigate('dashboard');
            }
        } else if (item.id.startsWith('theme-')) {
            const tId = item.id.replace('theme-', '');
            setThemeId((tId === 'classic' ? 'classic-dark' : tId) as ThemeId);
        } else if (item.action) {
            item.action();
        }

        onClose();
    }, [onClose, onNavigate, onSelectStock, recentSearches, commandHistory, setThemeId]);

    // Scroll selected item into view
    useEffect(() => {
        const selectedEl = listRef.current?.querySelector(`[data-index="${selectedIndex}"]`);
        selectedEl?.scrollIntoView({ block: 'nearest' });
    }, [selectedIndex]);

    if (!isOpen) return null;

    // Group results by category
    const groupedResults = results.reduce((acc, item) => {
        const cat = item.category || 'Results';
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push(item);
        return acc;
    }, {} as Record<string, CommandItem[]>);

    let globalIndex = 0;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex items-start justify-center pt-[15vh]">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/70 backdrop-blur-sm"
                onClick={onClose}
            />

            {/* Palette */}
            <div className="relative w-full max-w-2xl bg-[#0d1117] border border-slate-700 rounded-xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                {/* Header */}
                <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800">
                    <Command className="w-5 h-5 text-primary" />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setSelectedIndex(0);
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder="Search stocks, navigate, or type a command..."
                        className="flex-1 bg-transparent text-white text-sm placeholder:text-slate-500 outline-none"
                    />
                    <div className="flex items-center gap-2">
                        <kbd className="px-2 py-0.5 text-[10px] font-mono bg-slate-800 text-slate-400 rounded border border-slate-700">ESC</kbd>
                        <button
                            onClick={onClose}
                            className="p-1 text-slate-500 hover:text-white transition-colors"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Results */}
                <div ref={listRef} className="max-h-[50vh] overflow-y-auto custom-scrollbar">
                    {Object.entries(groupedResults).map(([category, items]) => (
                        <div key={category}>
                            <div className="px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 bg-slate-900/50 sticky top-0">
                                {category}
                            </div>
                            {items.map((item) => {
                                const index = globalIndex++;
                                const isSelected = index === selectedIndex;
                                const Icon = item.icon || Hash;

                                return (
                                    <button
                                        key={item.id}
                                        data-index={index}
                                        onClick={() => handleSelect(item)}
                                        onMouseEnter={() => setSelectedIndex(index)}
                                        className={clsx(
                                            "w-full flex items-center gap-3 px-4 py-2.5 transition-colors text-left",
                                            isSelected
                                                ? "bg-primary/20 text-white"
                                                : "text-slate-300 hover:bg-slate-800/50"
                                        )}
                                    >
                                        <div className={clsx(
                                            "w-8 h-8 rounded-lg flex items-center justify-center",
                                            item.type === 'stock' ? "bg-emerald-500/20 text-emerald-400" :
                                                item.type === 'crypto' ? "bg-orange-500/20 text-orange-400" :
                                                    item.type === 'navigation' ? "bg-blue-500/20 text-blue-400" :
                                                        item.type === 'function' ? "bg-purple-500/20 text-purple-400" :
                                                            "bg-slate-700/50 text-slate-400"
                                        )}>
                                            <Icon className="w-4 h-4" />
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="font-semibold text-sm">{item.label}</span>
                                                {item.symbol && (
                                                    <span className="text-[10px] px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded font-mono">
                                                        {item.symbol}
                                                    </span>
                                                )}
                                            </div>
                                            {item.description && (
                                                <p className="text-xs text-slate-500 truncate">{item.description}</p>
                                            )}
                                        </div>

                                        {item.shortcut && (
                                            <kbd className="px-2 py-0.5 text-[10px] font-mono bg-slate-800 text-slate-500 rounded border border-slate-700">
                                                {item.shortcut}
                                            </kbd>
                                        )}

                                        <ChevronRight className={clsx(
                                            "w-4 h-4 transition-opacity",
                                            isSelected ? "opacity-100 text-primary" : "opacity-0"
                                        )} />
                                    </button>
                                );
                            })}
                        </div>
                    ))}

                    {results.length === 0 && (
                        <div className="py-12 text-center">
                            <Sparkles className="w-8 h-8 text-slate-600 mx-auto mb-3" />
                            <p className="text-sm text-slate-500">No results found for "{query}"</p>
                            <p className="text-xs text-slate-600 mt-1">Try searching for a stock symbol or command</p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-4 py-2 border-t border-slate-800 bg-slate-900/50 flex items-center justify-between text-[10px] text-slate-500">
                    <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-slate-800 rounded border border-slate-700">↑↓</kbd>
                            Navigate
                        </span>
                        <span className="flex items-center gap-1">
                            <kbd className="px-1.5 py-0.5 bg-slate-800 rounded border border-slate-700">↵</kbd>
                            Select
                        </span>
                        {(commandHistory.length > 0 || recentSearches.length > 0) && (
                            <button
                                onClick={() => {
                                    setCommandHistory([]);
                                    setRecentSearches([]);
                                    localStorage.removeItem('quantvity_command_history');
                                    localStorage.removeItem('commandPalette_recent');
                                }}
                                className="flex items-center gap-1 hover:text-danger hover:bg-danger/10 px-1.5 py-0.5 rounded transition-colors"
                            >
                                <Trash2 className="w-3 h-3" />
                                Clear History
                            </button>
                        )}
                    </div>
                    <span className="text-slate-600">
                        Bloomberg-Style Command Palette
                    </span>
                </div>
            </div>
        </div>,
        document.body
    );
}

// Hook to use command palette globally
export function useCommandPalette() {
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Ctrl+K or Cmd+K to open
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                setIsOpen(prev => !prev);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    return {
        isOpen,
        open: () => setIsOpen(true),
        close: () => setIsOpen(false),
        toggle: () => setIsOpen(prev => !prev)
    };
}
