import { memo, useState, useEffect } from 'react';
import { Activity, TrendingUp, TrendingDown, Gauge, AlertTriangle, BarChart2, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { InfoTooltip } from './ui/InfoTooltip';
import { getFIIDIIData, getSentiment } from '../services/apiService';
import { useMarketData } from '../context/MarketDataContext';

interface SentimentData {
    score: number;
    label: string;
    color: string;
}

interface MarketIndicator {
    name: string;
    value: string | number;
    status: 'bullish' | 'bearish' | 'neutral';
}

function getSentimentData(score: number): SentimentData {
    if (score <= 20) {
        return { score, label: 'Extreme Fear', color: '#ef4444' };
    } else if (score <= 40) {
        return { score, label: 'Fear', color: '#f97316' };
    } else if (score <= 60) {
        return { score, label: 'Neutral', color: '#eab308' };
    } else if (score <= 80) {
        return { score, label: 'Greed', color: '#84cc16' };
    } else {
        return { score, label: 'Extreme Greed', color: '#22c55e' };
    }
}

function GaugeVisualization({ score }: { score: number }) {
    const angle = (score / 100) * 180 - 90; // -90 to 90 degrees

    return (
        <div className="relative w-32 h-16 mx-auto">
            <svg className="w-32 h-16" viewBox="0 0 100 50">
                <path d="M 10 50 A 40 40 0 0 1 30 14" fill="none" stroke="#ef4444" strokeWidth="8" strokeLinecap="round" />
                <path d="M 30 14 A 40 40 0 0 1 50 10" fill="none" stroke="#f97316" strokeWidth="8" strokeLinecap="round" />
                <path d="M 50 10 A 40 40 0 0 1 70 14" fill="none" stroke="#eab308" strokeWidth="8" strokeLinecap="round" />
                <path d="M 70 14 A 40 40 0 0 1 90 50" fill="none" stroke="#22c55e" strokeWidth="8" strokeLinecap="round" />
            </svg>
            <div
                className="absolute bottom-0 left-1/2 w-1 h-12 bg-white rounded-full origin-bottom transition-transform duration-1000 shadow-lg"
                style={{ transform: `translateX(-50%) rotate(${angle}deg)` }}
            />
            <div className="absolute bottom-0 left-1/2 w-4 h-4 -translate-x-1/2 translate-y-1/2 bg-slate-800 rounded-full border-2 border-white" />
        </div>
    );
}

function IndicatorRow({ indicator }: { indicator: MarketIndicator }) {
    return (
        <div className="flex items-center justify-between py-1.5 border-b border-slate-700/30 last:border-0">
            <span className="text-[10px] text-muted">{indicator.name}</span>
            <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-semibold">
                    {indicator.value}
                </span>
                {indicator.status === 'bullish' ? (
                    <TrendingUp className="w-3 h-3 text-success" />
                ) : indicator.status === 'bearish' ? (
                    <TrendingDown className="w-3 h-3 text-danger" />
                ) : (
                    <Activity className="w-3 h-3 text-yellow-400" />
                )}
            </div>
        </div>
    );
}

interface FIIResponse {
    fii: { netValue: number };
    dii: { netValue: number };
    marketSentiment: 'BULLISH' | 'BEARISH';
}

interface SentimentResponse {
    sentiment: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
    score: number;
}

export const SentimentGauge = memo(function SentimentGauge() {
    const { getSelectedStock } = useMarketData();
    const stock = getSelectedStock();

    const [score, setScore] = useState(50);
    const [indicators, setIndicators] = useState<MarketIndicator[]>([]);
    const [loading, setLoading] = useState(true);

    const sentiment = getSentimentData(score);

    useEffect(() => {
        const fetchSentimentData = async () => {
            setLoading(true);
            try {
                const [fiiData, stockSentiment] = await Promise.all([
                    getFIIDIIData() as Promise<FIIResponse>,
                    stock?.symbol ? getSentiment(stock.symbol) as Promise<SentimentResponse> : Promise.resolve(null)
                ]);

                // 1. Process Indicators
                const newIndicators: MarketIndicator[] = [];
                if (fiiData) {
                    newIndicators.push({
                        name: 'FII Net (Cr)',
                        value: `₹${fiiData.fii.netValue}`,
                        status: fiiData.fii.netValue > 0 ? 'bullish' : 'bearish'
                    });
                    newIndicators.push({
                        name: 'DII Net (Cr)',
                        value: `₹${fiiData.dii.netValue}`,
                        status: fiiData.dii.netValue > 0 ? 'bullish' : 'bearish'
                    });
                }

                if (stockSentiment) {
                    newIndicators.push({
                        name: `${stock.symbol} News`,
                        value: stockSentiment.sentiment,
                        status: stockSentiment.sentiment === 'POSITIVE' ? 'bullish' : stockSentiment.sentiment === 'NEGATIVE' ? 'bearish' : 'neutral'
                    });
                }

                setIndicators(newIndicators);

                // 2. Calculate Composite Score (0-100)
                // Base 50 + Market Neutral
                let compositeScore = 50;

                if (fiiData) {
                    const marketBias = fiiData.marketSentiment === 'BULLISH' ? 10 : -10;
                    compositeScore += marketBias;
                }

                if (stockSentiment) {
                    compositeScore += (stockSentiment.score * 30); // score is -1 to 1
                }

                setScore(Math.max(5, Math.min(95, compositeScore)));
            } catch (error) {
                console.error("Error fetching sentiment:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchSentimentData();
    }, [stock?.symbol]);

    return (
        <div className="h-full flex flex-col glass-card select-none">
            <div className="p-3 border-b border-slate-700/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-yellow-400" />
                    <h2 className="text-sm font-bold">Market Sentiment</h2>
                    <InfoTooltip content="The Fear & Greed index measures market emotions. Extreme Fear signal buying opportunities, while Extreme Greed suggests caution." position="left" />
                </div>
                <span className="text-[10px] text-muted px-2 py-0.5 bg-slate-800/50 rounded">
                    Fear & Greed Index
                </span>
            </div>

            {loading ? (
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
            ) : (
                <>
                    <div className="p-4 text-center">
                        <GaugeVisualization score={score} />
                        <div className="mt-4">
                            <div className="text-3xl font-bold font-mono" style={{ color: sentiment.color }}>
                                {Math.round(score)}
                            </div>
                            <div className="text-sm font-semibold mt-1" style={{ color: sentiment.color }}>
                                {sentiment.label}
                            </div>
                        </div>
                        <div className="flex justify-between text-[9px] text-muted mt-3 px-4">
                            <span>Extreme Fear</span>
                            <span>Neutral</span>
                            <span>Extreme Greed</span>
                        </div>
                    </div>

                    <div className="flex-1 overflow-auto px-3 pb-3">
                        <div className="flex items-center gap-1 mb-2">
                            <BarChart2 className="w-3 h-3 text-muted" />
                            <span className="text-[10px] font-semibold text-muted">Institutional Flows</span>
                        </div>
                        <div className="glass-subtle rounded-lg px-3">
                            {indicators.map((ind, i) => (
                                <IndicatorRow key={i} indicator={ind} />
                            ))}
                        </div>
                    </div>

                    <div className="p-2 border-t border-slate-700/50">
                        <div className={clsx(
                            "flex items-center gap-2 text-[10px]",
                            score > 70 ? "text-danger" : score < 30 ? "text-success" : "text-yellow-400"
                        )}>
                            <AlertTriangle className="w-3 h-3" />
                            <span>
                                {score > 70 ? "Extreme Greed - Consider caution" :
                                    score < 30 ? "Extreme Fear - Potential Value Opportunity" :
                                        "Market Neutral - Standard Exposure Recommended"}
                            </span>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
});
