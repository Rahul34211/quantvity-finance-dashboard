const http = require('http');

function checkScreener() {
    return new Promise((resolve) => {
        http.get('http://localhost:3001/api/screener?limit=100', (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    const reliance = json.results.find(s => s.symbol === 'RELIANCE');
                    console.log('Screener Data for RELIANCE:');
                    console.log(JSON.stringify(reliance, null, 2));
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

checkScreener();
