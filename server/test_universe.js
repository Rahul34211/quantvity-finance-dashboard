
const stockUniverse = require('./stockUniverseService');

async function testUniverse() {
    console.log("--- Testing Stock Universe Service ---");
    const start = Date.now();

    try {
        const stocks = await stockUniverse.initializeUniverse();
        console.log(`\n✅ Universe Initialized in ${(Date.now() - start)}ms`);
        console.log(`Total Stocks: ${stocks.length}`);

        if (stocks.length > 0) {
            console.log("Sample Stock:", stocks[0]);
        }

        const sectors = await stockUniverse.getAllSectors();
        console.log(`Total Sectors: ${sectors.length}`);
        console.log("Sample Sectors:", sectors.slice(0, 5));

        console.log("\nSearching for 'RELIANCE'...");
        const searchResults = await stockUniverse.searchStocks('RELIANCE');
        console.log(`Found: ${searchResults.length} matches`);
        searchResults.forEach(s => console.log(`- ${s.symbol}: ${s.name}`));

    } catch (error) {
        console.error("❌ Test Failed:", error);
    }
}

testUniverse();
