
import {
    RSI, MACD, SMA, EMA, BollingerBands, ADX
} from 'technicalindicators';

export interface BacktestConfig {
    symbol: string;
    strategyId: string;
    initialCapital: number;
    periodDays: number;
    commissionPercent: number; // e.g. 0.1 for 0.1%
    slippagePercent: number;
}

export interface Trade {
    entryDate: string;
    exitDate?: string;
    type: 'LONG' | 'SHORT';
    entryPrice: number;
    exitPrice?: number;
    quantity: number;
    pnl?: number;
    pnlPercent?: number;
    reason?: string;
    holdingPeriodDays?: number;
}

export interface BacktestResult {
    config: BacktestConfig;
    trades: Trade[];
    metrics: {
        totalReturn: number;
        totalReturnPercent: number;
        cagr: number;
        winRate: number;
        profitFactor: number;
        maxDrawdown: number;
        maxDrawdownPercent: number;
        sharpeRatio: number;
        sortinoRatio: number;
        volatility: number;
        averageTrade: number;
        averageWin: number;
        averageLoss: number;
        bestTrade: number;
        worstTrade: number;
        tradesPerMonth: number;
    };
    equityCurve: { date: string; equity: number }[];
    logs: string[];
}

import type { SignalType } from './QuantEngine';

export class BacktestEngine {
    private history: any[];
    private closes: number[];
    private highs: number[];
    private lows: number[];
    private dates: string[];

    constructor(history: any[]) {
        // Ensure chronological order (oldest first)
        this.history = history.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        this.closes = this.history.map(d => d.close || d.Close);
        this.highs = this.history.map(d => d.high || d.High);
        this.lows = this.history.map(d => d.low || d.Low);
        this.dates = this.history.map(d => d.date || d.Date);
    }

    public run(config: BacktestConfig): BacktestResult {
        const { initialCapital, strategyId, commissionPercent, slippagePercent } = config;

        // 1. Pre-calculate Indicators
        const indicators = this.calculateIndicators(); // Optimized: Calc once for all data

        let cash = initialCapital;
        let equity = initialCapital;
        let position: { type: 'LONG' | 'SHORT', quantity: number, entryPrice: number, entryDate: string, entryIndex: number } | null = null;

        const trades: Trade[] = [];
        const equityCurve: { date: string; equity: number }[] = [];
        const logs: string[] = [];

        // Start after indicators stabilize (e.g. 200 days for EMA200)
        const startIndex = 200;

        for (let i = startIndex; i < this.closes.length; i++) {
            const currentPrice = this.closes[i];
            const currentDate = this.dates[i];

            // Generate Signal
            const signal = this.getSignal(strategyId, i, indicators);

            // Execution Logic
            if (position) {
                // Check Exit Conditions (Stop Loss, Take Profit, or Reverse Signal)
                let shouldExit = false;
                let exitReason = '';

                // Strategy specific exit logic or generic stop-loss/take-profit
                // Example: Fixed 2% Stop Loss, 5% Take Profit for testing if not specified by signal
                // Or rely purely on signal reversal

                if (position.type === 'LONG') {
                    if (signal === 'SELL' || signal === 'STRONG_SELL') {
                        shouldExit = true;
                        exitReason = 'Signal Reversal';
                    }
                    // Trailing Stop could go here
                }

                if (shouldExit) {
                    const exitPrice = currentPrice * (1 - slippagePercent / 100); // Slippage on exit
                    const commission = (exitPrice * position.quantity) * (commissionPercent / 100);

                    const grossPnl = (exitPrice - position.entryPrice) * position.quantity;
                    const netPnl = grossPnl - commission; // Note: entry commission already paid from cash

                    cash += (exitPrice * position.quantity) - commission;

                    trades.push({
                        entryDate: position.entryDate,
                        exitDate: currentDate,
                        type: position.type,
                        entryPrice: position.entryPrice,
                        exitPrice: exitPrice,
                        quantity: position.quantity,
                        pnl: netPnl,
                        pnlPercent: (netPnl / (position.entryPrice * position.quantity)) * 100,
                        reason: exitReason,
                        holdingPeriodDays: i - position.entryIndex // Approx
                    });

                    position = null;
                }
            }

            // Entry Logic
            if (!position) {
                if (signal === 'BUY' || signal === 'STRONG_BUY') {
                    // Calculate sizing (e.g., 100% equity for simplicity, or risk managed)
                    // Using 95% of available cash to leave room for fees/fluctuations
                    const amountToInvest = cash * 0.95;
                    const entryPrice = currentPrice * (1 + slippagePercent / 100); // Slippage on buy
                    const quantity = Math.floor(amountToInvest / entryPrice);

                    if (quantity > 0) {
                        const commission = (entryPrice * quantity) * (commissionPercent / 100);
                        cash -= (entryPrice * quantity) + commission;

                        position = {
                            type: 'LONG',
                            quantity: quantity,
                            entryPrice: entryPrice,
                            entryDate: currentDate,
                            entryIndex: i
                        };
                    }
                }
            }

            // Mark to Market
            let currentPositionValue = 0;
            if (position) {
                currentPositionValue = position.quantity * currentPrice;
            }
            equity = cash + currentPositionValue;
            equityCurve.push({ date: currentDate, equity });
        }

        // Close final position
        if (position) {
            const i = this.closes.length - 1;
            const currentPrice = this.closes[i];
            const exitPrice = currentPrice * (1 - slippagePercent / 100);
            const commission = (exitPrice * position.quantity) * (commissionPercent / 100);
            const netPnl = ((exitPrice - position.entryPrice) * position.quantity) - commission;

            cash += (exitPrice * position.quantity) - commission;
            trades.push({
                entryDate: position.entryDate,
                exitDate: this.dates[i],
                type: position.type,
                entryPrice: position.entryPrice,
                exitPrice: exitPrice,
                quantity: position.quantity,
                pnl: netPnl,
                pnlPercent: (netPnl / (position.entryPrice * position.quantity)) * 100,
                reason: 'Backtest End',
                holdingPeriodDays: i - position.entryIndex
            });
            equity = cash; // Final cash is equity
        }

        return {
            config,
            trades,
            metrics: BacktestEngine.calculateMetrics(equityCurve, trades, initialCapital),
            equityCurve,
            logs
        };
    }

