import { clsx } from 'clsx';

interface TabsProps {
    tabs: string[];
    activeTab: string;
    onChange: (tab: string) => void;
}

export function Tabs({ tabs, activeTab, onChange }: TabsProps) {
    return (
        <div className="flex space-x-1 bg-surface/50 p-1 rounded-lg border border-slate-700/50">
            {tabs.map(tab => (
                <button
                    key={tab}
                    onClick={() => onChange(tab)}
                    className={clsx(
                        "flex-1 py-1.5 px-3 text-xs font-medium rounded-md transition-all duration-200",
                        activeTab === tab
                            ? "bg-primary text-white shadow-sm"
                            : "text-muted hover:text-text hover:bg-white/5"
                    )}
                >
                    {tab}
                </button>
            ))}
        </div>
    );
}
