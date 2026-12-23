import { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { Briefcase, TrendingUp, DollarSign, Wallet } from 'lucide-react';
import { clsx } from 'clsx';

// Mock Data representing "Big Bull" Portfolios & Mutual Funds
const MOCK_FUNDS = [
    {
        id: 'rj',
        name: 'Rakesh Jhunjhunwala (Rare Ent.)',
        AUM: '₹45,000 Cr',
        holdings: [
            { name: 'Titan Company', value: 12000, sector: 'Consumer' },
            { name: 'Tata Motors', value: 5000, sector: 'Auto' },
            { name: 'Crisil', value: 3000, sector: 'Financials' },
            { name: 'Fortis Healthcare', value: 2500, sector: 'Healthcare' },
            { name: 'Federal Bank', value: 2000, sector: 'Financials' },
            { name: 'Canara Bank', value: 1500, sector: 'Financials' },
        ]
    },
    {
        id: 'rk',
        name: 'Radhakishan Damani',
        AUM: '₹1,50,000 Cr',
        holdings: [
            { name: 'DMart (Avenue)', value: 100000, sector: 'Retail' },
            { name: 'VST Industries', value: 3000, sector: 'Tobacco' },
            { name: 'India Cements', value: 2000, sector: 'Materials' },
            { name: 'Trent', value: 1500, sector: 'Retail' },
        ]
    },
    {
        id: 'quant',
        name: 'Quant Small Cap Fund',
        AUM: '₹12,000 Cr',
        holdings: [
            { name: 'Reliance', value: 1000, sector: 'Energy' },
            { name: 'HDFC Bank', value: 900, sector: 'Financials' },
            { name: 'Adani Power', value: 850, sector: 'Utilities' },
            { name: 'Jio Fin', value: 800, sector: 'Financials' },
            { name: 'BHEL', value: 750, sector: 'Industrials' },
        ]
    }
];

const COLORS = ['#6366F1', '#EC4899', '#22D3EE', '#34D399', '#F472B6', '#FBBF24'];

const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
        return (
            <div className="bg-slate-900 border border-slate-700 p-2 rounded shadow-xl text-xs">
                <p className="font-bold text-white">{payload[0].payload.name}</p>
                <p className="text-slate-400">Value: <span className="text-primary">₹{payload[0].value} Cr</span></p>
                <p className="text-slate-500">{payload[0].payload.sector}</p>
            </div>
        );
    }
    return null;
};

export function FundManagerPanel() {
    const [selectedFundId, setSelectedFundId] = useState(MOCK_FUNDS[0].id);

    const selectedFund = MOCK_FUNDS.find(f => f.id === selectedFundId) || MOCK_FUNDS[0];

    // Sector Aggregation for Pie Chart
    const sectorData = selectedFund.holdings.reduce((acc: any[], curr) => {
        const existing = acc.find(i => i.name === curr.sector);
        if (existing) {
            existing.value += curr.value;
        } else {
            acc.push({ name: curr.sector, value: curr.value });
        }
        return acc;
    }, []);

    return (
        <div className="h-full flex flex-col md:flex-row gap-4 p-4 overflow-hidden">
            {/* Sidebar List */}
            <div className="w-full md:w-64 flex flex-col gap-2 shrink-0 overflow-y-auto">
                <div className="text-xs font-bold uppercase text-muted mb-2 px-2">Top Investors & Funds</div>
                {MOCK_FUNDS.map(fund => (
                    <button
                        key={fund.id}
                        onClick={() => setSelectedFundId(fund.id)}
                        className={clsx(
                            "flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                            selectedFundId === fund.id
                                ? "bg-primary/10 border-primary/50 shadow-[0_0_15px_rgba(99,102,241,0.2)]"
                                : "bg-slate-900/40 border-slate-800 hover:bg-slate-800/60 hover:border-slate-700"
                        )}
                    >
                        <div className={clsx(
                            "w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold",
                            selectedFundId === fund.id ? "bg-primary text-white" : "bg-slate-800 text-slate-400"
                        )}>
                            {fund.name.charAt(0)}
                        </div>
                        <div>
                            <div className={clsx("text-sm font-bold truncate w-40", selectedFundId === fund.id ? "text-white" : "text-slate-300")}>
                                {fund.name}
                            </div>
                            <div className="text-[10px] text-slate-500">AUM: {fund.AUM}</div>
                        </div>
                    </button>
                ))}
            </div>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col gap-4 overflow-hidden">
                {/* Header Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="glass-premium p-4 flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                            <Wallet className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-sm text-slate-400">Portfolio Value</div>
                            <div className="text-xl font-bold text-white font-mono">{selectedFund.holdings.reduce((sum, h) => sum + h.value, 0).toLocaleString()} Cr</div>
                        </div>
                    </div>
                    <div className="glass-premium p-4 flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-purple-500/20 flex items-center justify-center text-purple-400">
                            <Briefcase className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-sm text-slate-400">Total Holdings</div>
                            <div className="text-xl font-bold text-white font-mono">{selectedFund.holdings.length}</div>
                        </div>
                    </div>
                    <div className="glass-premium p-4 flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center text-amber-400">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="text-sm text-slate-400">Top Sector</div>
                            <div className="text-xl font-bold text-white font-mono">
                                {sectorData.sort((a: any, b: any) => b.value - a.value)[0]?.name || '-'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Visualizations */}
                <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 min-h-0">
                    {/* Holdings Table */}
                    <div className="glass-premium p-4 flex flex-col">
                        <h3 className="text-sm font-bold text-slate-300 mb-4 flex items-center gap-2">
                            <DollarSign className="w-4 h-4 text-primary" /> Top Holdings
                        </h3>
                        <div className="flex-1 overflow-auto custom-scrollbar">
                            <table className="w-full text-left">
                                <thead className="text-[10px] uppercase text-slate-500 border-b border-slate-800">
                                    <tr>
                                        <th className="pb-2">Stock</th>
                                        <th className="pb-2 text-right">Value (Cr)</th>
                                        <th className="pb-2 text-right">% Alloc</th>
                                    </tr>
                                </thead>
                                <tbody className="text-sm">
                                    {selectedFund.holdings.sort((a, b) => b.value - a.value).map((h, i) => {
                                        const total = selectedFund.holdings.reduce((sum, x) => sum + x.value, 0);
                                        const percent = ((h.value / total) * 100).toFixed(1);
                                        return (
                                            <tr key={i} className="border-b border-slate-800/50 hover:bg-white/5 transition-colors">
                                                <td className="py-2.5">
                                                    <div className="font-bold text-slate-200">{h.name}</div>
                                                    <div className="text-[10px] text-slate-500">{h.sector}</div>
                                                </td>
                                                <td className="py-2.5 text-right font-mono text-emerald-400">₹{h.value}</td>
                                                <td className="py-2.5 text-right font-mono text-slate-400">{percent}%</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Sector Chart */}
                    <div className="glass-premium p-4 flex flex-col">
                        <h3 className="text-sm font-bold text-slate-300 mb-4">Sector Allocation</h3>
                        <div className="flex-1 min-h-[200px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={sectorData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="value"
                                    >
                                        {sectorData.map((_, index: number) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} stroke="rgba(0,0,0,0.5)" />
                                        ))}
                                    </Pie>
                                    <RechartsTooltip content={<CustomTooltip />} />
                                    <Legend
                                        verticalAlign="bottom"
                                        height={36}
                                        iconSize={8}
                                        formatter={(value) => <span className="text-[10px] text-slate-400 ml-1">{value}</span>}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