    private calculateIndicators() {
        return {
            rsi: RSI.calculate({ values: this.closes, period: 14 }),
            sma20: SMA.calculate({ values: this.closes, period: 20 }),
            sma50: SMA.calculate({ values: this.closes, period: 50 }),
            sma200: SMA.calculate({ values: this.closes, period: 200 }),
            ema9: EMA.calculate({ values: this.closes, period: 9 }),
            ema21: EMA.calculate({ values: this.closes, period: 21 }),
            macd: MACD.calculate({ values: this.closes, fastPeriod: 12, slowPeriod: 26, signalPeriod: 9, SimpleMAOscillator: false, SimpleMASignal: false }),
            bollinger: BollingerBands.calculate({ values: this.closes, period: 20, stdDev: 2 }),
            adx: ADX.calculate({ high: this.highs, low: this.lows, close: this.closes, period: 14 }),
        };
    }

    private getSignal(strategyId: string, index: number, indicators: any): SignalType {
        // NOTE: Indicator arrays might have different lengths due to lookback periods.
        // We need to map 'index' of this.closes to the correct index in indicator arrays.
        // Most technicalindicators library arrays are shorter than input by (period-1) elements.
        // BUT 'technicalindicators' results often align with end of array? No, they shift.
        // Usually result.length = input.length - period + 1.
        // So result[0] corresponds to input[period-1].
        // To get indicator value for 'index' of input, we need result[index - (period - 1)].
        // Helper function needed.

        // Re-aligning MACD (usually max period logic)
        // MACD 12, 26, 9 -> first valid is after 26+9-2 = 33? 
        // Logic: MACD effectively consumes 26 samples valid, then + signal line.
        // Let's use robust checking: accessing from END of arrays backward is safer if lengths differ?
        // No, both grow.
        // Correct alignment: If array is trimmed, index i corresponds to array[i - offset].

        // Simplified approach: Strategies here use indicators that are already synced or using simple lookups
        // Let's assume we use safe checks.

        // STRATEGY 1: SMA Crossover (Golden Cross)
        if (strategyId === 'sma_crossover') {
            const sma20 = indicators.sma20;
            const sma50 = indicators.sma50;
            // SMA20 offset = 19, SMA50 offset = 49

            const idx20 = index - 19;
            const idx50 = index - 49;

            if (idx50 < 1) return 'HOLD'; // Need at least previous point

            const curr20 = sma20[idx20];
            const prev20 = sma20[idx20 - 1];
            const curr50 = sma50[idx50];
            const prev50 = sma50[idx50 - 1];

            if (prev20 <= prev50 && curr20 > curr50) return 'BUY';
            if (prev20 >= prev50 && curr20 < curr50) return 'SELL';
        }

        // STRATEGY 2: RSI Mean Reversion
        if (strategyId === 'rsi_oversold') {
            const rsi = indicators.rsi; // offset 13
            const idx = index - 13;
            if (idx < 1) return 'HOLD';

            const curr = rsi[idx];
            const prev = rsi[idx - 1];

            if (prev < 30 && curr >= 30) return 'BUY';
            if (prev > 70 && curr <= 70) return 'SELL';
        }

        // STRATEGY 3: Momentum (ROC/Price)
        if (strategyId === 'momentum') {
            // Simple Price Momentum 3-day
            const pCurrent = this.closes[index];
            const p3 = this.closes[index - 3];
            const pPrev = this.closes[index - 1];
            const pPrev3 = this.closes[index - 4];

            if (!p3 || !pPrev3) return 'HOLD';

            const momCurr = (pCurrent - p3) / p3;
            const momPrev = (pPrev - pPrev3) / pPrev3;

            if (momPrev <= 0 && momCurr > 0) return 'BUY';
            if (momPrev >= 0 && momCurr < 0) return 'SELL';
        }

        // STRATEGY 4: 52-Week Breakout
        if (strategyId === 'breakout') {
            const lookback = 252;
            if (index < lookback) return 'HOLD';

            // This is slightly expensive, but acceptable for daily data
            // Optimization: Maintain running max if needed
            let highestHigh = -Infinity;
            for (let k = 1; k <= lookback; k++) {
                if (this.highs[index - k] > highestHigh) highestHigh = this.highs[index - k];
            }

            const currentPrice = this.closes[index];
            const prevPrice = this.closes[index - 1];

            // Buy if we just broke the 52-week high
            // Note: Use closing price or high? Usually high.
            // Using close for signal confirmation.

            if (currentPrice > highestHigh && prevPrice <= highestHigh) return 'BUY';

            // Exit rule for breakout? Trailing stop usually.
            // For this simpler engine, we use a fixed condition or just return HOLD to let the engine manage exit
            // But the engine exit logic currently looks for "SELL" signal.
            // Let's add a simple exit: Price drops below 20-day Low (Donchian Channel exit)

            let lowestLow20 = Infinity;
            for (let k = 1; k <= 20; k++) {
                if (this.lows[index - k] < lowestLow20) lowestLow20 = this.lows[index - k];
            }

            if (currentPrice < lowestLow20) return 'SELL';
        }

        return 'HOLD';
    }

