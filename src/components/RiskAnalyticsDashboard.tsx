import { useState } from 'react';
import MonteCarloSimulator from './MonteCarloSimulator';
import { StressTestPanel } from './StressTestPanel';
import { clsx } from 'clsx';
import { Activity, Zap } from 'lucide-react';

export default function RiskAnalyticsDashboard() {
    const [activeTab, setActiveTab] = useState<'monte-carlo' | 'stress'>('monte-carlo');

    return (
        <div className="h-full flex flex-col bg-[#0a0c14] text-white">
            {/* Tab Header */}
            <div className="flex items-center border-b border-slate-800 bg-slate-900/50 px-4">
                <h2 className="text-lg font-bold mr-6 text-slate-200">Risk Desk</h2>
                <div className="flex space-x-1">
                    <button
                        onClick={() => setActiveTab('monte-carlo')}
                        className={clsx(
                            "px-4 py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2",
                            activeTab === 'monte-carlo' ? "border-indigo-500 text-indigo-400" : "border-transparent text-slate-400 hover:text-white"
                        )}
                    >
                        <Activity className="w-4 h-4" />
                        Monte Carlo Simulation
                    </button>
                    <button
                        onClick={() => setActiveTab('stress')}
                        className={clsx(
                            "px-4 py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2",
                            activeTab === 'stress' ? "border-amber-500 text-amber-400" : "border-transparent text-slate-400 hover:text-white"
                        )}
                    >
                        <Zap className="w-4 h-4" />
                        Stress Testing
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-hidden relative">
                {/* Using conditional rendering instead of absolute positioning to ensure proper mounting/unmounting and resize handling */}
                {activeTab === 'monte-carlo' && (
                    <div className="h-full w-full">
                        <MonteCarloSimulator />
                    </div>
                )}
                {activeTab === 'stress' && (
                    <div className="h-full w-full p-4">
                        <StressTestPanel />
                    </div>
                )}
            </div>
        </div>
    );
}
