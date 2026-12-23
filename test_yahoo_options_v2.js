const YahooFinance = require('yahoo-finance2').default;

async function test() {
    try {
        console.log("Instantiating YahooFinance...");
        const yf = new YahooFinance();

        console.log("Fetching Options for ^NSEI...");
        // Note: For some reason standard yahoo-finance2 might require us to use the instance
        const result = await yf.options('^NSEI');
        console.log("Success!");
        console.log("Expiration Dates:", result.expirationDates);
        if (result.options && result.options.length > 0) {
            console.log("Chain Sample:", JSON.stringify(result.options[0].calls[0], null, 2));
        }
    } catch (e) {
        console.error("Error:", e.message);
    }
}

test();