    public static calculateMetrics(equityCurve: any[], trades: Trade[], initialCapital: number) {
        if (equityCurve.length === 0) return this.getEmptyMetrics();

        const endEquity = equityCurve[equityCurve.length - 1].equity;
        const totalReturn = endEquity - initialCapital;
        const totalReturnPercent = (totalReturn / initialCapital) * 100;

        // CAGR
        const days = equityCurve.length; // assuming daily data
        const years = days / 365;
        const cagr = (Math.pow(endEquity / initialCapital, 1 / (years || 1)) - 1) * 100;

        // Drawdown
        let peak = -Infinity;
        let maxDrawdown = 0;
        let maxDrawdownPercent = 0;

        for (const pt of equityCurve) {
            if (pt.equity > peak) peak = pt.equity;
            const dd = peak - pt.equity;
            const ddPct = (dd / peak) * 100;
            if (ddPct > maxDrawdownPercent) {
                maxDrawdown = dd;
                maxDrawdownPercent = ddPct;
            }
        }

        // Sharpe Calculation
        // Calculate daily returns
        const returns = [];
        for (let i = 1; i < equityCurve.length; i++) {
            const r = (equityCurve[i].equity - equityCurve[i - 1].equity) / equityCurve[i - 1].equity;
            returns.push(r);
        }

        const avgDailyRet = returns.reduce((a, b) => a + b, 0) / (returns.length || 1);
        const stdDev = Math.sqrt(returns.map(x => Math.pow(x - avgDailyRet, 2)).reduce((a, b) => a + b, 0) / (returns.length || 1));
        const annualRiskFree = 0.05; // 5% risk free
        const dailyRiskFree = Math.pow(1 + annualRiskFree, 1 / 252) - 1;

        // Annualized Sharpe
        const sharpeRatio = stdDev === 0 ? 0 : ((avgDailyRet - dailyRiskFree) / stdDev) * Math.sqrt(252);

        // Sortino (Downside Deviation)
        const downsideReturns = returns.filter(r => r < 0);
        const downsideStdDev = Math.sqrt(downsideReturns.map(x => Math.pow(x, 2)).reduce((a, b) => a + b, 0) / (returns.length || 1));
        const sortinoRatio = downsideStdDev === 0 ? 0 : ((avgDailyRet - dailyRiskFree) / downsideStdDev) * Math.sqrt(252);

        // Trade Stats
        const wins = trades.filter(t => (t.pnl || 0) > 0);
        const losses = trades.filter(t => (t.pnl || 0) <= 0);
        const winRate = trades.length > 0 ? (wins.length / trades.length) * 100 : 0;
        const avgWin = wins.length > 0 ? wins.reduce((a, b) => a + (b.pnl || 0), 0) / wins.length : 0;
        const avgLoss = losses.length > 0 ? losses.reduce((a, b) => a + (b.pnl || 0), 0) / losses.length : 0;
        const profitFactor = Math.abs(avgLoss) === 0 ? (avgWin > 0 ? 100 : 0) : (wins.reduce((a, b) => a + (b.pnl || 0), 0) / Math.abs(losses.reduce((a, b) => a + (b.pnl || 0), 0)));

        return {
            totalReturn,
            totalReturnPercent,
            cagr,
            winRate,
            profitFactor,
            maxDrawdown,
            maxDrawdownPercent,
            sharpeRatio,
            sortinoRatio,
            volatility: stdDev * Math.sqrt(252) * 100, // Annualized Volatility %
            averageTrade: trades.length > 0 ? totalReturn / trades.length : 0,
            averageWin: avgWin,
            averageLoss: avgLoss,
            bestTrade: Math.max(...trades.map(t => t.pnl || 0), 0),
            worstTrade: Math.min(...trades.map(t => t.pnl || 0), 0),
            tradesPerMonth: trades.length / (months(days) || 1)
        };
    }

