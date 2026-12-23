const yahooFinance = require('yahoo-finance2').default; // Ensure default export if needed
const https = require('https');

async function testYahoo() {
    console.log('Testing Yahoo Finance...');
    try {
        const quote = await yahooFinance.quote('BTC-USD');
        console.log('Yahoo Success:', quote.regularMarketPrice);
    } catch (e) {
        console.error('Yahoo Failed:', e.message);
    }
}

async function testCoinGecko() {
    console.log('Testing CoinGecko...');
    const url = 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd';
    const options = {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
    };

    return new Promise((resolve) => {
        https.get(url, options, (res) => {
            let data = '';
            res.on('data', c => data += c);
            res.on('end', () => {
                console.log('CoinGecko Status:', res.statusCode);
                console.log('CoinGecko Data:', data);
                resolve();
            });
        }).on('error', e => {
            console.error('CoinGecko Network Error:', e.message);
            resolve();
        });
    });
}

(async () => {
    await testYahoo();
    await testCoinGecko();
})();
