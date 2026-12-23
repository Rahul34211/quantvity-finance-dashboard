const yahooFinance = require('yahoo-finance2').default;

async function testOptions() {
    try {
        console.log("Fetching Options for ^NSEI (Nifty 50)...");
        const result = await yahooFinance.options('^NSEI');
        console.log("Success!");
        console.log("Expiration Dates:", result.expirationDates);
        if (result.options && result.options.length > 0) {
            console.log("Chain Sample:", result.options[0].calls[0]);
        }
    } catch (error) {
        console.error("Error fetching options:", error.message);
    }
}

testOptions();
