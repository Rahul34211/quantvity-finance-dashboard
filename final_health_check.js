const http = require('http');

const endpoints = [
    '/api/health',
    '/api/stock-universe/search?q=TCS',
    '/api/crypto',
    '/api/alerts'
];

async function checkEndpoint(path) {
    return new Promise((resolve) => {
        http.get('http://localhost:3001' + path, (res) => {
            resolve({ path, status: res.statusCode });
        }).on('error', () => {
            resolve({ path, status: 'ERROR' });
        });
    });
}

async function runChecks() {
    console.log("Running Final Health Checks...");

    // Allow server a moment if it just restarted (though we didn't restart it explicitly)
    for (const endpoint of endpoints) {
        const result = await checkEndpoint(endpoint);
        console.log(`[${result.status === 200 ? 'PASS' : 'FAIL'}] ${result.path} - Status: ${result.status}`);
    }
}

runChecks();
