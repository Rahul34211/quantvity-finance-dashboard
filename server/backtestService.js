/**
 * Backtest Service - Historical Strategy Validation
 * Simulates legendary investor strategies on historical data
 */

const { BacktestEngine } = require('./services/backtestEngine');
const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

/**
 * Utility for Stock Symbol Mapping
 */
function mapSymbol(symbol) {
    if (!symbol) return '';
    symbol = symbol.toUpperCase();
    if (symbol.endsWith('.NS') || symbol.endsWith('.BO')) return symbol;
    return `${symbol}.NS`;
}

/**
 * Runs a backtest for a specific symbol and strategy
 * @param {string} symbol - Stock symbol
 * @param {string} strategyType - Strategy to test
 * @param {string} range - Historical data range (e.g., '2y', '5y')
 */
async function runBacktest(symbol, strategyType, range = '2y') {
    let quotes = [];
    const mappedSymbol = mapSymbol(symbol);

    console.log(`[Backtest] Starting ${strategyType} test for ${mappedSymbol} over ${range}`);

    try {
        // 1. Fetch historical data with broad error handling
        try {
            const period1 = new Date();
            const years = range === '5y' ? 5 : 2;
            period1.setFullYear(period1.getFullYear() - years);

            const historicalData = await yahooFinance.chart(mappedSymbol, {
                period1: period1,
                interval: '1d'
            });

            if (historicalData && historicalData.quotes) {
                quotes = historicalData.quotes.filter(q => q && q.close != null && q.date != null);
            }
        } catch (dataError) {
            console.warn(`[Backtest] Data fetch failed for ${symbol}: ${dataError.message}. No synthetic fallback will be used.`);
        }

        // Fail closed: synthetic prices must never be presented as a real stock backtest.
        quotes = (quotes || [])
            .filter(q => {
                if (!q || !q.date) return false;
                const open = Number(q.open ?? q.Open ?? q.close);
                const high = Number(q.high ?? q.High);
                const low = Number(q.low ?? q.Low);
                const close = Number(q.close ?? q.Close);
                const date = new Date(q.date).getTime();
                return Number.isFinite(date) && Number.isFinite(open) && open > 0 &&
                    Number.isFinite(high) && Number.isFinite(low) &&
                    Number.isFinite(close) && close > 0 &&
                    high >= Math.max(open, close) && low <= Math.min(open, close);
            })
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        // A signal uses bar 200 and first executes at bar 201 open. Require at
        // least 200 actual evaluation sessions after that first execution.
        if (quotes.length < 401) {
            throw new Error(
                `Insufficient real OHLC history for ${symbol}: received ${quotes.length} valid daily bars; at least 401 are required (200-bar warm-up plus 200 evaluation sessions plus next-session execution).`
            );
        }

        // 2. Instantiate and Run Backtest Engine
        const engine = new BacktestEngine(quotes);

        const config = {
            symbol,
            strategyId: strategyType,
            initialCapital: 100000,
            periodDays: 365 * 2, // Approx
            commissionPercent: 0.1,
            slippagePercent: 0.05
        };

        const result = engine.run(config);

        // 3. Add benchmark
        // Compare with buy-and-hold over the same evaluation window used by
        // the strategy (the first 200 bars are indicator warm-up, not trading).
        const evaluationStartIndex = 201;
        const evaluationStartPrice = quotes[evaluationStartIndex].open ?? quotes[evaluationStartIndex].Open ?? quotes[evaluationStartIndex].close;
        const evaluationEndPrice = quotes[quotes.length - 1].close;
        const benchmarkReturn = ((evaluationEndPrice - evaluationStartPrice) / evaluationStartPrice) * 100;

        result.metrics.alpha = (result.metrics.totalReturnPercent - benchmarkReturn).toFixed(2);
        result.benchmarkReturn = benchmarkReturn.toFixed(2);

        return {
            symbol,
            strategy: strategyType.toUpperCase(),
            period: range,
            metrics: {
                totalReturn: result.metrics.totalReturnPercent.toFixed(2),
                cagr: result.metrics.cagr.toFixed(2),
                maxDrawdown: result.metrics.maxDrawdownPercent.toFixed(2),
                winRate: result.metrics.winRate.toFixed(1),
                trades: result.metrics.trades,
                alpha: result.metrics.alpha,
                sharpeRatio: result.metrics.sharpeRatio.toFixed(2),
                profitFactor: result.metrics.profitFactor.toFixed(2)
            },
            equityCurve: result.equityCurve,
            benchmarkReturn: benchmarkReturn.toFixed(2),
            dataSource: 'YAHOO_FINANCE_HISTORICAL',
            dataPoints: quotes.length,
            evaluationBars: quotes.length - 201,
            evaluationStartDate: quotes[201].date,
            evaluationEndDate: quotes[quotes.length - 1].date,
            executionModel: result.executionModel,
            simulated: false
        };

    } catch (error) {
        console.error(`Backtest Critical Failure for ${symbol}:`, error.message);
        throw error;
    }
}

module.exports = { runBacktest };
