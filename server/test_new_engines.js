const { QuantEngine } = require('./services/quantEngine');
const { BacktestEngine } = require('./services/backtestEngine');

function generateSyntheticData(days = 200) {
    const data = [];
    let price = 1000;
    const now = new Date();

    for (let i = days; i >= 0; i--) {
        const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
        // Random walk with momentum for testing
        const change = (Math.random() - 0.45) * 0.02; // Slight upward bias
        price = price * (1 + change);

        data.push({
            date: date.toISOString(),
            close: price,
            high: price * 1.01,
            low: price * 0.99,
            volume: 1000000 + Math.random() * 500000
        });
    }
    return data;
}

async function verifyEngines() {
    console.log('=== STARTING VERIFICATION (SYNTHETIC DATA) ===');

    try {
        const quotes = generateSyntheticData(730);
        console.log(`Generated ${quotes.length} data points.`);

        // 1. Verify QuantEngine
        console.log('\n--- Testing QuantEngine ---');
        const closes = quotes.map(q => q.close);
        const highs = quotes.map(q => q.high);
        const lows = quotes.map(q => q.low);
        const volumes = quotes.map(q => q.volume);

        const qEngine = new QuantEngine(closes, highs, lows, volumes);
        const analysis = qEngine.runAnalysis();

        console.log('Overall Signal:', analysis.overallSignal);
        console.log('Score:', analysis.score);
        console.log('Strategies:', analysis.strategies.map(s => `${s.name}: ${s.signal} (${s.confidence})`).join(', '));

        if (analysis.score >= 0 && analysis.score <= 100) {
            console.log('✅ QuantEngine PASS');
        } else {
            console.error('❌ QuantEngine FAILED (Invalid Score)');
        }

        // 2. Verify BacktestEngine
        console.log('\n--- Testing BacktestEngine ---');
        const bEngine = new BacktestEngine(quotes);
        const config = {
            symbol: 'SYNTHETIC',
            strategyId: 'momentum',
            initialCapital: 100000,
            periodDays: 730,
            commissionPercent: 0.1,
            slippagePercent: 0.05
        };

        const result = bEngine.run(config);
        const metrics = result.metrics;

        console.log('Total Return:', metrics.totalReturnPercent.toFixed(2) + '%');
        console.log('CAGR:', metrics.cagr.toFixed(2) + '%');
        console.log('Sharpe Ratio:', metrics.sharpeRatio.toFixed(2));
        console.log('Trades:', metrics.trades);

        if (metrics.trades >= 0 && !isNaN(metrics.totalReturnPercent)) {
            console.log('✅ BacktestEngine PASS');
        } else {
            console.error('❌ BacktestEngine FAILED');
        }

    } catch (error) {
        console.error('Verification Error:', error);
    }
    console.log('=== VERIFICATION COMPLETE ===');
}

verifyEngines();
