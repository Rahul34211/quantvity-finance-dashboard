const { runBacktest } = require('./server/backtestService');

async function test() {
    try {
        console.log("Testing runBacktest...");
        const result = await runBacktest('RELIANCE', 'quant', '2y');
        console.log("Backtest Success!");
        console.log("Metrics:", JSON.stringify(result.metrics, null, 2));
        console.log("Equity Curve Points:", result.equityCurve.length);
    } catch (e) {
        console.error("Backtest Failed:", e.message);
    }
}

test();
