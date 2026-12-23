const screenerService = require('./screenerService');
const legendary = require('./legendaryStrategies');

// Mock data
const mockStock = { symbol: 'TATO', name: 'Tata Mock', sector: 'Auto', price: 1000, marketCap: 100000 };
const mockFundamentals = {
    ratios: {
        roe: 25,
        peRatio: 12,
        debtToEquity: 0.2,
        profitCAGR10Y: 18,
        dividendYield: 1.5
    },
    growth: { revenue: 20 }
};

async function testStrategies() {
    console.log("Testing Buffett Strategy...");
    const buffett = legendary.buffettAnalysis(mockStock, mockFundamentals);
    console.log("Score:", buffett.score);
    console.log("Rec:", buffett.recommendation);
    console.log("Reasons:", buffett.reasons);

    console.log("\nTesting Rakesh Jhunjhunwala Strategy...");
    const rj = legendary.jhunjhunwalaAnalysis(mockStock, mockFundamentals);
    console.log("Score:", rj.score);
    console.log("Rec:", rj.recommendation);

    console.log("\nTesting Master Analysis...");
    const master = legendary.masterAnalysis(mockStock, mockFundamentals, {}, { regularMarketPrice: 1000 });
    console.log("Master Score:", master.consensus.masterScore);
    console.log("Master Rec:", master.consensus.recommendation);
}

// Check if we can also trigger a real fetch without breaking
const realTest = async () => {
    try {
        console.log("\n--- Real Screener Fetch Test (TCS) ---");
        const realData = await screenerService.fetchFundamentals('TCS');
        console.log("Fetched for TCS:", realData.symbol);
        console.log("ROE:", realData.ratios.roe);
        console.log("PE:", realData.ratios.peRatio);
        console.log("Profit CAGR 10Y:", realData.ratios.profitCAGR10Y);

        const mockRealStock = { symbol: 'TCS', name: 'TCS', sector: 'IT', price: 0 }; // Price not needed for fundamental check
        const analysis = legendary.buffettAnalysis(mockRealStock, realData);
        console.log("Buffett Score for TCS:", analysis.score);
    } catch (e) {
        console.error("Real fetch failed:", e.message);
    }
};

// Run
testStrategies().then(() => realTest());
