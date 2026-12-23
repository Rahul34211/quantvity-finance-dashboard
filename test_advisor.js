const { getTopPicks } = require('./server/legendaryStrategies');
const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });
const screenerService = require('./server/screenerService');
const { getLivePrice } = require('./server/livePriceScraper');

async function testAdvisor() {
    console.log("Testing Google Finance Scraper (RELIANCE.NS)...");
    try {
        const liveData = await getLivePrice('RELIANCE.NS');
        console.log("Live Data found:", liveData ? "YES" : "NO");
        if (liveData) {
            console.log("Price:", liveData.regularMarketPrice);
        }
    } catch (e) {
        console.error("Scraper Failed:", e.message);
    }
    console.log("Testing Fundamental Fetch (RELIANCE)...");
    try {
        const fundamentals = await screenerService.fetchFundamentals('RELIANCE');
        console.log("Fundamentals found:", Object.keys(fundamentals.ratios).length > 0 ? "YES" : "NO");
        if (Object.keys(fundamentals.ratios).length > 0) {
            console.log("ROE:", fundamentals.ratios.roe);
            console.log("PE:", fundamentals.ratios.peRatio);
        }
    } catch (e) {
        console.error("Fundamental Fetch Failed:", e.message);
    }

    console.log("\nTesting Advisor Universe (Strategy: quant)...");
    const deps = { yahooFinance, screenerService };
    const picks = await getTopPicks('quant', 10, deps);
    console.log("Picks found:", picks.length);
    console.log("Symbols:", picks.map(p => p.symbol).join(', '));
    if (picks.length > 0) {
        console.log("Sample pick:", picks[0]);
    } else {
        console.log("NO PICKS FOUND. Check server logs above.");
    }
}

testAdvisor();
