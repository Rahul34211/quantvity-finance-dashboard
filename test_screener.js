const http = require('http');

function testScreener() {
    console.log('Testing /api/screener endpoint...');

    http.get('http://localhost:3001/api/screener?limit=5', (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
            try {
                const json = JSON.parse(data);
                console.log(`Received ${json.results.length} stocks.`);

                if (json.results.length > 0) {
                    const sample = json.results[0];
                    console.log('Sample Stock:', sample.symbol);
                    console.log('Analyst Rating:', sample.analystRating || 'MISSING');
                    console.log('Public Sentiment:', sample.publicSentiment || 'MISSING');

                    if (sample.analystRating && sample.publicSentiment) {
                        console.log('SUCCESS: New fields are present.');
                    } else {
                        console.log('FAILURE: New fields missing.');
                    }
                }
            } catch (e) {
                console.error('Failed to parse response:', e.message);
            }
        });
    }).on('error', (e) => {
        console.error('Request failed:', e.message);
    });
}

testScreener();
