const http = require('http');

function testCrypto() {
    console.log('Testing /api/crypto endpoint...');

    http.get('http://localhost:3001/api/crypto', (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
            try {
                const json = JSON.parse(data);
                console.log(`Received ${json.length} crypto items.`);
                console.log('Symbols:', json.map(c => c.symbol).join(', '));

                if (json.length >= 28) {
                    console.log('SUCCESS: All 28 cryptos returned.');
                } else {
                    console.log(`FAILURE: Only ${json.length} cryptos returned. Expected ~28.`);
                }
            } catch (e) {
                console.error('Failed to parse response:', e.message);
            }
        });
    }).on('error', (e) => {
        console.error('Request failed:', e.message);
    });
}

testCrypto();
