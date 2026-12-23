import { RSI, MACD } from 'technicalindicators';

// --- TYPES ---
export interface ChartDataPoint {
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

export interface PatternMarker {
    time: string;
    position: 'aboveBar' | 'belowBar';
    color: string;
    shape: 'arrowUp' | 'arrowDown' | 'circle';
    text: string;
}

// --- INDICATORS ---

/**
 * Calculate RSI (Relative Strength Index)
 * @param data Chart data array
 * @param period RSI period (default 14)
 * @returns Array of { time, value } for Lightweight Charts
 */
export function calculateRSI(data: ChartDataPoint[], period: number = 14) {
    const values = data.map(d => d.close);
    const rsiResult = RSI.calculate({
        values: values,
        period: period
    });

    // technicalindicators library returns result starting from index (period), so we need to align times
    const rsiData = [];
    // The first (period) points won't have RSI values
    const offset = period;

    for (let i = 0; i < rsiResult.length; i++) {
        if (data[i + offset]) {
            rsiData.push({
                time: data[i + offset].time,
                value: rsiResult[i]
            });
        }
    }

    return rsiData;
}

/**
 * Calculate MACD (Moving Average Convergence Divergence)
 * @param data Chart data array
 * @param fastPeriod (default 12)
 * @param slowPeriod (default 26)
 * @param signalPeriod (default 9)
 * @returns Object with histogram, macd, and signal series data
 */
export function calculateMACD(data: ChartDataPoint[], fastPeriod = 12, slowPeriod = 26, signalPeriod = 9) {
    const values = data.map(d => d.close);
    const macdResult = MACD.calculate({
        values: values,
        fastPeriod,
        slowPeriod,
        signalPeriod,
        SimpleMAOscillator: false,
        SimpleMASignal: false
    });

    // MACD results start later due to EMA calculation usually needing slowPeriod + signalPeriod
    // We strictly align based on the end of the arrays
    const resultCount = macdResult.length;
    const dataCount = data.length;
    const offset = dataCount - resultCount;

    const macdLine = [];
    const signalLine = [];
    const histogram = [];

    for (let i = 0; i < resultCount; i++) {
        const time = data[i + offset].time;
        // MACD Line
        macdLine.push({ time, value: macdResult[i].MACD });
        // Signal Line
        signalLine.push({ time, value: macdResult[i].signal });
        // Histogram
        const histValue = macdResult[i].histogram;
        histogram.push({
            time,
            value: histValue,
            color: (histValue || 0) >= 0 ? '#26a69a' : '#ef5350' // Green if +ve, Red if -ve
        });
    }

    return { macdLine, signalLine, histogram };
}

// --- PATTERN RECOGNITION ---

/**
 * Detect Candlestick Patterns
 * Supported: Bullish/Bearish Engulfing, Hammer, Doji, Shooting Star
 */
export function detectPatterns(data: ChartDataPoint[]): PatternMarker[] {
    const markers: PatternMarker[] = [];

    for (let i = 2; i < data.length; i++) {
        const curr = data[i];
        const prev = data[i - 1];
        // const prev2 = data[i - 2]; 

        const isBullish = curr.close > curr.open;
        const isBearish = curr.close < curr.open;
        const prevBullish = prev.close > prev.open;
        const prevBearish = prev.close < prev.open;

        const bodySize = Math.abs(curr.close - curr.open);
        const wickTop = curr.high - Math.max(curr.open, curr.close);
        const wickBottom = Math.min(curr.open, curr.close) - curr.low;
        const totalRange = curr.high - curr.low;

        // 1. BULLISH ENGULFING
        // Previous candle RED, Current candle GREEN
        // Current body fully engulfs previous body (and ideally larger than previous range)
        if (prevBearish && isBullish) {
            if (curr.close > prev.open && curr.open < prev.close) {
                markers.push({
                    time: curr.time,
                    position: 'belowBar',
                    color: '#22c55e',
                    shape: 'arrowUp',
                    text: 'Bull Engulp'
                });
                continue; // Found a pattern, move to next candle
            }
        }

        // 2. BEARISH ENGULFING
        // Previous candle GREEN, Current candle RED
        if (prevBullish && isBearish) {
            if (curr.close < prev.open && curr.open > prev.close) {
                markers.push({
                    time: curr.time,
                    position: 'aboveBar',
                    color: '#ef4444',
                    shape: 'arrowDown',
                    text: 'Bear Engulp'
                });
                continue;
            }
        }

        // 3. DOJI
        // Very small body relative to range
        if (bodySize <= totalRange * 0.1 && totalRange > 0) {
            // Distinguish Dragonfly/Gravestone? Keep simple DOJI for now
            markers.push({
                time: curr.time,
                position: 'aboveBar',
                color: '#fbbf24',
                shape: 'circle',
                text: 'Doji'
            });
            continue;
        }

        // 4. HAMMER (Bullish Reversal)
        // Small body at top, long lower wick (2x body), little/no upper wick
        // Usually valid in downtrend, but we'll simplified check structure
        // Lower wick > 2 * body
        if (wickBottom > 2 * bodySize && wickTop < bodySize * 0.5) {
            markers.push({
                time: curr.time,
                position: 'belowBar',
                color: '#3b82f6',
                shape: 'arrowUp',
                text: 'Hammer'
            });
            continue;
        }

        // 5. SHOOTING STAR (Bearish Reversal)
        // Small body at bottom, long upper wick (2x body)
        if (wickTop > 2 * bodySize && wickBottom < bodySize * 0.5) {
            markers.push({
                time: curr.time,
                position: 'aboveBar',
                color: '#f97316',
                shape: 'arrowDown',
                text: 'Star'
            });
        }
    }

    return markers;
}
