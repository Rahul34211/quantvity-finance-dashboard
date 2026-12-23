const YahooFinance = require('yahoo-finance2').default;

async function testHistory() {
    try {
        const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });
        const symbol = 'RELIANCE.NS';
        const queryOptions = {
            period1: '2025-01-01',
            period2: new Date().toISOString().split('T')[0],
            interval: '1d'
        };

        console.log(`Fetching history for ${symbol}...`);
        const result = await yahooFinance.historical(symbol, queryOptions);
        console.log('Success:', result.length, 'records');
    } catch (error) {
        console.error('FAILED:', error.message);
        console.error('Full Error:', error);
    }
}

testHistory();
