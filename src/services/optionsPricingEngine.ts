/**
 * Black-Scholes Options Pricing Engine
 * Calculates theoretical prices and Greeks for European options
 */

export interface OptionGreeks {
    delta: number;
    gamma: number;
    theta: number;
    vega: number;
    rho: number;
}

export interface OptionPricing {
    price: number;
    greeks: OptionGreeks;
    iv: number;
}

// Cumulative Normal Distribution Function
function cnd(x: number): number {
    const a1 = 0.31938153;
    const a2 = -0.356563782;
    const a3 = 1.781477937;
    const a4 = -1.821255978;
    const a5 = 1.330274429;
    const p = 0.2316419;
    const k = 1.0 / (1.0 + p * Math.abs(x));
    const w = 1.0 - 1.0 / Math.sqrt(2.0 * Math.PI) * Math.exp(-x * x / 2.0) *
        (a1 * k + a2 * k * k + a3 * Math.pow(k, 3) + a4 * Math.pow(k, 4) + a5 * Math.pow(k, 5));

    if (x < 0.0) return 1.0 - w;
    return w;
}

// Standard Normal Probability Density Function
function nd(x: number): number {
    return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

export class OptionsEngine {
    /**
     * Calculate Option Price and Greeks using Black-Scholes Model
     * @param type 'call' or 'put'
     * @param S Spot Price
     * @param K Strike Price
     * @param T Time to Expiry (in years)
     * @param r Risk-free Interest Rate (decimal, e.g. 0.05 for 5%)
     * @param sigma Volatility (decimal, e.g. 0.20 for 20%)
     */
    static calculate(
        type: 'call' | 'put',
        S: number,
        K: number,
        T: number,
        r: number,
        sigma: number
    ): OptionPricing {
        const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
        const d2 = d1 - sigma * Math.sqrt(T);

        let price = 0;
        let delta = 0;
        let theta = 0;
        const gamma = nd(d1) / (S * sigma * Math.sqrt(T));
        const vega = S * Math.sqrt(T) * nd(d1) / 100; // Divide by 100 for percentage change
        let rho = 0;

        if (type === 'call') {
            price = S * cnd(d1) - K * Math.exp(-r * T) * cnd(d2);
            delta = cnd(d1);
            theta = (- (S * sigma * nd(d1)) / (2 * Math.sqrt(T)) - r * K * Math.exp(-r * T) * cnd(d2)) / 365;
            rho = K * T * Math.exp(-r * T) * cnd(d2) / 100;
        } else {
            price = K * Math.exp(-r * T) * cnd(-d2) - S * cnd(-d1);
            delta = cnd(d1) - 1;
            theta = (- (S * sigma * nd(d1)) / (2 * Math.sqrt(T)) + r * K * Math.exp(-r * T) * cnd(-d2)) / 365;
            rho = -K * T * Math.exp(-r * T) * cnd(-d2) / 100;
        }

        return {
            price: Math.max(0.05, price), // Minimum pip size
            iv: sigma * 100,
            greeks: {
                delta,
                gamma,
                theta,
                vega,
                rho
            }
        };
    }

    /**
     * Generate an entire Option Chain for a given spot price
     */
    static generateChain(
        symbol: string,
        spotPrice: number,
        expiryDate: string,
        riskFreeRate: number = 0.06
    ) {
        const strikes = [];
        const step = spotPrice < 500 ? 5 : spotPrice < 2000 ? 20 : 50;
        const atmStrike = Math.round(spotPrice / step) * step;

        // Generate 10 strikes above and below ATM
        for (let i = -10; i <= 10; i++) {
            strikes.push(atmStrike + (i * step));
        }

        // Calculate time to expiry in years
        const expiry = new Date(expiryDate);
        const today = new Date();
        const tParams = Math.max(0.001, (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24 * 365));

        // Randomize IV curve (Volatility Skew: higher IV for OTM puts, lower for OTM calls usually)
        const atmIV = 0.15 + (Math.random() * 0.05); // 15-20% base IV

        return strikes.map(strike => {
            // Skew logic: “Smile” effect
            const dist = (strike - spotPrice) / spotPrice;
            const skewSigma = atmIV + (Math.pow(dist, 2) * 2); // Simple quadratic skew

            const call = this.calculate('call', spotPrice, strike, tParams, riskFreeRate, skewSigma);
            const put = this.calculate('put', spotPrice, strike, tParams, riskFreeRate, skewSigma);

            // Add some noise/Open Interest simulation
            const oiBase = 100000;
            const oiDist = Math.exp(-Math.abs(dist) * 10); // Decay OI as we move away from ATM

            return {
                strike,
                call: {
                    ...call,
                    oi: Math.round(oiBase * oiDist * (0.8 + Math.random() * 0.4)),
                    changeoi: Math.round((Math.random() - 0.5) * 5000),
                    volume: Math.round(oiBase * oiDist * 0.5 * Math.random())
                },
                put: {
                    ...put,
                    oi: Math.round(oiBase * oiDist * (0.8 + Math.random() * 0.4)),
                    changeoi: Math.round((Math.random() - 0.5) * 5000),
                    volume: Math.round(oiBase * oiDist * 0.5 * Math.random())
                }
            };
        });
    }
}
