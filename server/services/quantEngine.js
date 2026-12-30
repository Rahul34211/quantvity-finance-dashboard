const {
    RSI, MACD, EMA, SMA, BollingerBands, ADX, Stochastic,
    WEMA, ROC, ATR, CCI, WilliamsR, PSAR, OBV
} = require('technicalindicators');

class QuantEngine {
    constructor(closes, highs, lows, volumes) {
        this.closes = closes || [];
        this.highs = highs || [];
        this.lows = lows || [];
        this.volumes = volumes || [];
        this.period = 14;
    }

    getLast(arr) {
        return arr[arr.length - 1];
    }

    getSlope(arr, periods = 3) {
        if (arr.length < periods) return 0;
        return (arr[arr.length - 1] - arr[arr.length - periods]) / periods;
    }

    // STRATEGY 1: Advanced Momentum (RSI + Stochastic)
    analyzeMomentum() {
        const rsi = RSI.calculate({ values: this.closes, period: this.period });
        const stoch = Stochastic.calculate({
            high: this.highs, low: this.lows, close: this.closes,
            period: 14, signalPeriod: 3
        });

        const currentRSI = this.getLast(rsi);
        // Stochastic returns object usually, check structure if array of objects or object of arrays
        // technicalindicators Stochastic returns array of {k, d}
        const lastStoch = this.getLast(stoch);
        const currentK = lastStoch ? lastStoch.k : 50;
        const currentD = lastStoch ? lastStoch.d : 50;

        let signal = 'HOLD';
        let confidence = 50;
        let reason = 'Momentum is neutral';

        if (currentRSI < 30 && currentK < 20 && currentK > currentD) {
            signal = 'STRONG_BUY';
            confidence = 90;
            reason = 'Oversold RSI + Stoch Gold Cross';
        } else if (currentRSI > 70 && currentK > 80 && currentK < currentD) {
            signal = 'STRONG_SELL';
            confidence = 90;
            reason = 'Overbought RSI + Stoch Death Cross';
        } else if (currentRSI > 50 && currentRSI < 70 && currentK > currentD) {
            signal = 'BUY';
            confidence = 65;
            reason = 'Positive Momentum (RSI > 50)';
        } else if (currentRSI < 50 && currentRSI > 30 && currentK < currentD) {
            signal = 'SELL';
            confidence = 65;
            reason = 'Negative Momentum (RSI < 50)';
        }

        return { name: 'Momentum Composite', signal, confidence, reason, value: currentRSI };
    }

    // STRATEGY 2: Trend Following (MACD + ADX + EMA)
    analyzeTrend() {
        const macd = MACD.calculate({
            values: this.closes, fastPeriod: 12, slowPeriod: 26, signalPeriod: 9,
            SimpleMAOscillator: false, SimpleMASignal: false
        });
        const adx = ADX.calculate({ high: this.highs, low: this.lows, close: this.closes, period: 14 });
        const ema200 = EMA.calculate({ values: this.closes, period: 200 });
        const ema50 = EMA.calculate({ values: this.closes, period: 50 });

        const lastMACD = this.getLast(macd);
        const lastADX = this.getLast(adx);
        const currentPrice = this.getLast(this.closes);
        const currentEMA200 = this.getLast(ema200);
        const currentEMA50 = this.getLast(ema50);

        const trendStrength = lastADX ? lastADX.adx : 0; // > 25 indicates strong trend

        let signal = 'HOLD';
        let confidence = 50;
        let reason = 'No clear trend';

        const isBullishMA = currentEMA50 > currentEMA200;
        const isPriceAboveEMA = currentPrice > currentEMA200;

        if (trendStrength > 25) {
            if (lastMACD && lastMACD.histogram > 0 && isBullishMA && isPriceAboveEMA) {
                signal = 'STRONG_BUY';
                confidence = 85;
                reason = `Strong Bullish Trend (ADX: ${trendStrength.toFixed(0)})`;
            } else if (lastMACD && lastMACD.histogram < 0 && !isBullishMA && !isPriceAboveEMA) {
                signal = 'STRONG_SELL';
                confidence = 85;
                reason = `Strong Bearish Trend (ADX: ${trendStrength.toFixed(0)})`;
            }
        } else {
            // Choppy market
            if (currentPrice > currentEMA50 && lastMACD && lastMACD.histogram > 0) {
                signal = 'BUY';
                confidence = 60;
                reason = 'Weak Bullish Trend';
            } else if (currentPrice < currentEMA50 && lastMACD && lastMACD.histogram < 0) {
                signal = 'SELL';
                confidence = 60;
                reason = 'Weak Bearish Trend';
            }
        }

        return { name: 'Trend Strength', signal, confidence, reason, value: trendStrength };
    }

