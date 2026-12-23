const yf = require('yahoo-finance2');

console.log('Type of yf:', typeof yf);
console.log('Keys of yf:', Object.keys(yf));

const yahooFinance = yf.default;
console.log('Type of yahooFinance (default):', typeof yahooFinance);
if (yahooFinance) {
    console.log('Keys of yahooFinance:', Object.keys(yahooFinance));
}

async function test() {
    try {
        // Try using the default export directly if it has methods
        if (yahooFinance && typeof yahooFinance.options === 'function') {
            console.log("Calling options on default export...");
            const res = await yahooFinance.options('^NSEI');
            console.log("Success!", res.options?.[0]?.calls?.[0]);
        } else {
            console.log("Creating new instance...");
            // If it's a class/constructor
            // const instance = new yahooFinance(); 
            // await instance.options(...);
        }
    } catch (e) {
        console.error("Error:", e.message);
    }
}

test();
