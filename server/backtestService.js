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
            console.warn(`[Backtest] Data fetch failed for ${symbol}: ${dataError.message}. Proceeding to fallback.`);
        }

        // Fail closed: synthetic prices must never be presented as a real stock backtest.
        quotes = (quotes || [])
            .filter(q => q && q.date && Number.isFinite(q.close) && q.close > 0)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        // BacktestEngine needs a 200-bar warm-up plus a meaningful evaluation window.
        if (quotes.length < 250) {
            throw new Error(
                `Insufficient real historical data for ${symbol}: received ${quotes.length} valid daily bars; at least 250 are required. No synthetic backtest was generated.`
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
        const benchmarkReturn = quotes.length > 0
            ? ((quotes[quotes.length - 1].close - quotes[0].close) / quotes[0].close) * 100
            : 0;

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
            simulated: false
        };

    } catch (error) {
        console.error(`Backtest Critical Failure for ${symbol}:`, error.message);
        throw error;
    }
}

module.exports = { runBacktest };