    // STRATEGY 3: Volatility & Reversal (Bollinger Bands + CCI)
    analyzeVolatility() {
        const bb = BollingerBands.calculate({ values: this.closes, period: 20, stdDev: 2 });
        const cci = CCI.calculate({ high: this.highs, low: this.lows, close: this.closes, period: 20 });

        const lastBB = this.getLast(bb);
        const lastCCI = this.getLast(cci);
        const currentPrice = this.getLast(this.closes);

        // %B Calculation: (Price - Lower) / (Upper - Lower)
        let percentB = 0.5;
        if (lastBB) {
            percentB = (currentPrice - lastBB.lower) / (lastBB.upper - lastBB.lower);
        }

        let signal = 'HOLD';
        let confidence = 50;
        let reason = 'Normal Volatility';

        if (percentB < 0 && lastCCI < -100) {
            signal = 'BUY'; // Reversal from bottom
            confidence = 75;
            reason = 'Volatility Oversold (Price < Lower BB)';
        } else if (percentB > 1 && lastCCI > 100) {
            signal = 'SELL'; // Reversal from top
            confidence = 75;
            reason = 'Volatility Overbought (Price > Upper BB)';
        } else if (percentB > 0.5 && percentB < 0.8 && lastCCI > 0) {
            signal = 'BUY'; // Riding the band
            confidence = 60;
            reason = 'Upper Band Momentum';
        }

        return { name: 'Volatility Reversal', signal, confidence, reason, value: percentB };
    }

    // STRATEGY 4: Volume Flow (OBV)
    analyzeVolume() {
        const obv = OBV.calculate({ close: this.closes, volume: this.volumes });
        const obvSlope = this.getSlope(obv, 5);
        const recentVolumes = this.volumes.slice(-20).filter(v => Number.isFinite(v) && v > 0);
        const averageVolume = recentVolumes.length
            ? recentVolumes.reduce((sum, volume) => sum + volume, 0) / recentVolumes.length
            : 0;
        const normalizedSlope = averageVolume > 0 ? obvSlope / averageVolume : 0;

        let signal = 'HOLD';
        let confidence = 50;
        let reason = 'Volume flow is neutral';

        // Scale the OBV slope by average daily volume so thresholds work across
        // low-volume and high-volume securities.
        if (normalizedSlope > 0.2) {
            signal = 'BUY';
            confidence = 70;
            reason = 'OBV rising by more than 20% of average daily volume per session';
        } else if (normalizedSlope < -0.2) {
            signal = 'SELL';
            confidence = 70;
            reason = 'OBV falling by more than 20% of average daily volume per session';
        }

        return { name: 'Volume Flow', signal, confidence, reason, value: normalizedSlope };
    }

    // MAIN ANALYSIS FUNCTION
    runAnalysis() {
        const lengths = [this.closes.length, this.highs.length, this.lows.length, this.volumes.length];
        if (lengths.some(length => length < 210) || new Set(lengths).size !== 1) {
            throw new Error('Insufficient or misaligned daily OHLCV history: 210 valid bars are required.');
        }
        const valid = this.closes.every((close, index) =>
            Number.isFinite(close) && close > 0 &&
            Number.isFinite(this.highs[index]) && this.highs[index] >= close &&
            Number.isFinite(this.lows[index]) && this.lows[index] <= close &&
            Number.isFinite(this.volumes[index]) && this.volumes[index] >= 0
        );
        if (!valid) throw new Error('Historical OHLCV data contains invalid or missing observations.');

        const strategies = [
            this.analyzeMomentum(),
            this.analyzeTrend(),
            this.analyzeVolatility(),
            this.analyzeVolume()
        ];

        // Weighted Scoring
        let totalScore = 0;
        let divisor = 0;

        strategies.forEach(s => {
            let weight = 1;
            if (s.name.includes('Trend')) weight = 2; // Trend is king
            if (s.name.includes('Momentum')) weight = 1.5;

            let sScore = 50;
            if (s.signal === 'STRONG_BUY') sScore = 100;
            if (s.signal === 'BUY') sScore = 75;
            if (s.signal === 'SELL') sScore = 25;
            if (s.signal === 'STRONG_SELL') sScore = 0;

            totalScore += sScore * weight;
            divisor += weight;
        });

        const finalScore = totalScore / divisor;

        let overallSignal = 'HOLD';
        if (finalScore >= 80) overallSignal = 'STRONG_BUY';
        else if (finalScore >= 60) overallSignal = 'BUY';
        else if (finalScore <= 20) overallSignal = 'STRONG_SELL';
        else if (finalScore <= 40) overallSignal = 'SELL';

        return {
            overallSignal,
            score: Math.round(finalScore),
            strategies,
            summary: `Indicator score: ${Math.round(finalScore)}/100 across ${strategies.length} technical models. This is not a probability of profit.`,
            timestamp: Date.now()
        };
    }
}

module.exports = { QuantEngine };
