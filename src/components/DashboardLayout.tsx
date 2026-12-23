import { useState, memo, useCallback } from 'react';
import { MarketPulseHeader } from './MarketPulseHeader';
import { ErrorBoundary } from './ErrorBoundary';
import { Sidebar } from './Sidebar';
import { DashboardGrid } from './DashboardGrid';
import { WorkspaceService } from '../services/workspaceService';

export const DashboardLayout = memo(() => {
    const activeWorkspace = WorkspaceService.getActiveWorkspace();
    const [activeTab, setActiveTab] = useState<'analysis' | 'predictions'>('analysis');

    const handleLayoutChange = useCallback((_layout: any, layouts: any) => {
        WorkspaceService.updateActiveWorkspace({
            layouts: layouts
        });
    }, []);

    return (
        <div className="flex h-full w-full bg-[#0d0f17] overflow-hidden">
            <ErrorBoundary componentName="Sidebar">
                <Sidebar />
            </ErrorBoundary>

            <div className="flex-1 flex flex-col min-w-0 relative">
                <ErrorBoundary componentName="Header">
                    <MarketPulseHeader />
                </ErrorBoundary>

                {/* Sub-header for Grid Actions */}
                <div className="flex items-center justify-between px-4 py-1 border-b border-slate-800 bg-[#161a29]/30">
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setActiveTab('analysis')}
                            className={`text-[10px] uppercase font-bold px-3 py-1 rounded transition-colors ${activeTab === 'analysis' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                            Analysis
                        </button>
                        <button
                            onClick={() => setActiveTab('predictions')}
                            className={`text-[10px] uppercase font-bold px-3 py-1 rounded transition-colors ${activeTab === 'predictions' ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' : 'text-slate-500 hover:text-slate-300'}`}
                        >
                            Predictions
                        </button>
                    </div>
                    <div className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">
                        Workspace: {activeWorkspace.name}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar bg-[#0d0f17]">
                    <ErrorBoundary componentName="DashboardGrid">
                        <DashboardGrid
                            activeTab={activeTab}
                            onLayoutChange={handleLayoutChange}
                        />
                    </ErrorBoundary>
                </div>
            </div>
        </div>
    );
});

