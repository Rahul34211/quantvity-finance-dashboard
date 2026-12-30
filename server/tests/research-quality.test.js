const test = require('node:test');
const assert = require('node:assert/strict');

const { generateDeepReport } = require('../services/reportGenerator');
const { QuantEngine } = require('../services/quantEngine');
const { BacktestEngine } = require('../services/backtestEngine');
const { generateValuation, generate5YearAnalysis } = require('../screenerService');

test('deep research does not invent a score or target when metrics are missing', () => {
    const report = generateDeepReport({ ratios: {} }, { symbol: 'TEST' });
    assert.equal(report.company, 'TEST');
    assert.equal(report.verdict, 'INSUFFICIENT DATA');
    assert.equal(report.score, 'N/A');
    assert.equal(report.targetPrice, 'N/A');
    assert.ok(report.parameters.every(parameter => parameter.score === null));
});

test('valuation screen fails closed when required ratios are missing', () => {
    const valuation = generateValuation({ ratios: {} });
    assert.equal(valuation.overallRating, 'INSUFFICIENT DATA');
    assert.equal(valuation.modelScore, null);
    assert.equal(valuation.forwardTarget, null);
    assert.equal(valuation.riskReward, null);
});

test('quarterly growth analysis rejects null financial values', () => {
    const analysis = generate5YearAnalysis({
        quarters: Array.from({ length: 12 }, () => ({ revenue: null, netProfit: null }))
    });
    assert.equal(analysis.verdict, 'INSUFFICIENT DATA');
    assert.equal(analysis.modelScore, null);
    assert.equal(analysis.quarters.length, 0);
});

test('quant engine rejects fewer than 210 aligned OHLCV bars', () => {
    const engine = new QuantEngine([], [], [], []);
    assert.throws(() => engine.runAnalysis(), /210 valid bars/i);
});

test('quant engine returns a bounded technical score for valid OHLCV input', () => {
    const closes = Array.from({ length: 260 }, (_, i) => 100 + i * 0.12 + Math.sin(i / 5));
    const highs = closes.map(close => close + 1.2);
    const lows = closes.map(close => close - 1.1);
    const volumes = closes.map((_, i) => 100000 + (i % 13) * 2500);
    const result = new QuantEngine(closes, highs, lows, volumes).runAnalysis();

    assert.ok(Number.isFinite(result.score));
    assert.ok(result.score >= 0 && result.score <= 100);
    assert.equal(result.strategies.length, 4);
    assert.match(result.summary, /not a probability of profit/i);
});

test('backtest signals execute on the following session, not the signal bar close', () => {
    const history = Array.from({ length: 410 }, (_, i) => {
        const close = 100 + i * 0.08 + Math.sin(i / 9);
        const open = close - 0.15;
        return {
            date: new Date(Date.UTC(2024, 0, 1 + i)).toISOString(),
            open,
            high: close + 0.7,
            low: open - 0.7,
            close
        };
    });
    const engine = new BacktestEngine(history);
    engine.getSignal = () => 'BUY';

    const result = engine.run({
        initialCapital: 100000,
        strategyId: 'test',
        commissionPercent: 0.1,
        slippagePercent: 0.05
    });

    assert.equal(result.executionModel, 'SIGNAL_AFTER_CLOSE_EXECUTE_NEXT_SESSION_OPEN');
    assert.equal(result.trades.length, 1);
    assert.equal(
        new Date(result.trades[0].entryDate).toISOString(),
        new Date(history[201].date).toISOString()
    );
    assert.notEqual(
        new Date(result.trades[0].entryDate).toISOString(),
        new Date(history[200].date).toISOString()
    );

    const trade = result.trades[0];
    const entryCommission = trade.entryPrice * trade.quantity * 0.001;
    const exitCommission = trade.exitPrice * trade.quantity * 0.001;
    const grossPnl = (trade.exitPrice - trade.entryPrice) * trade.quantity;
    assert.ok(Math.abs(trade.pnl - (grossPnl - entryCommission - exitCommission)) < 0.01);
});
