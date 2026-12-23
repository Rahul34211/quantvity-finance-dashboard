const axios = require('axios');

async function runBetaTest() {
    console.log('🚀 Starting Antigravity Finance Dashboard Beta Test\n');
    const API_BASE = 'http://localhost:3001/api';
    const TEST_SYMBOL = 'SBIN';

    const endpoints = [
        { name: 'Health Check', url: '/health' },
        { name: 'Screener Basic', url: '/screener?limit=5' },
        { name: 'Screener Filtered', url: '/screener?sector=Banking&limit=5' },
        { name: 'Stock Detail', url: `/stock/${TEST_SYMBOL}` },
        { name: 'Historical Data', url: `/stock/${TEST_SYMBOL}/history` },
        { name: 'Fundamentals', url: `/fundamentals/${TEST_SYMBOL}` },
        { name: 'Smart Money (FII)', url: '/smart-money/fii-dii' },
        { name: 'Market News', url: '/news' },
        { name: 'Analysis (Full)', url: `/analyze/${TEST_SYMBOL}` },
        { name: 'Pre-Market', url: '/pre-market' },
        { name: 'Predictions Table', url: '/predictions' },
        { name: 'Sectors List', url: '/screener' }, // sectors are returned in screener response
        { name: 'IPOs', url: '/ipo/active' },
        { name: 'Economic Calendar', url: '/macro/calendar' }
    ];

    let passedCount = 0;
    let failedCount = 0;

    for (const ep of endpoints) {
        process.stdout.write(`Testing ${ep.name}... `);
        try {
            const start = Date.now();
            const res = await axios.get(`${API_BASE}${ep.url}`, { timeout: 15000 });
            const duration = Date.now() - start;

            if (res.status === 200) {
                console.log(`✅ Passed (${duration}ms)`);
                passedCount++;
            } else {
                console.log(`⚠️ Warning: Status ${res.status}`);
                failedCount++;
            }
        } catch (error) {
            console.log(`❌ Failed: ${error.message}`);
            failedCount++;
        }
    }

    console.log(`\n📊 Test Summary: ${passedCount} Passed, ${failedCount} Failed.`);
    if (failedCount > 0) {
        process.exit(1);
    }
}

runBetaTest();
