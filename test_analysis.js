const { masterAnalysis } = require('./server/legendaryStrategies');

const mockStock = {
    symbol: 'RELIANCE',
    name: 'Reliance Industries',
    price: 2500,
    sector: 'Energy',
    marketCap: 1700000
};

const mockFundamentals = {
    ratios: {
        roe: 18,
        roce: 16,
        debtToEquity: 0.4,
        peRatio: 25,
        profitCAGR5Y: 15,
        opm: 12
    }
};

const mockQuote = {
    regularMarketPrice: 2500,
    regularMarketChangePercent: 1.5,
    averageVolume: 5000000,
    regularMarketVolume: 6000000,
    fiftyTwoWeekHigh: 2700,
    beta: 1.1
};

async function test() {
    console.log("Testing masterAnalysis...");
    const result = masterAnalysis(mockStock, mockFundamentals, { rsi: 55 }, mockQuote);

    console.log("Consensus:", JSON.stringify(result.consensus, null, 2));
    console.log("Strategies included:", Object.keys(result.strategies));

    if (result.consensus.keyInsights && result.consensus.keyInsights.length > 0) {
        console.log("Key Insights count:", result.consensus.keyInsights.length);
        console.log("First Insight:", result.consensus.keyInsights[0]);
    } else {
        console.log("FAILED: No key insights generated");
    }

    if (result.strategies && result.strategies.buffett.topReason) {
        console.log("Success: strategies.buffett.topReason present");
    } else {
        console.log("FAILED: topReason field missing or misnamed");
    }
}

test();
