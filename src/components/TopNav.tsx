import { memo, useState, useEffect } from 'react';
import {
    LayoutDashboard, Search, LineChart, Briefcase,
    Filter, Wrench, Bitcoin, Lightbulb, Brain,
    ChevronDown, User, Bell, Rocket, Zap, Target, FileSpreadsheet,
    Plus, HardDrive, Trash2, Sparkles, ShieldCheck, BookOpen, TrendingUp, Binary, Eye, Database
} from 'lucide-react';

import { clsx } from 'clsx';
import { WorkspaceService, type Workspace } from '../services/workspaceService';
import { useTheme, type ThemeId } from '../context/ThemeContext';

const THEMES: { id: ThemeId; label: string; color: string }[] = [
    { id: 'classic-dark', label: 'Classic Dark', color: '#818cf8' },
    { id: 'bloomberg', label: 'Bloomberg', color: '#f59e0b' },
    { id: 'cyberpunk', label: 'Cyberpunk', color: '#22d3ee' },
    { id: 'forest', label: 'Forest Trader', color: '#34d399' },
];

const NAV_GROUPS = [
    {
        label: 'Markets',
        items: [
            { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
            { id: 'screener', label: 'Screener', icon: Filter },
            { id: 'sectors', label: 'Sectors', icon: Target },
            { id: 'crypto', label: 'Crypto', icon: Bitcoin },
            { id: 'ipo', label: 'IPO', icon: Rocket },
            { id: 'trading', label: 'Trading', icon: LineChart },
        ]
    },
    {
        label: 'Intelligence',
        items: [
            { id: 'research', label: 'Analysis', icon: Search },
            { id: 'advisory', label: 'Advisory', icon: Lightbulb },
            { id: 'master', label: 'Master AI', icon: Brain },
            { id: 'intelligence', label: 'News', icon: Zap },
            { id: 'deals', label: 'Deals', icon: HardDrive },
            { id: 'fund-manager', label: 'Funds', icon: Briefcase },
            { id: 'zen', label: 'Zen Mode', icon: Sparkles },
            { id: 'allocator', label: 'Allocator', icon: ShieldCheck },
            { id: 'lynch', label: 'Magellan', icon: BookOpen },
            { id: 'bull', label: 'Big Bull', icon: TrendingUp },
            { id: 'quant', label: 'Medallion', icon: Binary },
            { id: 'soros', label: 'Alchemy', icon: Eye },
        ]
    },

    {
        label: 'Portfolio',
        items: [
            { id: 'portfolio', label: 'My Portfolio', icon: Briefcase },
            { id: 'portfolio-import', label: 'Import', icon: FileSpreadsheet },
        ]
    },
    {
        label: 'Tools',
        items: [
            { id: 'tools', label: 'Tools', icon: Wrench },
            { id: 'data-sources', label: 'Data Sources', icon: Database },
            { id: 'risk', label: 'Risk Scanner', icon: Target }, // New
        ]
    }
];

// ----------------------------------------------------------------------

interface NavItem {
    id: string;
    label: string;
    icon: any;
}

interface NavGroup {
    label: string;
    items: NavItem[];
}

const NavGroupDropdown = ({ group, activeTab, onTabChange }: { group: NavGroup, activeTab: string, onTabChange?: (tabId: string) => void }) => {
    const [isOpen, setIsOpen] = useState(false);
    const isActive = group.items.some(item => activeTab === item.id);

    return (
        <div
            className="relative h-12 flex items-center"
            onMouseEnter={() => setIsOpen(true)}
            onMouseLeave={() => setIsOpen(false)}
        >
            <button
                className={clsx(
                    "h-8 px-3 rounded-md flex items-center gap-2 transition-all duration-200",
                    "hover:bg-white/5",
                    isActive ? "text-primary font-bold" : "text-slate-400 font-semibold"
                )}
            >
                <span className="text-[11px] uppercase tracking-wider">{group.label}</span>
                <ChevronDown className={clsx("w-3 h-3 transition-transform duration-200", isOpen && "rotate-180")} />
            </button>

            {/* Dropdown Menu */}
            {isOpen && (
                <div className="absolute top-[calc(100%-8px)] left-0 min-w-[200px] bg-[#0c101a] border border-slate-800 rounded-lg shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] z-[60] p-1.5 backdrop-blur-xl bg-opacity-95">
                    <div className="grid grid-cols-1 gap-0.5">
                        {group.items.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => {
                                    onTabChange?.(tab.id);
                                    setIsOpen(false);
                                }}
                                className={clsx(
                                    "w-full px-3 py-2 flex items-center gap-3 rounded-md transition-all text-left group/item",
                                    activeTab === tab.id
                                        ? "bg-primary/10 text-primary"
                                        : "text-slate-400 hover:bg-white/5 hover:text-white"
                                )}
                            >
                                <div className={clsx(
                                    "w-7 h-7 rounded flex items-center justify-center transition-colors",
                                    activeTab === tab.id ? "bg-primary/20" : "bg-slate-900 group-hover/item:bg-slate-800"
                                )}>
                                    <tab.icon size={14} className={activeTab === tab.id ? "text-primary" : "text-slate-500 group-hover/item:text-slate-300"} />
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-xs font-bold leading-tight">{tab.label}</span>
                                    <span className="text-[9px] opacity-40 group-hover/item:opacity-70 transition-opacity uppercase tracking-tighter">View {tab.label}</span>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

interface TopNavProps {
    activeTab?: string;
    onTabChange?: (id: string) => void;
    onOpenCommandPalette?: () => void;
}

export const TopNav = memo(function TopNav({ activeTab = 'dashboard', onTabChange, onOpenCommandPalette }: TopNavProps) {
    const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
    const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
    const [showWSMenu, setShowWSMenu] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [newWSName, setNewWSName] = useState('');

    useEffect(() => {
        setWorkspaces(WorkspaceService.getWorkspaces());
        setActiveWorkspace(WorkspaceService.getActiveWorkspace());
    }, []);

    const handleSwitchWS = (id: string) => {
        WorkspaceService.setActiveWorkspace(id);
        const ws = WorkspaceService.getActiveWorkspace();
        setActiveWorkspace(ws);
        onTabChange?.(ws.activeTab);
        setShowWSMenu(false);
        window.location.reload(); // Simplest way to re-init all panels
    };

    const handleSaveWS = () => {
        if (!newWSName.trim()) return;
        const currentWS = WorkspaceService.getActiveWorkspace();
        const saved = WorkspaceService.saveWorkspace({
            ...currentWS,
            id: undefined, // Create new if name different
            name: newWSName,
            activeTab
        });
        setWorkspaces(WorkspaceService.getWorkspaces());
        setActiveWorkspace(saved);
        setIsSaving(false);
        setNewWSName('');
    };

    const handleDeleteWS = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        WorkspaceService.deleteWorkspace(id);
        setWorkspaces(WorkspaceService.getWorkspaces());
        setActiveWorkspace(WorkspaceService.getActiveWorkspace());
    };

    return (
        <div className="h-12 bg-[#0a0c14] border-b border-slate-800 flex items-center px-4 select-none justify-between z-50">
            {/* Logo Section */}
            <div className="flex items-center gap-6">
                <div className="flex items-center gap-2 cursor-pointer" onClick={() => onTabChange?.('dashboard')}>
                    <div className="w-6 h-6 bg-primary rounded flex items-center justify-center">
                        <Rocket className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-xs font-black tracking-[0.2em] text-white uppercase font-mono">Quantvity AI</span>
                </div>

                {/* Vertical Divider */}
                <div className="w-[1px] h-6 bg-slate-800" />

                {/* Dynamic Category Dropdowns */}
                <nav className="flex items-center gap-1">
                    {NAV_GROUPS.map((group, gIdx) => (
                        <NavGroupDropdown
                            key={gIdx}
                            group={group}
                            activeTab={activeTab}
                            onTabChange={onTabChange}
                        />
                    ))}
                </nav>
            </div>

            {/* Right Side Utils */}
            <div className="flex items-center gap-4">
                <div className="flex items-center gap-3">
                    {/* Search Bar Shortcut - Opens Command Palette */}
                    <button
                        onClick={onOpenCommandPalette}
                        className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-md px-3 py-1 text-muted text-[10px] hover:border-primary/50 hover:bg-slate-800/50 transition-colors cursor-pointer group"
                    >
                        <Search className="w-3.5 h-3.5 group-hover:text-primary transition-colors" />
                        <span className="font-medium group-hover:text-text transition-colors">Search Assets...</span>
                        <span className="bg-slate-800 px-1.5 py-0.5 rounded text-[8px] border border-slate-700 font-mono">Ctrl K</span>
                    </button>

                    {/* Workspace Switcher */}
                    <div className="relative">
                        <button
                            onClick={() => setShowWSMenu(!showWSMenu)}
                            className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-md px-3 py-1 text-muted text-[10px] hover:border-primary/50 hover:bg-slate-800/50 transition-colors cursor-pointer group"
                        >
                            <HardDrive className="w-3.5 h-3.5 text-primary" />
                            <span className="font-bold text-slate-200">{activeWorkspace?.name || 'Workspace'}</span>
                            <ChevronDown className="w-3 h-3" />
                        </button>

                        {/* Theme Switcher */}
                        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-md p-1">
                            {THEMES.map(t => {
                                const { themeId, setThemeId } = useTheme();
                                return (
                                    <button
                                        key={t.id}
                                        onClick={() => setThemeId(t.id)}
                                        title={t.label}
                                        className={clsx(
                                            "w-4 h-4 rounded-sm transition-all border",
                                            themeId === t.id ? "border-white scale-110 shadow-lg" : "border-transparent opacity-40 hover:opacity-100"
                                        )}
                                        style={{ backgroundColor: t.color }}
                                    />
                                );
                            })}
                        </div>

                        {showWSMenu && (
                            <div className="absolute top-full right-0 mt-1 w-64 bg-[#0a0c14] border border-slate-800 rounded-lg shadow-2xl z-50 p-2 overflow-hidden">
                                <div className="text-[9px] font-bold text-slate-500 uppercase px-2 py-1 mb-1 border-b border-slate-800/50">My Workspaces</div>
                                <div className="max-h-64 overflow-y-auto custom-scrollbar">
                                    {workspaces.map(ws => (
                                        <div
                                            key={ws.id}
                                            onClick={() => handleSwitchWS(ws.id)}
                                            className={clsx(
                                                "group flex items-center justify-between px-3 py-2 rounded-md cursor-pointer transition-colors",
                                                ws.id === activeWorkspace?.id ? "bg-primary/10 text-primary" : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                                            )}
                                        >
                                            <div className="flex flex-col">
                                                <span className="text-xs font-bold">{ws.name}</span>
                                                <span className="text-[8px] opacity-60">Last sync: {new Date(ws.lastModified).toLocaleTimeString()}</span>
                                            </div>
                                            {ws.id !== 'default' && (
                                                <Trash2
                                                    className="w-3 h-3 opacity-0 group-hover:opacity-40 hover:!opacity-100 hover:text-red-500 transition-all"
                                                    onClick={(e) => handleDeleteWS(e, ws.id)}
                                                />
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <div className="mt-2 pt-2 border-t border-slate-800">
                                    {isSaving ? (
                                        <div className="flex flex-col gap-2 p-1">
                                            <input
                                                autoFocus
                                                value={newWSName}
                                                onChange={e => setNewWSName(e.target.value)}
                                                placeholder="Workspace Name..."
                                                className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-xs text-white outline-none focus:border-primary"
                                                onKeyDown={e => e.key === 'Enter' && handleSaveWS()}
                                            />
                                            <div className="flex gap-1">
                                                <button onClick={handleSaveWS} className="flex-1 bg-primary text-white text-[10px] py-1 rounded font-bold">Save</button>
                                                <button onClick={() => setIsSaving(false)} className="flex-1 bg-slate-800 text-slate-400 text-[10px] py-1 rounded">Cancel</button>
                                            </div>
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => setIsSaving(true)}
                                            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-[10px] font-bold text-primary hover:bg-primary/5 rounded-md transition-colors"
                                        >
                                            <Plus className="w-3 h-3" />
                                            Save Current as New
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <button className="p-2 text-muted hover:text-text rounded-lg hover:bg-slate-800 transition-all relative">
                        <Bell className="w-4 h-4" />
                        <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-[#0a0c14]" />
                    </button>

                    <div className="flex items-center gap-2 pl-3 border-l border-slate-800 ml-1">
                        <div className="w-7 h-7 bg-primary/20 rounded-lg overflow-hidden border border-primary/30 flex items-center justify-center group hover:border-primary/50 transition-colors cursor-pointer">
                            <User className="w-4 h-4 text-primary" />
                        </div>
                        <ChevronDown className="w-3 h-3 text-muted" />
                    </div>
                </div>
            </div>
        </div>
    );
});
