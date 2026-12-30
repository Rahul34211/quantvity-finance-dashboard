const {
    RSI, MACD, SMA, EMA, BollingerBands, ADX
} = require('technicalindicators');

class BacktestEngine {
    constructor(history) {
        // Ensure chronological order (oldest first)
        this.history = history.slice().sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        this.closes = this.history.map(d => d.close || d.Close);
        this.highs = this.history.map(d => d.high || d.High);
        this.lows = this.history.map(d => d.low || d.Low);
        this.dates = this.history.map(d => d.date || d.Date);
    }

    static calculateMetrics(equityCurve, trades, initialCapital) {
        if (equityCurve.length === 0) return BacktestEngine.getEmptyMetrics();

        const endEquity = equityCurve[equityCurve.length - 1].equity;
        const totalReturn = endEquity - initialCapital;
        const totalReturnPercent = (totalReturn / initialCapital) * 100;

        // CAGR
        const days = equityCurve.length; // assuming daily data
        const years = days / 252; // Trading days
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
            tradesPerMonth: trades.length / (days / 20 || 1), // Approx trading months
            trades: trades.length,
            alpha: 0 // Placeholder, requires benchmark
        };
    }

    static getEmptyMetrics() {
        return {
            totalReturn: 0, totalReturnPercent: 0, cagr: 0, winRate: 0, profitFactor: 0,
            maxDrawdown: 0, maxDrawdownPercent: 0, sharpeRatio: 0, sortinoRatio: 0, volatility: 0,
            averageTrade: 0, averageWin: 0, averageLoss: 0, bestTrade: 0, worstTrade: 0, tradesPerMonth: 0,
            trades: 0, alpha: 0
        };
    }

    run(config) {
        const { initialCapital, strategyId, commissionPercent, slippagePercent } = config;

        // 1. Pre-calculate Indicators
        const indicators = this.calculateIndicators();

        let cash = initialCapital;
        let equity = initialCapital;
        let position = null;

        const trades = [];
        const equityCurve = [];
        const logs = [];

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

                if (position.type === 'LONG') {
                    if (signal === 'SELL' || signal === 'STRONG_SELL') {
                        shouldExit = true;
                        exitReason = 'Signal Reversal';
                    }
                }

                if (shouldExit) {
                    const exitPrice = currentPrice * (1 - slippagePercent / 100); // Slippage on exit
                    const commission = (exitPrice * position.quantity) * (commissionPercent / 100);

                    const grossPnl = (exitPrice - position.entryPrice) * position.quantity;
                    const netPnl = grossPnl - commission - (position.entryCommission || 0);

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
                        holdingPeriodDays: i - position.entryIndex
                    });

                    position = null;
                }
            }

            // Entry Logic
            if (!position) {
                if (signal === 'BUY' || signal === 'STRONG_BUY') {
                    // Calculate sizing (e.g., 95% of available cash)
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
                            entryCommission: commission,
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
            equityCurve.push({ date: currentDate, equity, value: equity }); // 'value' for frontend compat
        }

        // Close final position
        if (position) {
            const i = this.closes.length - 1;
            const currentPrice = this.closes[i];
            const exitPrice = currentPrice * (1 - slippagePercent / 100);
            const commission = (exitPrice * position.quantity) * (commissionPercent / 100);
            const netPnl = ((exitPrice - position.entryPrice) * position.quantity) - commission - (position.entryCommission || 0);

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
            equity = cash;
            if (equityCurve.length > 0) {
                equityCurve[equityCurve.length - 1] = {
                    date: this.dates[i],
                    equity,
                    value: equity
                };
            }
        }

        return {
            config,
            trades,
            metrics: BacktestEngine.calculateMetrics(equityCurve, trades, initialCapital),
            equityCurve,
            logs
        };
    }

    calculateIndicators() {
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

    getSignal(strategyId, index, indicators) {
        // STRATEGY 1: SMA Crossover (Golden Cross)
        if (strategyId === 'sma_crossover' || strategyId === 'GOLDEN_CROSS') {
            const sma20 = indicators.sma20;
            const sma50 = indicators.sma50;
            // SMA20 offset = 19, SMA50 offset = 49

            const idx20 = index - 19;
            const idx50 = index - 49;

            if (idx50 < 1) return 'HOLD';

            const curr20 = sma20[idx20];
            const prev20 = sma20[idx20 - 1];
            const curr50 = sma50[idx50];
            const prev50 = sma50[idx50 - 1];

            if (prev20 <= prev50 && curr20 > curr50) return 'BUY';
            if (prev20 >= prev50 && curr20 < curr50) return 'SELL';
        }

        // STRATEGY 2: RSI Mean Reversion
        if (strategyId === 'rsi_oversold' || strategyId === 'RSI_REVERSION') {
            const rsi = indicators.rsi; // offset 13
            const idx = index - 13;
            if (idx < 1) return 'HOLD';

            const curr = rsi[idx];
            const prev = rsi[idx - 1];

            if (prev < 30 && curr >= 30) return 'BUY';
            if (prev > 70 && curr <= 70) return 'SELL';
        }

        // STRATEGY 3: Momentum (ROC/Price)
        if (strategyId === 'momentum' || strategyId === 'MOMENTUM') {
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

        // STRATEGY 4: Warren Buffett (Value Proxy - customized for tech indicators)
        if (strategyId === 'buffett' || strategyId === 'VALUE') {
            // Buy on dips in uptrend
            const sma200 = indicators.sma200;
            const idx200 = index - 199;

            if (idx200 < 0) return 'HOLD';

            const curr200 = sma200[idx200];
            const price = this.closes[index];

            // If price above 200 SMA (Long term uptrend) AND RSI < 35 (Short term dip)
            const rsi = indicators.rsi;
            const idxRsi = index - 13;
            const currRsi = rsi[idxRsi];

            if (price > curr200 && currRsi < 40) return 'BUY';
            if (price < curr200) return 'SELL'; // Exit if trend breaks
        }

        return 'HOLD';
    }
}

module.exports = { BacktestEngine };
