// Enhanced Analysis Engine with comprehensive scoring
import { type Stock } from './mockData';

export interface AnalysisResult {
    recommendation: 'STRONG BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG SELL';
    confidence: number;
    factors: AnalysisFactor[];
    summary: string;
    riskReward: {
        risk: number;
        reward: number;
        ratio: string;
    };
    technicalSignal: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    fundamentalSignal: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
}

export interface AnalysisFactor {
    name: string;
    signal: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
    weight: number;
    detail: string;
    category: 'TECHNICAL' | 'FUNDAMENTAL' | 'SENTIMENT' | 'SMART_MONEY';
}

// Weighted scoring for different factors
const WEIGHTS = {
    rsi: 15,
    macd: 15,
    ema: 10,
    pe: 15,
    roe: 10,
    debtEquity: 10,
    profitGrowth: 10,
    smartMoney: 10,
    news: 5
};

export function analyzeStock(stock: Stock): AnalysisResult {
    const factors: AnalysisFactor[] = [];
    let technicalScore = 50;
    let fundamentalScore = 50;

    // ============ TECHNICAL ANALYSIS ============

    // RSI Analysis
    const rsi = stock.technicals?.rsi || 50;
    if (rsi > 70) {
        technicalScore -= 15;
        factors.push({
            name: 'RSI',
            signal: 'NEGATIVE',
            weight: WEIGHTS.rsi,
            detail: `RSI ${rsi.toFixed(0)} - Overbought, expect pullback`,
            category: 'TECHNICAL'
        });
    } else if (rsi < 30) {
        technicalScore += 20;
        factors.push({
            name: 'RSI',
            signal: 'POSITIVE',
            weight: WEIGHTS.rsi,
            detail: `RSI ${rsi.toFixed(0)} - Oversold, buying opportunity`,
            category: 'TECHNICAL'
        });
    } else if (rsi >= 40 && rsi <= 60) {
        factors.push({
            name: 'RSI',
            signal: 'NEUTRAL',
            weight: WEIGHTS.rsi,
            detail: `RSI ${rsi.toFixed(0)} - Neutral momentum`,
            category: 'TECHNICAL'
        });
    } else {
        const direction = rsi > 50 ? 'bullish' : 'bearish';
        technicalScore += rsi > 50 ? 5 : -5;
        factors.push({
            name: 'RSI',
            signal: rsi > 50 ? 'POSITIVE' : 'NEGATIVE',
            weight: WEIGHTS.rsi,
            detail: `RSI ${rsi.toFixed(0)} - Slight ${direction} bias`,
            category: 'TECHNICAL'
        });
    }

    // MACD Analysis
    const macd = stock.technicals?.macd || 0;
    if (macd > 0) {
        technicalScore += 10;
        factors.push({
            name: 'MACD',
            signal: 'POSITIVE',
            weight: WEIGHTS.macd,
            detail: 'MACD positive - Bullish momentum',
            category: 'TECHNICAL'
        });
    } else {
        technicalScore -= 10;
        factors.push({
            name: 'MACD',
            signal: 'NEGATIVE',
            weight: WEIGHTS.macd,
            detail: 'MACD negative - Bearish momentum',
            category: 'TECHNICAL'
        });
    }

    // Technical Rating
    const techRating = stock.technicals?.rating;
    if (techRating === 'BUY' || techRating === 'STRONG BUY') {
        technicalScore += 15;
    } else if (techRating === 'SELL' || techRating === 'STRONG SELL') {
        technicalScore -= 15;
    }

    // ============ FUNDAMENTAL ANALYSIS ============

    if (stock.type === 'EQUITY') {
        // P/E Ratio
        const pe = stock.fundamentals?.peRatio || 0;
        if (pe > 0 && pe < 15) {
            fundamentalScore += 15;
            factors.push({
                name: 'P/E Ratio',
                signal: 'POSITIVE',
                weight: WEIGHTS.pe,
                detail: `P/E ${pe.toFixed(1)} - Undervalued`,
                category: 'FUNDAMENTAL'
            });
        } else if (pe > 40) {
            fundamentalScore -= 10;
            factors.push({
                name: 'P/E Ratio',
                signal: 'NEGATIVE',
                weight: WEIGHTS.pe,
                detail: `P/E ${pe.toFixed(1)} - Expensive`,
                category: 'FUNDAMENTAL'
            });
        } else if (pe > 0) {
            factors.push({
                name: 'P/E Ratio',
                signal: 'NEUTRAL',
                weight: WEIGHTS.pe,
                detail: `P/E ${pe.toFixed(1)} - Fairly valued`,
                category: 'FUNDAMENTAL'
            });
        }

        // ROE Analysis
        const roe = stock.fundamentals?.roe || 0;
        if (roe > 20) {
            fundamentalScore += 15;
            factors.push({
                name: 'ROE',
                signal: 'POSITIVE',
                weight: WEIGHTS.roe,
                detail: `ROE ${roe.toFixed(1)}% - Excellent capital efficiency`,
                category: 'FUNDAMENTAL'
            });
        } else if (roe > 15) {
            fundamentalScore += 10;
            factors.push({
                name: 'ROE',
                signal: 'POSITIVE',
                weight: WEIGHTS.roe,
                detail: `ROE ${roe.toFixed(1)}% - Good returns`,
                category: 'FUNDAMENTAL'
            });
        } else if (roe < 10 && roe > 0) {
            fundamentalScore -= 5;
            factors.push({
                name: 'ROE',
                signal: 'NEGATIVE',
                weight: WEIGHTS.roe,
                detail: `ROE ${roe.toFixed(1)}% - Below average`,
                category: 'FUNDAMENTAL'
            });
        }

        // Debt to Equity
        const de = stock.fundamentals?.debtToEquity || 0;
        if (de < 0.3) {
            fundamentalScore += 10;
            factors.push({
                name: 'Debt/Equity',
                signal: 'POSITIVE',
                weight: WEIGHTS.debtEquity,
                detail: `D/E ${de.toFixed(2)} - Very low debt`,
                category: 'FUNDAMENTAL'
            });
        } else if (de > 1) {
            fundamentalScore -= 10;
            factors.push({
                name: 'Debt/Equity',
                signal: 'NEGATIVE',
                weight: WEIGHTS.debtEquity,
                detail: `D/E ${de.toFixed(2)} - High leverage risk`,
                category: 'FUNDAMENTAL'
            });
        }

        // Profit CAGR
        const cagr = stock.fundamentals?.profitCagr || 0;
        if (cagr > 15) {
            fundamentalScore += 15;
            factors.push({
                name: 'Profit Growth',
                signal: 'POSITIVE',
                weight: WEIGHTS.profitGrowth,
                detail: `${cagr.toFixed(0)}% CAGR - Strong growth`,
                category: 'FUNDAMENTAL'
            });
        } else if (cagr < 0) {
            fundamentalScore -= 10;
            factors.push({
                name: 'Profit Growth',
                signal: 'NEGATIVE',
                weight: WEIGHTS.profitGrowth,
                detail: `${cagr.toFixed(0)}% CAGR - Declining profits`,
                category: 'FUNDAMENTAL'
            });
        }
    }

    // ============ CALCULATE FINAL SCORES ============

    technicalScore = Math.max(0, Math.min(100, technicalScore));
    fundamentalScore = Math.max(0, Math.min(100, fundamentalScore));

    // Weighted average (60% technical, 40% fundamental for crypto/commodities; 40/60 for equities)
    const isEquity = stock.type === 'EQUITY';
    const confidence = isEquity
        ? Math.round(technicalScore * 0.4 + fundamentalScore * 0.6)
        : Math.round(technicalScore * 0.7 + fundamentalScore * 0.3);

    // Determine signals
    const technicalSignal: 'BULLISH' | 'BEARISH' | 'NEUTRAL' =
        technicalScore >= 60 ? 'BULLISH' : technicalScore <= 40 ? 'BEARISH' : 'NEUTRAL';
    const fundamentalSignal: 'BULLISH' | 'BEARISH' | 'NEUTRAL' =
        fundamentalScore >= 60 ? 'BULLISH' : fundamentalScore <= 40 ? 'BEARISH' : 'NEUTRAL';

    // Determine recommendation
    let recommendation: AnalysisResult['recommendation'] = 'HOLD';
    if (confidence >= 75) recommendation = 'STRONG BUY';
    else if (confidence >= 60) recommendation = 'BUY';
    else if (confidence <= 25) recommendation = 'STRONG SELL';
    else if (confidence <= 40) recommendation = 'SELL';

    // Calculate risk/reward
    const currentPrice = stock.price;
    const targetUpside = currentPrice * (1 + (confidence / 100) * 0.3);
    const stopLoss = currentPrice * (1 - (100 - confidence) / 100 * 0.15);
    const reward = targetUpside - currentPrice;
    const risk = currentPrice - stopLoss;
    const riskRewardRatio = risk > 0 ? (reward / risk).toFixed(2) : '∞';

    // Generate summary
    const positiveFactors = factors.filter(f => f.signal === 'POSITIVE').length;
    const negativeFactors = factors.filter(f => f.signal === 'NEGATIVE').length;
    let summary = '';

    if (recommendation.includes('BUY')) {
        summary = `${positiveFactors} bullish signals detected. ${isEquity ? 'Fundamentals support entry.' : 'Momentum favors longs.'}`;
    } else if (recommendation.includes('SELL')) {
        summary = `${negativeFactors} bearish signals detected. Consider reducing exposure.`;
    } else {
        summary = `Mixed signals. Wait for clearer direction before taking position.`;
    }

    return {
        recommendation,
        confidence,
        factors,
        summary,
        riskReward: {
            risk: Number(risk.toFixed(2)),
            reward: Number(reward.toFixed(2)),
            ratio: riskRewardRatio
        },
        technicalSignal,
        fundamentalSignal
    };
}

// Quick analysis for bulk operations
export function quickAnalyze(price: number, change: number, pe?: number, roe?: number): string {
    let score = 50;

    if (change > 3) score += 15;
    else if (change > 1) score += 5;
    else if (change < -3) score -= 15;
    else if (change < -1) score -= 5;

    if (pe && pe > 0 && pe < 20) score += 10;
    if (pe && pe > 40) score -= 10;

    if (roe && roe > 15) score += 10;

    if (score >= 70) return 'STRONG BUY';
    if (score >= 60) return 'BUY';
    if (score <= 30) return 'STRONG SELL';
    if (score <= 40) return 'SELL';
    return 'HOLD';
}
