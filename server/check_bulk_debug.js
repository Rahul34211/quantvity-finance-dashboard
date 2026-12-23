const http = require('http');

function checkStocks() {
    return new Promise((resolve) => {
        http.get('http://localhost:3001/api/stocks?symbols=RELIANCE', (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    console.log('Bulk API Response for RELIANCE:');
                    console.log(JSON.stringify(json, null, 2));
                    resolve();
                } catch (e) {
                    console.error('Failed to parse response:', data);
                    resolve();
                }
            });
        }).on('error', (e) => {
            console.error('API Error:', e.message);
            resolve();
        });
    });
}

checkStocks();
