import { useState, memo } from 'react';
import { useMarketData } from '../context/MarketDataContext';
import { Tabs } from './Tabs';
import { Fundamentals } from './Fundamentals';
import { Technicals } from './Technicals';
import { InfoTooltip } from './ui/InfoTooltip';
import { CryptoAnalysisPanel } from './CryptoAnalysisPanel';
import { CommoditiesAnalysisPanel } from './CommoditiesAnalysisPanel';

export const AnalysisPanel = memo(() => {
    const { getSelectedStock } = useMarketData();
    const selectedStock = getSelectedStock();
    const [activeTab, setActiveTab] = useState('Fundamentals');

    if (!selectedStock) return null;

    // Context-Aware Routing
    if (selectedStock.type === 'CRYPTO') {
        return (
            <div className="h-full bg-[#161a29]/50 border border-slate-800 rounded-lg overflow-hidden">
                <CryptoAnalysisPanel />
            </div>
        );
    }

    if (selectedStock.type === 'COMMODITY') {
        return (
            <div className="h-full bg-[#161a29]/50 border border-slate-800 rounded-lg overflow-hidden">
                <CommoditiesAnalysisPanel />
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-muted uppercase tracking-wider">
                    Analysis: <span className="text-primary">{selectedStock.symbol}</span>
                </h2>
                <InfoTooltip content="Detailed financial health, technical indicators, and AI-driven growth insights for the selected asset." position="left" />
            </div>

            <div className="mb-4">
                <Tabs
                    tabs={['Fundamentals', 'Technicals']}
                    activeTab={activeTab}
                    onChange={setActiveTab}
                />
            </div>

            <div className="overflow-y-auto flex-1 pr-1 custom-scrollbar">
                {activeTab === 'Fundamentals' ? (
                    <Fundamentals stock={selectedStock} />
                ) : (
                    <Technicals stock={selectedStock} />
                )}
            </div>
        </div>
    );
});
