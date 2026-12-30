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

async function getOptionChain(symbol, requestedExpiry) {
    let yahooSymbol = symbol;
    if (symbol === 'NIFTY') yahooSymbol = '^NSEI';
    else if (symbol === 'BANKNIFTY') yahooSymbol = '^NSEBANK';

    let quote = null;
    try {
        quote = await yahooFinance.quote(yahooSymbol);
    } catch (error) {
        console.warn(`Unable to fetch live spot for ${symbol}: ${error.message}`);
    }

    const spotPrice = Number(quote?.regularMarketPrice);
    if (!Number.isFinite(spotPrice) || spotPrice <= 0) {
        return {
            symbol,
            spotPrice: null,
            expiryDate: requestedExpiry || null,
            chain: [],
            simulated: true,
            dataStatus: 'UNAVAILABLE',
            dataSource: null,
            warning: 'No verified underlying quote is available. No option prices were generated.'
        };
    }

    const expiryDate = requestedExpiry ? new Date(requestedExpiry) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    if (!Number.isFinite(expiryDate.getTime()) || expiryDate.getTime() <= Date.now()) {
        throw new Error('Expiry must be a valid future date.');
    }
    const daysToExpiry = Math.max(1, (expiryDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    const t = daysToExpiry / 365;
    const r = 0.05;
    const sigma = 0.15; // Explicit modelling assumption, not observed implied volatility.

    const step = symbol === 'NIFTY' ? 50 : 100;
    const centerStrike = Math.round(spotPrice / step) * step;
    const strikes = [];
    for (let i = -10; i <= 10; i++) strikes.push(centerStrike + (i * step));

    const chain = strikes.map(strike => {
        const callGreeks = calculateGreeks(spotPrice, strike, t, r, sigma, 'call');
        const putGreeks = calculateGreeks(spotPrice, strike, t, r, sigma, 'put');
        const d1 = (Math.log(spotPrice / strike) + (r + sigma * sigma / 2.0) * t) / (sigma * Math.sqrt(t));
        const d2 = d1 - sigma * Math.sqrt(t);
        const callPrice = spotPrice * cdf(d1) - strike * Math.exp(-r * t) * cdf(d2);
        const putPrice = strike * Math.exp(-r * t) * cdf(-d2) - spotPrice * cdf(-d1);
        const moneyness = Math.abs(spotPrice - strike) / step;
        const illustrativeOI = Math.round(100000 * Math.exp(-0.5 * Math.pow(moneyness / 3, 2)));

        return {
            strike,
            call: {
                price: Math.max(0, callPrice),
                greeks: callGreeks,
                iv: sigma * 100,
                oi: illustrativeOI,
                changeoi: 0,
                volume: 0
            },
            put: {
                price: Math.max(0, putPrice),
                greeks: putGreeks,
                iv: sigma * 100,
                oi: illustrativeOI,
                changeoi: 0,
                volume: 0
            }
        };
    });

    return {
        symbol,
        spotPrice,
        spotTimestamp: quote?.regularMarketTime ? new Date(quote.regularMarketTime * 1000).toISOString() : null,
        expiryDate: expiryDate.toISOString().slice(0, 10),
        daysToExpiry: Number(daysToExpiry.toFixed(2)),
        chain,
        simulated: true,
        dataStatus: 'THEORETICAL_MODEL',
        dataSource: 'BLACK_SCHOLES_ASSUMPTIONS',
        assumptions: {
            riskFreeRate: r,
            volatility: sigma,
            volatilityUnit: 'annualized decimal',
            openInterest: 'illustrative synthetic values',
            volume: 'not supplied'
        },
        warning: 'These are theoretical Black-Scholes estimates, not exchange option quotes. IV, open interest and volume are not live market data.'
    };
}

module.exports = { getOptionChain };
