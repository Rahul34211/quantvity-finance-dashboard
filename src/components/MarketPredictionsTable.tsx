import React, { useState, useEffect } from 'react';
import { ArrowUp, ArrowDown, Minus, TrendingUp, AlertCircle, Search } from 'lucide-react';

interface StockAnalysis {
    symbol: string;
    name: string;
    price: number;
    change: number;
    expectedPrice: number;
    expectedChangePercent: number;
    signal: 'BUY' | 'SELL' | 'HOLD';
    confidence: number;
    reason: string;
    sector?: string;
}

interface PredictionResponse {
    data: StockAnalysis[];
    total: number;
    page: number;
    totalPages: number;
}

const MarketPredictionsTable: React.FC = () => {
    const [predictions, setPredictions] = useState<StockAnalysis[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'ALL' | 'BUY' | 'SELL'>('ALL');
    const [searchTerm, setSearchTerm] = useState('');
    const [sortBy, setSortBy] = useState<'upside' | 'confidence' | 'symbol'>('confidence');

    useEffect(() => {
        fetchPredictions();
    }, []);

    const fetchPredictions = async () => {
        try {
            const response = await fetch('/api/predictions');
            const result: PredictionResponse = await response.json();

            if (result.data && Array.isArray(result.data)) {
                setPredictions(result.data);
            }
            setLoading(false);
        } catch (error) {
            console.error('Failed to fetch predictions:', error);
            setLoading(false);
        }
    };

    const getSignalColor = (signal: string) => {
        switch (signal) {
            case 'BUY': return 'bg-green-500/20 text-green-400 border-green-500/50';
            case 'SELL': return 'bg-red-500/20 text-red-400 border-red-500/50';
            default: return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50';
        }
    };

    const filteredPredictions = predictions
        .filter(p => filter === 'ALL' || p.signal === filter)
        .filter(p => p.symbol.includes(searchTerm.toUpperCase()))
        .sort((a, b) => {
            if (sortBy === 'upside') return b.expectedChangePercent - a.expectedChangePercent;
            if (sortBy === 'confidence') return b.confidence - a.confidence;
            return a.symbol.localeCompare(b.symbol);
        });

    if (loading) return <div className="text-center p-8 text-neutral-400">Loading AI Predictions...</div>;

    return (
        <div className="bg-[#111] border border-neutral-800 rounded-xl overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-neutral-800 flex justify-between items-center bg-[#0a0a0a]">
                <div className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-purple-400" />
                    <h2 className="text-lg font-semibold text-white">Master Market Predictions</h2>
                </div>

                <div className="flex gap-4">
                    <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                        <input
                            type="text"
                            placeholder="Search Symbol..."
                            className="pl-9 pr-4 py-1.5 bg-neutral-900 border border-neutral-700 rounded-lg text-sm text-white focus:outline-none focus:border-purple-500"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <select
                        className="bg-neutral-900 border border-neutral-700 rounded-lg text-sm text-neutral-300 px-3 py-1.5 focus:outline-none"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value as any)}
                    >
                        <option value="ALL">All Signals</option>
                        <option value="BUY">Strong Buy Only</option>
                        <option value="SELL">Sell Only</option>
                    </select>
                </div>
            </div>

            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-neutral-900/50 text-xs text-neutral-400 uppercase tracking-wider sticky top-0 backdrop-blur-md">
                            <th className="p-4 font-medium">Symbol</th>
                            <th className="p-4 font-medium">Price</th>
                            <th className="p-4 font-medium text-center">AI Signal</th>
                            <th className="p-4 font-medium text-right">Target (1W)</th>
                            <th className="p-4 font-medium text-right">Exp. Return</th>
                            <th className="p-4 font-medium">Key Reason</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800">
                        {filteredPredictions.map((stock) => (
                            <tr
                                key={stock.symbol}
                                onClick={() => {
                                    window.dispatchEvent(new CustomEvent('navigate-to-stock', { detail: { symbol: stock.symbol } }));
                                }}
                                className="hover:bg-neutral-800/30 transition-colors group cursor-pointer"
                            >
                                <td className="p-4">
                                    <div className="font-bold text-white">{stock.symbol.replace('.NS', '')}</div>
                                    <div className="text-xs text-neutral-500">{stock.sector || 'N/A'}</div>
                                </td>
                                <td className="p-4">
                                    <div className="text-white">₹{stock.price.toFixed(2)}</div>
                                    <div className={`${stock.change >= 0 ? 'text-green-400' : 'text-red-400'} text-xs flex items-center`}>
                                        {stock.change >= 0 ? '+' : ''}{stock.change.toFixed(2)}%
                                    </div>
                                </td>
                                <td className="p-4 text-center">
                                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold border ${getSignalColor(stock.signal)}`}>
                                        {stock.signal}
                                    </span>
                                    <div className="text-[10px] text-neutral-500 mt-1">Conf: {stock.confidence}%</div>
                                </td>
                                <td className="p-4 text-right">
                                    <div className="text-purple-300 font-mono">₹{stock.expectedPrice.toFixed(2)}</div>
                                </td>
                                <td className="p-4 text-right">
                                    <div className={`font-mono font-bold ${stock.expectedChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                        {stock.expectedChangePercent > 0 ? '+' : ''}{stock.expectedChangePercent.toFixed(1)}%
                                    </div>
                                </td>
                                <td className="p-4">
                                    <div className="text-sm text-neutral-300 max-w-xs truncate" title={stock.reason}>
                                        {stock.reason}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {filteredPredictions.length === 0 && (
                    <div className="p-12 text-center text-neutral-500">
                        <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        No stocks match your filter.
                    </div>
                )}
            </div>
        </div>
    );
};

export default MarketPredictionsTable;