    // ============ INSTITUTIONAL FEATURES ============

    public static runMonteCarlo(
        initialValue: number,
        mu: number, // Daily expected return (mean)
        sigma: number, // Daily volatility (std dev)
        days: number = 252,
        simulations: number = 1000
    ) {
        const paths: number[][] = [];

        for (let s = 0; s < simulations; s++) {
            const path: number[] = [initialValue];
            let currentEquity = initialValue;

            for (let t = 0; t < days; t++) {
                // Geometric Brownian Motion: dS = S * (mu*dt + sigma*dW)
                // Discrete: S_t = S_{t-1} * exp((mu - 0.5*sigma^2)*dt + sigma*epsilon)
                // Using simple approximation for now: S_t = S_{t-1} * (1 + mu + sigma*Z)

                // Box-Muller transform for normal distribution
                let u = 0, v = 0;
                while (u === 0) u = Math.random();
                while (v === 0) v = Math.random();
                const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);

                const ret = mu + sigma * z;
                currentEquity *= (1 + ret);
                path.push(currentEquity);
            }
            paths.push(path);
        }

        // Calculate percentiles
        const finalValues = paths.map(p => p[p.length - 1]).sort((a, b) => a - b);
        const p05 = finalValues[Math.floor(simulations * 0.05)];
        const p25 = finalValues[Math.floor(simulations * 0.25)];
        const p50 = finalValues[Math.floor(simulations * 0.50)];
        const p75 = finalValues[Math.floor(simulations * 0.75)];
        const p95 = finalValues[Math.floor(simulations * 0.95)];

        return { paths: paths.slice(0, 50), p05, p25, p50, p75, p95 }; // Return only 50 paths for viz
    }

    public static runStressTest(portfolioValue: number, portfolioBeta: number) {
        const scenarios = [
            { name: '2008 Financial Crisis', shock: -0.50, description: 'Global banking collapse equivalent' },
            { name: 'Dotcom Bubble Burst', shock: -0.78, description: 'Tech sector collapse (Nasdaq)' },
            { name: 'Covid-19 Crash', shock: -0.34, description: 'Pandemic induced sell-off' },
            { name: 'Inflation Spike', shock: -0.20, description: 'Rapid rate hikes (Bond yield shock)' },
            { name: 'Oil Price Shock', shock: -0.15, description: 'Energy cost surge' }
        ];

        return scenarios.map(s => {
            // Apply beta adjustment: If market falls X%, Portfolio falls X% * Beta
            // Simple linear model approximation
            const portfolioImpact = s.shock * portfolioBeta;
            const projectedValue = portfolioValue * (1 + portfolioImpact);
            const pnl = projectedValue - portfolioValue;

            return {
                ...s,
                portfolioImpact: portfolioImpact * 100,
                projectedValue,
                pnl
            };
        });
    }

    private static getEmptyMetrics() {
        return {
            totalReturn: 0, totalReturnPercent: 0, cagr: 0, winRate: 0, profitFactor: 0,
            maxDrawdown: 0, maxDrawdownPercent: 0, sharpeRatio: 0, sortinoRatio: 0, volatility: 0,
            averageTrade: 0, averageWin: 0, averageLoss: 0, bestTrade: 0, worstTrade: 0, tradesPerMonth: 0
        };
    }
}

function months(days: number) {
    return days / 30.44;
}
