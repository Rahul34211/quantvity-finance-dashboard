import { LayoutGrid, Search, BarChart3, Settings, Moon, Sun, Zap, Wifi, WifiOff, Sparkles, ShieldCheck, BookOpen, TrendingUp, Binary, Eye } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useMarketData } from '../context/MarketDataContext';
import clsx from 'clsx';

export function Sidebar() {
    const { themeId, setThemeId } = useTheme();

    const { isLiveMode, setLiveMode, connectionStatus } = useMarketData();

    return (
        <div className="w-16 h-full bg-surface bg-slate-900 border-r border-slate-700 flex flex-col items-center py-4 gap-4 z-50 flex-shrink-0">
            <div className="p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 cursor-pointer transition-colors" title="Dashboard">
                <LayoutGrid size={24} />
            </div>
            <div className="p-2 rounded-lg text-muted hover:text-text hover:bg-slate-700 cursor-pointer transition-colors" title="Search">
                <Search size={24} />
            </div>
            <div className="p-2 rounded-lg text-muted hover:text-text hover:bg-slate-700 cursor-pointer transition-colors" title="Analysis">
                <BarChart3 size={24} />
            </div>

            <div className="w-8 h-[1px] bg-slate-700/50 my-2" />

            <div
                className="p-2 rounded-lg text-indigo-400 hover:text-white hover:bg-indigo-500/20 cursor-pointer transition-all duration-300"
                title="Zen Mode (Jobs)"
                onClick={() => window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'zen' }))}
            >
                <Sparkles size={24} />
            </div>

            <div
                className="p-2 rounded-lg text-amber-500 hover:text-white hover:bg-amber-500/20 cursor-pointer transition-all duration-300"
                title="Capital Allocator (Buffett)"
                onClick={() => window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'allocator' }))}
            >
                <ShieldCheck size={24} />
            </div>

            <div
                className="p-2 rounded-lg text-emerald-400 hover:text-white hover:bg-emerald-500/20 cursor-pointer transition-all duration-300"
                title="Magellan Desk (Lynch)"
                onClick={() => window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'lynch' }))}
            >
                <BookOpen size={24} />
            </div>

            <div
                className="p-2 rounded-lg text-green-500 hover:text-white hover:bg-green-500/20 cursor-pointer transition-all duration-300"
                title="Big Bull Mode (Jhunjhunwala)"
                onClick={() => window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'bull' }))}
            >
                <TrendingUp size={24} />
            </div>

            <div
                className="p-2 rounded-lg text-blue-400 hover:text-white hover:bg-blue-500/20 cursor-pointer transition-all duration-300"
                title="The Medallion Desk (Simons)"
                onClick={() => window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'quant' }))}
            >
                <Binary size={24} />
            </div>

            <div
                className="p-2 rounded-lg text-indigo-400 hover:text-white hover:bg-indigo-500/20 cursor-pointer transition-all duration-300"
                title="The Alchemy Desk (Soros)"
                onClick={() => window.dispatchEvent(new CustomEvent('navigate-tab', { detail: 'soros' }))}
            >
                <Eye size={24} />
            </div>



            <div className="mt-auto flex flex-col gap-4 items-center">
                {/* Live Mode Toggle */}
                <button
                    onClick={() => setLiveMode(!isLiveMode)}
                    className={clsx(
                        "p-2 rounded-lg transition-all duration-300 relative group",
                        isLiveMode ? "text-yellow-400 bg-yellow-400/10" : "text-muted hover:text-text hover:bg-slate-700"
                    )}
                    title={isLiveMode ? "Live Mode ON (5s updates)" : "Live Mode OFF (60s updates)"}
                >
                    <Zap size={24} className={clsx(isLiveMode && "fill-current animate-pulse")} />
                    <span className="absolute right-full mr-2 bg-slate-800 px-2 py-1 rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none border border-slate-700">
                        {isLiveMode ? "Live Mode: ON" : "Live Mode: OFF"}
                    </span>
                </button>

                {/* Connection Status */}
                <div className="flex flex-col items-center gap-1 group relative">
                    {connectionStatus === 'CONNECTED' ? (
                        <Wifi size={20} className="text-emerald-500" />
                    ) : (
                        <WifiOff size={20} className="text-rose-500" />
                    )}
                    <span className="absolute right-full mr-2 bg-slate-800 px-2 py-1 rounded text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none border border-slate-700">
                        Status: {connectionStatus}
                    </span>
                </div>

                <div className="w-8 h-[1px] bg-slate-700 my-1" />

                <button
                    onClick={() => setThemeId(themeId === 'classic-dark' ? 'bloomberg' : 'classic-dark')}
                    className="p-2 rounded-lg text-muted hover:text-text hover:bg-slate-700 cursor-pointer transition-colors"
                    title={`Toggle Theme`}
                >
                    {themeId === 'classic-dark' ? <Sun size={24} /> : <Moon size={24} />}
                </button>

                <div className="p-2 rounded-lg text-muted hover:text-text hover:bg-slate-700 cursor-pointer transition-colors">
                    <Settings size={24} />
                </div>
            </div>
        </div>
    );
}
