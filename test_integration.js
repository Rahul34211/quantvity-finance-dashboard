const axios = require('axios');

const BASE_URL = 'http://localhost:3001';

async function runTests() {
    console.log('🚀 Starting Antigravity System Integration Tests...');
    let passed = 0;
    let total = 8; // Increased from 5 to 8

    try {
        // 1. Health Check (with Retry)
        process.stdout.write('🧪 Testing: Health Check                            ... ');
        let health;
        for (let i = 0; i < 5; i++) {
            try {
                health = await axios.get(`${BASE_URL}/api/health`);
                if (health.data.status.toLowerCase() === 'ok') break;
            } catch (e) {
                if (i === 4) throw e;
                await new Promise(r => setTimeout(r, 1000));
            }
        }

        if (health && health.data.status.toLowerCase() === 'ok') {
            console.log('✅ PASSED');
            passed++;
        } else throw new Error('Health check failed');

        // 2. Real-time Price Scraper
        process.stdout.write('🧪 Testing: Real-time Price Scraper (RELIANCE)      ... ');
        const price = await axios.get(`${BASE_URL}/api/stock/RELIANCE`);
        if (price.data.regularMarketPrice > 0) {
            console.log(`   [Data] Price: ${price.data.regularMarketPrice}, Source: ${price.data.source}`);
            console.log('✅ PASSED');
            passed++;
        } else throw new Error('Price scraper failed');

        // 3. Institutional Strategy
        process.stdout.write('🧪 Testing: Institutional Strategy (Buffett on TCS) ... ');
        const strategy = await axios.get(`${BASE_URL}/api/strategy/buffett/TCS`);
        if (strategy.data.analysis && strategy.data.analysis.score > 0) {
            console.log(`   [Data] Strategy: ${strategy.data.analysis.strategy}, Score: ${strategy.data.analysis.score}`);
            console.log('✅ PASSED');
            passed++;
        } else throw new Error('Strategy engine failed');

        // 4. Stock Universe Search
        process.stdout.write('🧪 Testing: Stock Universe Search (HDFC)            ... ');
        const search = await axios.get(`${BASE_URL}/api/stock-universe/search?q=HDFC`);
        if (search.data.results && search.data.results.length > 0) {
            console.log(`   [Data] Found ${search.data.results.length} matches for HDFC`);
            console.log('✅ PASSED');
            passed++;
        } else throw new Error('Search failed');

        // 5. Master Analysis Flow
        process.stdout.write('🧪 Testing: Master Analysis Flow (INFY)             ... ');
        const master = await axios.get(`${BASE_URL}/api/master-analysis/INFY`);
        if (master.data.consensus && master.data.consensus.masterScore > 0) {
            console.log(`   [Data] Master Score: ${master.data.consensus.masterScore}`);
            console.log('✅ PASSED');
            passed++;
        } else throw new Error('Master analysis failed');

        // 6. Master Predictions (Powered by QuantEngine)
        process.stdout.write('🧪 Testing: Master Predictions (QuantEngine)        ... ');
        const predictions = await axios.get(`${BASE_URL}/api/predictions?limit=5`);
        if (predictions.data.data && predictions.data.data.length > 0) {
            const first = predictions.data.data[0];
            console.log(`   [Data] Forecast for ${first.symbol}: ${first.signal} (Conf: ${first.confidence})`);
            console.log('✅ PASSED');
            passed++;
        } else throw new Error('Predictions API returned empty data');

        // 7. Backtest Engine (Powered by BacktestEngine)
        process.stdout.write('🧪 Testing: Backtest Engine (Buffett on INFY)       ... ');
        const backtest = await axios.get(`${BASE_URL}/api/backtest/INFY?strategy=buffett&range=2y`);
        if (backtest.data.metrics && backtest.data.metrics.sharpeRatio) {
            console.log(`   [Data] Sharpe: ${backtest.data.metrics.sharpeRatio}, Return: ${backtest.data.metrics.totalReturn}%`);
            console.log('✅ PASSED');
            passed++;
        } else throw new Error('Backtest API failed');

        // 8. Intelligence Hub Strategies
        process.stdout.write('🧪 Testing: Intelligence Hub Recommendations        ... ');
        const recs = await axios.get(`${BASE_URL}/api/strategies/all-recommendations`);
        if (recs.data.strategies && recs.data.strategies.momentum.picks.length >= 0) {
            // Might be empty if no strong signals, but structure should exist
            const count = recs.data.strategies.momentum.picks.length;
            console.log(`   [Data] Momentum Picks: ${count}`);
            console.log('✅ PASSED');
            passed++;
        } else throw new Error('Recommendations API failed');


        console.log(`\n📊 Test Results: ${passed}/${total} passed.`);
        if (passed === total) {
            console.log('\n🌟 SYSTEM STATUS: STABLE / BETA READY');
            console.log('✅ All Systems Green!');
        } else {
            console.log('\n⚠️ SYSTEM STATUS: UNSTABLE');
            process.exit(1);
        }

    } catch (error) {
        console.log('❌ FAILED');
        console.error(`   Error: ${error.message}`);
        if (error.response) console.error(`   Response: ${JSON.stringify(error.response.data)}`);
        console.log('\n❌ Integration Tests Failed! Please check server/index.js logs.');
        process.exit(1);
    }
}

runTests();
