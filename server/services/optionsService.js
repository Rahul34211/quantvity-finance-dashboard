const yahooFinance = require('yahoo-finance2').default; // Use default export
// Suppress notices if possible (though instance method is preferred in v2, static might work for some calls, but we will try instance if needed)

// Black-Scholes Approximation for Greeks (Simplified)
// d1 = (ln(S/K) + (r + sigma^2/2)t) / (sigma * sqrt(t))
// d2 = d1 - sigma * sqrt(t)
// N(x) is cumulative distribution function of standard normal distribution

function erf(x) {
    // Save the sign of x
    var sign = (x >= 0) ? 1 : -1;
    x = Math.abs(x);

    // Constants
    var a1 = 0.254829592;
    var a2 = -0.284496736;
    var a3 = 1.421413741;
    var a4 = -1.453152027;
    var a5 = 1.061405429;
    var p = 0.3275911;

    // A&S formula 7.1.26
    var t = 1.0 / (1.0 + p * x);
    var y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    return sign * y; // erf(-x) = -erf(x);
}

function cdf(x) {
    return (1.0 + erf(x / Math.sqrt(2.0))) / 2.0;
}

function pdf(x) {
    return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function calculateGreeks(S, K, t, r, sigma, type) {
    if (t <= 0) return { delta: 0, theta: 0, vega: 0, gamma: 0 };

    const d1 = (Math.log(S / K) + (r + sigma * sigma / 2.0) * t) / (sigma * Math.sqrt(t));
    const d2 = d1 - sigma * Math.sqrt(t);

    const Nd1 = cdf(d1);
    const Nd2 = cdf(d2);
    const Npd1 = pdf(d1);

    let delta, theta;
    const gamma = Npd1 / (S * sigma * Math.sqrt(t));
    const vega = S * Math.sqrt(t) * Npd1 / 100; // Divide by 100 for percentage change

    if (type === 'call') {
        delta = Nd1;
        theta = (- (S * sigma * Npd1) / (2 * Math.sqrt(t)) - r * K * Math.exp(-r * t) * Nd2) / 365;
    } else {
        delta = Nd1 - 1;
        theta = (- (S * sigma * Npd1) / (2 * Math.sqrt(t)) + r * K * Math.exp(-r * t) * (1 - Nd2)) / 365;
    }

    return { delta, theta, vega, gamma };
}

async function getOptionChain(symbol) {
    let spotPrice = 24500; // Default NIFTY approximate
    let yahooSymbol = symbol;

    // Map symbols
    if (symbol === 'NIFTY') { yahooSymbol = '^NSEI'; spotPrice = 24500; }
    else if (symbol === 'BANKNIFTY') { yahooSymbol = '^NSEBANK'; spotPrice = 52000; }

    try {
        // Try to get live spot price
        const quote = await yahooFinance.quote(yahooSymbol);
        if (quote && quote.regularMarketPrice) {
            spotPrice = quote.regularMarketPrice;
        }
    } catch (e) {
        console.warn(`Failed to fetch quote for ${symbol}, using fallback price ${spotPrice}`);
    }

    // Attempt to fetch real options (Currently disabled or extremely guarded due to 429)
    // We will proceed directly to robust simulation for the demo to ensure stability.
    // In a real production app with paid API, we would fetch here.

    // Generate Strikes around Spot Price
    const step = symbol === 'NIFTY' ? 50 : 100;
    const centerStrike = Math.round(spotPrice / step) * step;
    const strikes = [];
    for (let i = -10; i <= 10; i++) {
        strikes.push(centerStrike + (i * step));
    }

    const t = 7 / 365; // 7 days to expiry
    const r = 0.05; // 5% risk free
    const sigma = 0.15; // 15% IV

    const chain = strikes.map(strike => {
        // Simulate Call
        const callGreeks = calculateGreeks(spotPrice, strike, t, r, sigma, 'call');
        // Black-Scholes Price
        const d1 = (Math.log(spotPrice / strike) + (r + sigma * sigma / 2.0) * t) / (sigma * Math.sqrt(t));
        const d2 = d1 - sigma * Math.sqrt(t);
        const callPrice = spotPrice * cdf(d1) - strike * Math.exp(-r * t) * cdf(d2);

        // Simulate Put
        const putGreeks = calculateGreeks(spotPrice, strike, t, r, sigma, 'put');
        const putPrice = strike * Math.exp(-r * t) * cdf(-d2) - spotPrice * cdf(-d1);

        // Add some noise/spread/OI simulation relative to moneyness
        const isATM = Math.abs(spotPrice - strike) < step;
        const callOI = Math.round(Math.abs(100000 * Math.exp(-0.5 * Math.pow((strike - centerStrike) / (3 * step), 2))) + Math.random() * 5000);
        const putOI = Math.round(Math.abs(100000 * Math.exp(-0.5 * Math.pow((strike - centerStrike) / (3 * step), 2))) + Math.random() * 5000);

        return {
            strike,
            call: {
                price: Math.max(0.05, callPrice + (Math.random() - 0.5)),
                greeks: callGreeks,
                iv: sigma * 100 + (Math.random() * 2),
                oi: callOI,
                changeoi: Math.round((Math.random() - 0.5) * callOI * 0.1),
                volume: Math.round(callOI * 0.5)
            },
            put: {
                price: Math.max(0.05, putPrice + (Math.random() - 0.5)),
                greeks: putGreeks,
                iv: sigma * 100 + (Math.random() * 2),
                oi: putOI,
                changeoi: Math.round((Math.random() - 0.5) * putOI * 0.1),
                volume: Math.round(putOI * 0.5)
            }
        };
    });

    return {
        symbol,
        spotPrice,
        chain
    };
}

module.exports = { getOptionChain };
