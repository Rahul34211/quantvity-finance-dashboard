const {
    RSI, MACD, SMA, EMA, BollingerBands, ADX
} = require('technicalindicators');

class BacktestEngine {
    constructor(history) {
        // Ensure chronological order (oldest first)
        this.history = history.slice().sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        this.closes = this.history.map(d => d.close ?? d.Close);
        this.opens = this.history.map(d => d.open ?? d.Open ?? d.close ?? d.Close);
        this.highs = this.history.map(d => d.high ?? d.High);
        this.lows = this.history.map(d => d.low ?? d.Low);
        this.dates = this.history.map(d => d.date ?? d.Date);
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
        const {
            initialCapital,
            strategyId,
            commissionPercent = 0,
            slippagePercent = 0
        } = config || {};

        if (!Number.isFinite(initialCapital) || initialCapital <= 0) {
            throw new Error('Initial capital must be a positive finite number.');
        }
        if (!Number.isFinite(commissionPercent) || commissionPercent < 0 ||
            !Number.isFinite(slippagePercent) || slippagePercent < 0 || slippagePercent >= 100) {
            throw new Error('Commission and slippage must be valid non-negative percentages.');
        }
        if (this.closes.length < 202) {
            throw new Error('At least 202 historical daily bars are required for the 200-day indicator warm-up.');
        }

        const validHistory = this.history.every((bar, index) => {
            const open = Number(this.opens[index]);
            const high = Number(this.highs[index]);
            const low = Number(this.lows[index]);
            const close = Number(this.closes[index]);
            const date = new Date(this.dates[index]).getTime();
            return Number.isFinite(date) && Number.isFinite(open) && open > 0 &&
                Number.isFinite(high) && Number.isFinite(low) && Number.isFinite(close) &&
                close > 0 && high >= Math.max(open, close) && low <= Math.min(open, close);
        });
        if (!validHistory) throw new Error('Historical OHLC data contains invalid or missing observations.');

        const indicators = this.calculateIndicators();
        let cash = initialCapital;
        let equity = initialCapital;
        let position = null;
        const trades = [];
        const equityCurve = [];
        const logs = [];
        const startIndex = 200;

        // Signal is calculated after session i has closed. Entry/exit is executed
        // at the next session's open (with slippage), avoiding same-bar look-ahead.
        for (let signalIndex = startIndex; signalIndex < this.closes.length - 1; signalIndex++) {
            const executionIndex = signalIndex + 1;
            const signal = this.getSignal(strategyId, signalIndex, indicators);
            const executionOpen = this.opens[executionIndex];
            const executionDate = this.dates[executionIndex];
            const executionPrice = Number(executionOpen);

            if (!Number.isFinite(executionPrice) || executionPrice <= 0) continue;

            if (position && position.type === 'LONG' &&
                (signal === 'SELL' || signal === 'STRONG_SELL')) {
                const exitPrice = executionPrice * (1 - slippagePercent / 100);
                const commission = (exitPrice * position.quantity) * (commissionPercent / 100);
                const grossPnl = (exitPrice - position.entryPrice) * position.quantity;
                const netPnl = grossPnl - commission - (position.entryCommission || 0);

                cash += (exitPrice * position.quantity) - commission;
                trades.push({
                    entryDate: position.entryDate,
                    exitDate: executionDate,
                    type: position.type,
                    entryPrice: position.entryPrice,
                    exitPrice,
                    quantity: position.quantity,
                    pnl: netPnl,
                    pnlPercent: (netPnl / (position.entryPrice * position.quantity)) * 100,
                    reason: 'Signal Reversal (next-session open)',
                    holdingPeriodDays: executionIndex - position.entryIndex
                });
                logs.push({ date: executionDate, action: 'SELL', price: exitPrice, reason: signal });
                position = null;
            }

            if (!position && (signal === 'BUY' || signal === 'STRONG_BUY')) {
                const entryPrice = executionPrice * (1 + slippagePercent / 100);
                const amountToInvest = cash * 0.95;
                const quantity = Math.floor(amountToInvest / entryPrice);

                if (quantity > 0) {
                    const commission = (entryPrice * quantity) * (commissionPercent / 100);
                    const totalCost = (entryPrice * quantity) + commission;
                    if (totalCost <= cash) {
                        cash -= totalCost;
                        position = {
                            type: 'LONG',
                            quantity,
                            entryPrice,
                            entryCommission: commission,
                            entryDate: executionDate,
                            entryIndex: executionIndex
                        };
                        logs.push({ date: executionDate, action: 'BUY', price: entryPrice, reason: signal });
                    }
                }
            }

            // Mark holdings to this execution session's close, not its open.
            equity = cash + (position ? position.quantity * this.closes[executionIndex] : 0);
            equityCurve.push({ date: executionDate, equity, value: equity });
        }

        // Liquidate any remaining position at the final observed close and include
        // the exit costs in the final equity point and trade record.
        if (position) {
            const finalIndex = this.closes.length - 1;
            const finalClose = this.closes[finalIndex];
            const exitPrice = finalClose * (1 - slippagePercent / 100);
            const commission = (exitPrice * position.quantity) * (commissionPercent / 100);
            const netPnl = ((exitPrice - position.entryPrice) * position.quantity) -
                commission - (position.entryCommission || 0);
            cash += (exitPrice * position.quantity) - commission;
            trades.push({
                entryDate: position.entryDate,
                exitDate: this.dates[finalIndex],
                type: position.type,
                entryPrice: position.entryPrice,
                exitPrice,
                quantity: position.quantity,
                pnl: netPnl,
                pnlPercent: (netPnl / (position.entryPrice * position.quantity)) * 100,
                reason: 'Backtest End (final close)',
                holdingPeriodDays: finalIndex - position.entryIndex
            });
            logs.push({ date: this.dates[finalIndex], action: 'SELL', price: exitPrice, reason: 'Backtest End' });
            equity = cash;
            if (equityCurve.length > 0) {
                equityCurve[equityCurve.length - 1] = {
                    date: this.dates[finalIndex],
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
            logs,
            executionModel: 'SIGNAL_AFTER_CLOSE_EXECUTE_NEXT_SESSION_OPEN',
            dataPoints: this.history.length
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
