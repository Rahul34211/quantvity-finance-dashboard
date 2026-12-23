const http = require('http');

function checkPrice() {
    return new Promise((resolve) => {
        http.get('http://localhost:3001/api/stock/RELIANCE', (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    console.log('API Response for RELIANCE:');
                    const json = JSON.parse(data);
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

checkPrice();
