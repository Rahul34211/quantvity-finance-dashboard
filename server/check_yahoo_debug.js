const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance();

async function checkYahoo() {
    try {
        const quote = await yahooFinance.quote('RELIANCE.NS');
        console.log('Yahoo Finance Quote for RELIANCE.NS:');
        console.log(JSON.stringify(quote, null, 2));
    } catch (e) {
        console.error('Yahoo Error:', e.message);
    }
}

checkYahoo();
