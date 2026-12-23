const axios = require('axios');

async function testScreener() {
    console.log('🔍 Testing Screener API...');
    try {
        // Test 1: Basic fetch
        const res = await axios.get('http://localhost:3001/api/screener?limit=10');
        console.log(`✅ Basic fetch successful. Total results: ${res.data.total}`);

        if (res.data.results && res.data.results.length > 0) {
            const firstStock = res.data.results[0];
            console.log('Sample Stock Data:', JSON.stringify(firstStock, null, 2));

            // Check for potential crashers
            const missingFields = [];
            if (firstStock.price === undefined) missingFields.push('price');
            if (firstStock.marketCap === undefined) missingFields.push('marketCap');
            if (firstStock.symbol === undefined) missingFields.push('symbol');

            if (missingFields.length > 0) {
                console.warn('⚠️ Missing critical fields:', missingFields.join(', '));
            }
        }

        // Test 2: Apply filter
        console.log('\n🔍 Testing with filters (sector=Banking)...');
        const resFilter = await axios.get('http://localhost:3001/api/screener?sector=Banking&limit=10');
        console.log(`✅ Filtered fetch successful. Results: ${resFilter.data.results.length}`);

        const nonBanking = resFilter.data.results.filter(s => s.sector !== 'Banking');
        if (nonBanking.length > 0) {
            console.error(`❌ Filter FAILED! Found ${nonBanking.length} non-Banking stocks.`);
            console.log('Example leak:', nonBanking[0].symbol, nonBanking[0].sector);
        } else {
            console.log('✅ Sector filter works correctly.');
        }

        // Test 3: Analyst Rating Filter
        console.log('\n🔍 Testing with Analyst Ratings (rating=STRONG BUY)...');
        const resRating = await axios.get('http://localhost:3001/api/screener?rating=STRONG BUY&limit=10');
        console.log(`✅ Rating fetch successful. Results: ${resRating.data.results.length}`);

        const wrongRatings = resRating.data.results.filter(s => s.analystRating !== 'STRONG BUY');
        if (wrongRatings.length > 0) {
            console.error(`❌ Rating filter FAILED! Found ${wrongRatings.length} stocks with wrong ratings.`);
            console.log('Sample wrong rating:', wrongRatings[0].symbol, wrongRatings[0].analystRating);
        } else {
            console.log('✅ Analyst Rating filter works correctly.');
        }

        // Test 4: Combined filters
        console.log('\n🔍 Testing combined filters (sector=Banking, rating=BUY)...');
        const resCombined = await axios.get('http://localhost:3001/api/screener?sector=Banking&rating=BUY&limit=10');
        console.log(`✅ Combined fetch successful. Results: ${resCombined.data.results.length}`);

        // Test 5: Specific Stock Check (SBI)
        console.log('\n🔍 Checking SBI (SBIN) Specifically...');
        const resSBI = await axios.get('http://localhost:3001/api/screener?limit=100');
        const sbi = resSBI.data.results.find(s => s.symbol === 'SBIN');
        if (sbi) {
            console.log(`SBI Data: Symbol=${sbi.symbol}, Price=${sbi.price}, MarketCap=${sbi.marketCap}`);
            if (sbi.price > 2000) {
                console.error('❌ SBI price still looks mocked (too high)!');
            } else {
                console.log('✅ SBI price looks realistic.');
            }
        } else {
            console.log('SBI not found in first 100 results.');
        }

    } catch (error) {
        console.error('❌ Screener API Error:', error.message);
        if (error.response) {
            console.error('Response Data:', error.response.data);
        }
    }
}

testScreener();
