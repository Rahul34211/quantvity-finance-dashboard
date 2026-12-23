import { useState } from 'react';
import { BadgeAlert, Activity, ArrowDownRight } from 'lucide-react';
import { clsx } from 'clsx';
import { useMarketData } from '../context/MarketDataContext';

// Mock Logic for Risk Scanning (since we don't have full history for all stocks in browser)
// In a real app, this would query a backend endpoint `/api/risk/scan`
const MOCK_RISK_ALERTS = [
    { symbol: 'ADANIENT', riskScore: 85, reason: 'Death Cross (50 DMA < 200 DMA)', price: 2800, change: -4.5 },
    { symbol: 'PAYTM', riskScore: 92, reason: 'High Promoter Pledging & Regulatory Watch', price: 350, change: -2.1 },
    { symbol: 'ZOMATO', riskScore: 40, reason: 'Profit Booking Zone (RSI > 80)', price: 160, change: -1.2 },
    { symbol: 'YESBANK', riskScore: 78, reason: 'Weak Fundamentals + High PE', price: 24, change: -0.5 },
    { symbol: 'IBULHSGFIN', riskScore: 88, reason: 'Sectoral Weakness (Housing Finance)', price: 145, change: -3.8 },
];

export function RiskScanner() {
    const [alerts] = useState(MOCK_RISK_ALERTS);
    // const { stocks } = useMarketData(); // Future integration

    const getRiskLevel = (score: number) => {
        if (score >= 80) return { label: 'CRITICAL', color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/30' };
        if (score >= 60) return { label: 'HIGH', color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/30' };
        return { label: 'MODERATE', color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/30' };
    };

    return (
        <div className="h-full flex flex-col p-6 bg-slate-950/30">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Activity className="w-5 h-5 text-red-500" /> Risk Scanner
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">Detecting weakness, breakdowns, and high-risk setups.</p>
                </div>
                <div className="bg-red-500/10 border border-red-500/20 px-4 py-2 rounded-lg flex items-center gap-2">
                    <BadgeAlert className="w-4 h-4 text-red-500" />
                    <span className="text-xs font-bold text-red-400">{alerts.filter(a => a.riskScore > 80).length} Critical Alerts</span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto pb-10">
                {alerts.map((alert, idx) => {
                    const level = getRiskLevel(alert.riskScore);
                    return (
                        <div key={idx} className={clsx(
                            "glass-premium p-4 border rounded-xl transition-all hover:scale-[1.02]",
                            level.border
                        )}>
                            <div className="flex justify-between items-start mb-3">
                                <div className="flex flex-col">
                                    <span className="text-lg font-black text-white tracking-wide">{alert.symbol}</span>
                                    <span className="text-xs font-mono text-slate-500">₹{alert.price}</span>
                                </div>
                                <span className={clsx("text-[10px] font-bold px-2 py-1 rounded border", level.bg, level.color, level.border)}>
                                    {level.label} ({alert.riskScore}%)
                                </span>
                            </div>

                            <div className="mb-4">
                                <div className="text-[10px] uppercase text-slate-500 font-bold mb-1">Detected Risk</div>
                                <div className="text-sm font-medium text-slate-300 flex items-start gap-2">
                                    <ArrowDownRight className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                                    {alert.reason}
                                </div>
                            </div>

                            <div className="flex items-center justify-between pt-3 border-t border-white/5">
                                <span className="text-xs text-slate-500">Today's Change</span>
                                <span className={clsx("font-mono font-bold text-sm", alert.change < 0 ? "text-red-400" : "text-emerald-400")}>
                                    {alert.change}%
                                </span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
