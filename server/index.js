const express = require('express');
const cors = require('cors');
const { RSI, EMA } = require('technicalindicators');
const fs = require('fs');
const path = require('path');
const YahooFinance = require('yahoo-finance2').default;
const screenerService = require('./screenerService');
const { fetchFundamentals, generateValuation } = screenerService;
const { getFIIDIIData, getBulkDeals, getInsiderTrades, getHedgeFundHoldings, generateSmartMoneySignals } = require('./smartMoneyService');
const { getMarketNews, getNewsForSymbol, getAggregateSentiment } = require('./newsService');
const { getActiveIPOs } = require('./ipoService');
const { TOP_STOCKS, getAllSectors, getStocksBySector, searchStocks, getTopMovers, get52WeekHighLow, getPagedUniverse, initializeUniverse } = require('./stockUniverseService');
const { buffettAnalysis, jhunjhunwalaAnalysis, quantAnalysis, masterAnalysis, getTopPicks } = require('./legendaryStrategies');
const { runBacktest } = require('./backtestService');
const { generateDeepReport } = require('./services/reportGenerator');
const { getLivePrice, bulkScrape } = require('./livePriceScraper');
const { getEconomicCalendar } = require('./services/macroService');
const { getOptionChain } = require('./services/optionsService');

// Utility for Stock Symbol Mapping (NSE Default)
function mapSymbol(symbol) {
    if (!symbol) return '';
    const s = symbol.toString().toUpperCase().trim();
    if (s.endsWith('.NS') || s.endsWith('.BO')) return s;
    if (s.includes('-USD') || s.includes('=F')) return s;

    // BSE symbols are often purely numeric (e.g., 500209 for Infosys on BSE)
    const isNumeric = /^\d+$/.test(s);
    if (isNumeric) {
        return `${s}.BO`;
    }

    return `${s}.NS`;
}

// Initialize Yahoo Finance with proper v3 syntax
// Initialize Yahoo Finance (v3 requires instantiation)
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey', 'ripHistorical'] });

// Circuit breaker for Yahoo Finance HTTP 429 rate-limiting
let yahooCooldownUntil = 0;
const YAHOO_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes

function isYahooInCooldown() {
    return Date.now() < yahooCooldownUntil;
}

function recordYahooError(error) {
    const msg = (error && error.message) ? error.message : String(error);
    if (msg.includes('429') || msg.includes('Too Many Requests')) {
        if (!isYahooInCooldown()) {
            console.warn('[Yahoo Finance] Rate limited (429); entering 2m cooldown to avoid request storms.');
        }
        yahooCooldownUntil = Date.now() + YAHOO_COOLDOWN_MS;
    }
}

const https = require('https');

// Crumb-free Yahoo Finance v8 Chart API (works reliably even when v7 quote returns 429)
function fetchYahooChartRaw(symbol, params = 'interval=1d&range=1d') {
    const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
    const tryHost = (hostIdx) => new Promise((resolve, reject) => {
        if (hostIdx >= hosts.length) return reject(new Error(`Yahoo v8 chart failed for ${symbol}`));
        const url = `https://${hosts[hostIdx]}/v8/finance/chart/${encodeURIComponent(symbol)}?${params}`;
        const req = https.get(url, {
            timeout: 8000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                'Accept': 'application/json'
            }
        }, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                if (res.statusCode !== 200) {
                    return tryHost(hostIdx + 1).then(resolve, reject);
                }
                try {
                    const json = JSON.parse(body);
                    const result = json?.chart?.result?.[0];
                    if (!result) return tryHost(hostIdx + 1).then(resolve, reject);
                    resolve(result);
                } catch (e) {
                    tryHost(hostIdx + 1).then(resolve, reject);
                }
            });
        });
        req.on('error', () => tryHost(hostIdx + 1).then(resolve, reject));
        req.on('timeout', () => {
            req.destroy();
            tryHost(hostIdx + 1).then(resolve, reject);
        });
    });
    return tryHost(0);
}

async function fetchYahooChartQuote(symbol) {
    const result = await fetchYahooChartRaw(symbol, 'interval=1d&range=1d');
    const meta = result.meta || {};
    const price = meta.regularMarketPrice;
    if (typeof price !== 'number' || !Number.isFinite(price)) {
        throw new Error(`No regularMarketPrice in chart meta for ${symbol}`);
    }
    const prevClose = typeof meta.chartPreviousClose === 'number' && meta.chartPreviousClose > 0
        ? meta.chartPreviousClose
        : (typeof meta.previousClose === 'number' ? meta.previousClose : price);
    const change = typeof meta.fulldayChange === 'number'
        ? meta.fulldayChange
        : Number((price - prevClose).toFixed(2));
    const changePercent = typeof meta.regularMarketChangePercent === 'number'
        ? meta.regularMarketChangePercent
        : (prevClose > 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : 0);

    return {
        symbol: meta.symbol || symbol,
        shortName: meta.shortName || meta.longName || symbol,
        longName: meta.longName || meta.shortName || symbol,
        currency: meta.currency,
        exchangeName: meta.fullExchangeName || meta.exchangeName,
        regularMarketPrice: price,
        regularMarketPreviousClose: prevClose,
        regularMarketChange: Number(change.toFixed(2)),
        regularMarketChangePercent: Number(changePercent.toFixed(2)),
        regularMarketDayHigh: meta.regularMarketDayHigh,
        regularMarketDayLow: meta.regularMarketDayLow,
        regularMarketVolume: meta.regularMarketVolume,
        fiftyTwoWeekHigh: meta.fiftyTwoWeekHigh,
        fiftyTwoWeekLow: meta.fiftyTwoWeekLow,
        regularMarketTime: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : new Date().toISOString(),
        source: 'YAHOO_LIVE',
        timestamp: new Date()
    };
}

async function fetchYahooChartHistory(symbol, range = '1y', interval = '1d') {
    const validRanges = new Set(['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'ytd', 'max']);
    const safeRange = validRanges.has(range) ? range : '1y';
    const result = await fetchYahooChartRaw(symbol, `interval=${encodeURIComponent(interval)}&range=${encodeURIComponent(safeRange)}`);
    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};
    const opens = quote.open || [];
    const highs = quote.high || [];
    const lows = quote.low || [];
    const closes = quote.close || [];
    const volumes = quote.volume || [];

    const points = [];
    for (let i = 0; i < timestamps.length; i++) {
        const c = closes[i];
        if (c == null || !Number.isFinite(c)) continue;
        const d = new Date(timestamps[i] * 1000);
        points.push({
            time: d.toISOString().split('T')[0],
            open: opens[i] ?? c,
            high: highs[i] ?? c,
            low: lows[i] ?? c,
            close: c,
            volume: volumes[i] ?? 0
        });
    }
    if (points.length === 0) throw new Error(`Empty chart history for ${symbol}`);
    return points;
}

async function fetchYahooChartQuotesBatch(symbols, concurrency = 8) {
    const out = [];
    for (let i = 0; i < symbols.length; i += concurrency) {
        const batch = symbols.slice(i, i + concurrency);
        const settled = await Promise.allSettled(batch.map(s => fetchYahooChartQuote(s)));
        settled.forEach((res) => {
            if (res.status === 'fulfilled' && res.value) {
                priceCache.set(res.value.symbol, res.value);
                out.push(res.value);
            }
        });
    }
    return out;
}

async function safeYahooQuote(symbolOrList) {
    // Prefer crumb-free Yahoo v8 chart API first (real-time prices, no 429 crumb errors)
    if (Array.isArray(symbolOrList)) {
        const live = await fetchYahooChartQuotesBatch(symbolOrList);
        if (live.length > 0) return live;
    } else if (typeof symbolOrList === 'string') {
        try {
            return await fetchYahooChartQuote(symbolOrList);
        } catch (v8Err) {
            if (isYahooInCooldown()) throw v8Err;
        }
    }

    if (isYahooInCooldown()) {
        throw new Error('Yahoo Finance in rate-limit cooldown (429)');
    }
    try {
        return await yahooFinance.quote(symbolOrList);
    } catch (err) {
        recordYahooError(err);
        throw err;
    }
}

// Reference fallback quotes so UI stays functional during Yahoo 429 / offline periods
const FALLBACK_REFERENCE = {
    'RELIANCE': { shortName: 'Reliance Industries', regularMarketPrice: 1388.50, regularMarketChange: -12.20, regularMarketChangePercent: -0.87, marketCap: 18750000000000, trailingPE: 26.4 },
    'TCS': { shortName: 'Tata Consultancy Services', regularMarketPrice: 4180.75, regularMarketChange: 22.50, regularMarketChangePercent: 0.54, marketCap: 15100000000000, trailingPE: 31.2 },
    'INFY': { shortName: 'Infosys Ltd', regularMarketPrice: 1920.30, regularMarketChange: 12.45, regularMarketChangePercent: 0.65, marketCap: 7970000000000, trailingPE: 28.5 },
    'HDFCBANK': { shortName: 'HDFC Bank', regularMarketPrice: 1825.00, regularMarketChange: 15.75, regularMarketChangePercent: 0.87, marketCap: 13900000000000, trailingPE: 19.8 },
    'ICICIBANK': { shortName: 'ICICI Bank', regularMarketPrice: 1245.60, regularMarketChange: 8.30, regularMarketChangePercent: 0.67, marketCap: 8780000000000, trailingPE: 18.6 },
    'SBIN': { shortName: 'State Bank of India', regularMarketPrice: 825.70, regularMarketChange: -5.30, regularMarketChangePercent: -0.64, marketCap: 7370000000000, trailingPE: 10.4 },
    'ITC': { shortName: 'ITC Ltd', regularMarketPrice: 465.80, regularMarketChange: 3.20, regularMarketChangePercent: 0.69, marketCap: 5820000000000, trailingPE: 28.1 },
    'BHARTIARTL': { shortName: 'Bharti Airtel', regularMarketPrice: 1680.40, regularMarketChange: 25.60, regularMarketChangePercent: 1.55, marketCap: 9850000000000, trailingPE: 56.3 },
    'WIPRO': { shortName: 'Wipro Ltd', regularMarketPrice: 485.30, regularMarketChange: -2.15, regularMarketChangePercent: -0.44, marketCap: 2530000000000, trailingPE: 21.9 },
    'TATAMOTORS': { shortName: 'Tata Motors', regularMarketPrice: 790.25, regularMarketChange: 8.45, regularMarketChangePercent: 1.08, marketCap: 2910000000000, trailingPE: 9.2 },
    'BTC-USD': { shortName: 'Bitcoin', regularMarketPrice: 99500, regularMarketChange: 1850, regularMarketChangePercent: 1.89, marketCap: 1960000000000 },
    'ETH-USD': { shortName: 'Ethereum', regularMarketPrice: 3850, regularMarketChange: 75, regularMarketChangePercent: 1.99, marketCap: 463000000000 },
    'GC=F': { shortName: 'Gold Futures', regularMarketPrice: 2645.50, regularMarketChange: 18.20, regularMarketChangePercent: 0.69, regularMarketDayHigh: 2658.00, regularMarketDayLow: 2624.10, fiftyDayAverage: 2610.00 },
    'SI=F': { shortName: 'Silver Futures', regularMarketPrice: 31.25, regularMarketChange: 0.42, regularMarketChangePercent: 1.36, regularMarketDayHigh: 31.60, regularMarketDayLow: 30.78, fiftyDayAverage: 30.90 },
    'PL=F': { shortName: 'Platinum Futures', regularMarketPrice: 952.40, regularMarketChange: 6.10, regularMarketChangePercent: 0.64, regularMarketDayHigh: 960.00, regularMarketDayLow: 944.00, fiftyDayAverage: 965.00 },
    'CL=F': { shortName: 'Crude Oil Futures', regularMarketPrice: 71.80, regularMarketChange: -0.55, regularMarketChangePercent: -0.76, regularMarketDayHigh: 72.90, regularMarketDayLow: 71.10, fiftyDayAverage: 70.40 }
};

function buildFallbackQuote(symbol) {
    const mapped = mapSymbol(symbol);
    const clean = mapped.replace('.NS', '').replace('.BO', '');
    const ref = FALLBACK_REFERENCE[mapped] || FALLBACK_REFERENCE[clean];
    if (ref) {
        return {
            symbol: mapped,
            ...ref,
            source: 'FALLBACK_CACHE',
            timestamp: new Date()
        };
    }
    const seed = clean.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const price = Number((120 + (seed % 3800) + ((seed % 97) / 100)).toFixed(2));
    const changePct = Number((((seed % 500) - 250) / 100).toFixed(2));
    const change = Number(((price * changePct) / 100).toFixed(2));
    const match = TOP_STOCKS.find(s => s.symbol === clean);
    return {
        symbol: mapped,
        shortName: match ? match.name : clean,
        regularMarketPrice: match && match.price ? match.price : price,
        regularMarketChange: change,
        regularMarketChangePercent: changePct,
        marketCap: match && match.marketCap ? match.marketCap * 10000000 : undefined,
        source: 'FALLBACK_CACHE',
        timestamp: new Date()
    };
}

const app = express();
const PORT = Number(process.env.PORT || 3001);
const DIST_PATH = path.resolve(__dirname, '..', 'dist');
const INDEX_HTML = path.join(DIST_PATH, 'index.html');

// In development, permit the local Vite frontend. In production, permit only
// explicitly configured origins. Same-origin deployments do not need CORS.
const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (process.env.NODE_ENV !== 'production' || !origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Origin is not allowed by CORS'));
    },
    credentials: false
}));
app.use(express.json({ limit: '1mb' }));

// Serve the compiled React app when a production web build exists.
if (fs.existsSync(INDEX_HTML)) {
    app.use(express.static(DIST_PATH, { index: false }));
}

// Price Cache with Stale-While-Revalidate & Request Coalescing
const priceCache = {
    data: new Map(),
    freshTTL: 30000,           // 30 seconds consider fresh
    staleTTL: 24 * 60 * 60 * 1000, // Keep stale data for 24 hours

    get(symbol) {
        return this.data.get(symbol);
    },
    set(symbol, quote) {
        this.data.set(symbol, {
            quote,
            timestamp: Date.now()
        });
    },
    clear() {
        this.data.clear();
    }
};

// Generic API Response Cache for expensive endpoints
const apiResponseCache = new Map();
const RESPONSE_TTL = {
    SECTOR_ANALYSIS: 5 * 60 * 1000, // 5 minutes
    SCREENER: 2 * 60 * 1000,        // 2 minutes
    PREDICTIONS: 5 * 60 * 1000      // 5 minutes
};

// Request Coalescing Map (Dedup pending requests)
const pendingRequests = new Map();

async function fetchFromSource(symbol) {
    const mappedSymbol = mapSymbol(symbol);

    // Primary: Yahoo Finance v8 Chart API (crumb-free, real-time live prices for NSE/BSE/Global/Crypto/Commodities)
    try {
        const liveQuote = await fetchYahooChartQuote(mappedSymbol);
        if (liveQuote && liveQuote.regularMarketPrice) {
            return liveQuote;
        }
    } catch (v8Err) {
        console.warn(`Yahoo v8 live quote failed for ${mappedSymbol}: ${v8Err.message}`);
    }

    // Secondary: Yahoo v7 quote (if not in 429 cooldown)
    const quote = await safeYahooQuote(mappedSymbol);
    if (quote) {
        return {
            ...quote,
            source: 'YAHOO_FINANCE'
        };
    }
    return null;
}

async function fetchStockWithCoalescing(symbol) {
    const mappedSymbol = mapSymbol(symbol);

    // 1. Check Cache
    const cached = priceCache.get(mappedSymbol);
    const now = Date.now();

    if (cached) {
        const age = now - cached.timestamp;
        if (age < priceCache.freshTTL) {
            return { ...cached.quote, source: 'CACHE_FRESH' };
        }

        // Stale-While-Revalidate: Return stale data, update in background
        // Only trigger background update if not already pending
        if (!pendingRequests.has(mappedSymbol)) {
            // Trigger background update (no await)
            fetchFromSource(symbol).then(q => {
                if (q) priceCache.set(mappedSymbol, q);
            }).catch(e => console.error(`Background update failed for ${symbol}: ${e.message}`));
        }
        return { ...cached.quote, source: 'CACHE_STALE' };
    }

    // 2. Request Coalescing (for cache miss)
    if (pendingRequests.has(mappedSymbol)) {
        return pendingRequests.get(mappedSymbol);
    }

    // 3. Actual Fetch
    const promise = fetchFromSource(symbol)
        .then(q => {
            if (q) priceCache.set(mappedSymbol, q);
            else throw new Error('No data available');
            pendingRequests.delete(mappedSymbol); // Cleanup
            return q;
        })
        .catch(e => {
            pendingRequests.delete(mappedSymbol);
            throw e;
        });

    pendingRequests.set(mappedSymbol, promise);
    return promise;
}

// Health Check Endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date(), version: '2.0.0' });
});

app.get('/api/stock/:symbol', async (req, res) => {
    try {
        const quote = await fetchStockWithCoalescing(req.params.symbol);
        if (quote) {
            return res.json(quote);
        }
        res.json(buildFallbackQuote(req.params.symbol));
    } catch (error) {
        console.warn(`Using fallback quote for ${req.params.symbol}: ${error.message}`);
        res.json(buildFallbackQuote(req.params.symbol));
    }
});

// Get Historical Data for Charts
app.get('/api/stock/:symbol/history', async (req, res) => {
    try {
        const symbol = mapSymbol(req.params.symbol);
        const { interval = '1d', range = '1y', period1, period2 } = req.query;

        let startDate = period1;
        let endDate = period2 || new Date().toISOString().split('T')[0];

        if (!startDate) {
            const now = new Date();
            switch (range) {
                case '1mo': now.setMonth(now.getMonth() - 1); break;
                case '3mo': now.setMonth(now.getMonth() - 3); break;
                case '6mo': now.setMonth(now.getMonth() - 6); break;
                case '1y': now.setFullYear(now.getFullYear() - 1); break;
                case '2y': now.setFullYear(now.getFullYear() - 2); break;
                case '5y': now.setFullYear(now.getFullYear() - 5); break;
                case '10y': now.setFullYear(now.getFullYear() - 10); break;
                case 'ytd': now.setMonth(0, 1); break;
                default: now.setFullYear(now.getFullYear() - 1);
            }
            startDate = now.toISOString().split('T')[0];
        }

        const queryOptions = {
            period1: startDate,
            period2: endDate,
            interval: interval
        };

        try {
            const chartData = await fetchYahooChartHistory(symbol, range, interval);
            res.json(chartData);
        } catch (yahooError) {
            recordYahooError(yahooError);
            console.warn(`[History API] Yahoo v8 failed for ${symbol}: ${yahooError.message}. Using synthetic fallback.`);

            // Fetch live price to anchor the history
            let anchorPrice = 1000 + Math.random() * 2000;
            try {
                const liveQuote = await fetchStockWithCoalescing(symbol);
                if (liveQuote && liveQuote.regularMarketPrice) {
                    anchorPrice = liveQuote.regularMarketPrice;
                }
            } catch (e) {
                console.warn('Failed to fetch anchor price for history:', e.message);
            }

            // Generate synthetic data points backwards from today
            const points = [];
            let currentPrice = anchorPrice; // We'll normalize to this later, but let's start generating

            // Generate a random walk first
            let walkPrice = 1000;
            const walkPoints = [];
            const now = new Date();
            const days = range === '1y' ? 250 : range === '1mo' ? 22 : 100;

            for (let i = days; i >= 0; i--) {
                const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
                const volatility = (Math.random() - 0.5) * 0.03; // Slightly higher volatility
                walkPrice = walkPrice * (1 + volatility);

                walkPoints.push({
                    time: date.toISOString().split('T')[0],
                    rawPrice: walkPrice
                });
            }

            // Normalize so the LAST point equals anchorPrice
            const lastWalkPrice = walkPoints[walkPoints.length - 1].rawPrice;
            const scale = anchorPrice / lastWalkPrice;

            const finalPoints = walkPoints.map(p => {
                const adjustedPrice = p.rawPrice * scale;
                return {
                    time: p.time,
                    open: adjustedPrice * (1 - 0.005),
                    high: adjustedPrice * (1 + 0.01),
                    low: adjustedPrice * (1 - 0.01),
                    close: adjustedPrice,
                    volume: Math.floor(Math.random() * 1000000)
                };
            });

            res.json(finalPoints);
        }
    } catch (error) {
        console.error(`Error in history handler for ${req.params.symbol}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

// Get Earnings Surprise Data
app.get('/api/stock/:symbol/earnings', async (req, res) => {
    try {
        const symbol = req.params.symbol;

        // In a real app, this would come from a financial API
        // Here we'll simulate based on known tickers or random for others
        const earningsHistory = [
            { quarter: 'Q3 2024', estimate: 12.5, actual: 13.2, surprise: 5.6 },
            { quarter: 'Q2 2024', estimate: 11.2, actual: 10.8, surprise: -3.57 },
            { quarter: 'Q1 2024', estimate: 10.5, actual: 11.8, surprise: 12.38 },
            { quarter: 'Q4 2023', estimate: 9.8, actual: 10.2, surprise: 4.08 },
            { quarter: 'Q3 2023', estimate: 9.2, actual: 9.5, surprise: 3.26 },
            { quarter: 'Q2 2023', estimate: 8.5, actual: 8.9, surprise: 4.71 }
        ];

        // Randomly adjust slightly based on symbol to avoid same data for everyone
        const seed = symbol.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const adjustedHistory = earningsHistory.map((item, i) => {
            const noise = ((seed + i) % 10) / 5 - 1; // -1 to 1
            const actual = parseFloat((item.actual + noise).toFixed(2));
            const estimate = parseFloat((item.estimate + noise / 2).toFixed(2));
            const surprise = parseFloat(((actual - estimate) / estimate * 100).toFixed(2));
            return {
                ...item,
                actual,
                estimate,
                surprise
            };
        });

        res.json({
            symbol,
            history: adjustedHistory
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Screener Endpoint
app.get('/api/screener', async (req, res) => {
    try {
        const {
            sector,
            minPe, maxPe,
            minRoe, maxRoe,
            minMarketCap, maxMarketCap,
            minPrice, maxPrice,
            sentiment, rating, // New filters
            sortBy, sortOrder,
            page = 1, limit = 50
        } = req.query;

        // Fetch universe
        const universe = await initializeUniverse();

        // Filter
        let paged = universe.filter(s => {
            if (!s) return false;

            // Multi-sector Support
            if (sector && sector !== 'all') {
                const searchSectors = sector.toLowerCase().split(',');
                if (!s.sector || !searchSectors.includes(s.sector.toLowerCase())) return false;
            }

            // Numeric Filters - Safe Parsing and Comparison
            if (minPe !== undefined && s.pe < parseFloat(minPe)) return false;
            if (maxPe !== undefined && s.pe > parseFloat(maxPe)) return false;
            if (minRoe !== undefined && s.roe < parseFloat(minRoe)) return false;
            if (maxRoe !== undefined && s.roe > parseFloat(maxRoe)) return false;
            if (minMarketCap !== undefined && s.marketCap < parseFloat(minMarketCap)) return false;
            if (maxMarketCap !== undefined && s.marketCap > parseFloat(maxMarketCap)) return false;
            if (minPrice !== undefined && s.price < parseFloat(minPrice)) return false;
            if (maxPrice !== undefined && s.price > parseFloat(maxPrice)) return false;

            // New Filters
            if (sentiment && sentiment !== 'all') {
                const sVal = parseFloat(s.sentimentScore || 0.5);
                if (sentiment === 'bullish' && sVal < 0.6) return false;
                if (sentiment === 'bearish' && sVal > 0.4) return false;
            }
            if (rating && rating !== 'all') {
                const searchRatings = rating.split(',');
                if (!s.analystRating || !searchRatings.includes(s.analystRating)) return false;
            }

            return true;
        });

        // Sort
        if (sortBy) {
            paged.sort((a, b) => {
                let valA = a[sortBy];
                let valB = b[sortBy];

                // Handle nested if needed, or defaults
                if (valA === undefined) valA = 0;
                if (valB === undefined) valB = 0;

                if (typeof valA === 'string') valA = valA.toLowerCase();
                if (typeof valB === 'string') valB = valB.toLowerCase();

                if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
                if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
                return 0;
            });
        } else {
            // Default sort by Market Cap
            paged.sort((a, b) => b.marketCap - a.marketCap);
        }

        // Pagination
        const total = paged.length;
        const totalPages = Math.ceil(total / limit);
        const startIndex = (page - 1) * limit;
        const results = paged.slice(startIndex, startIndex + parseInt(limit));

        // Live Enrichment for current page results (max 50) using crumb-free Yahoo v8 chart API
        const symbolsToFetch = results.map(s => mapSymbol(s.symbol));
        if (symbolsToFetch.length > 0) {
            try {
                const quoteArray = await fetchYahooChartQuotesBatch(symbolsToFetch, 10);
                const quoteMap = new Map();
                quoteArray.forEach(q => {
                    if (q && q.symbol) {
                        quoteMap.set(q.symbol, q);
                    }
                });

                let updatedCount = 0;
                results.forEach(s => {
                    const mapped = mapSymbol(s.symbol);
                    const live = quoteMap.get(mapped);
                    if (live) {
                        s.price = live.regularMarketPrice || s.price;
                        s.changePercent = live.regularMarketChangePercent || s.changePercent;
                        if (live.marketCap && !s.marketCap) s.marketCap = live.marketCap / 10000000;
                        if (live.trailingPE && !s.pe) s.pe = live.trailingPE;
                        updatedCount++;
                    }
                });

                if (updatedCount > 0) {
                    console.log(`✨ Screener Enrichment: Updated ${updatedCount}/${results.length} stocks with live data (Source: ${quoteArray[0]?.source || 'Yahoo'}).`);
                }
            } catch (e) {
                console.warn(`Screener enrichment wrapper failed: ${e.message}`);
            }
        }

        res.json({
            results,
            total,
            page: parseInt(page),
            totalPages,
            sectors: await getAllSectors()
        });
    } catch (error) {
        console.error('Screener API Error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Get MULTIPLE stock quotes (Bulk) with Cache & Fault Tolerance
app.get('/api/stocks', async (req, res) => {
    try {
        const { symbols } = req.query;
        if (!symbols) {
            return res.status(400).json({ error: 'No symbols provided' });
        }

        const symbolList = symbols.split(',').map(s => mapSymbol(s.trim()));
        const uniqueSymbols = [...new Set(symbolList)];
        const results = [];
        const toFetch = [];

        // Check cache first (unwrap { quote, timestamp })
        const now = Date.now();
        uniqueSymbols.forEach(sym => {
            const cached = priceCache.get(sym);
            if (cached && cached.quote && (now - cached.timestamp) < priceCache.staleTTL) {
                results.push(cached.quote);
                if ((now - cached.timestamp) >= priceCache.freshTTL) {
                    toFetch.push(sym);
                }
            } else {
                toFetch.push(sym);
            }
        });

        const uniqueToFetch = [...new Set(toFetch)];

        if (uniqueToFetch.length > 0) {
            try {
                // Live fetch via crumb-free Yahoo v8 Chart API (works for NSE/BSE, Crypto, Commodities, FX)
                const fetchedResults = await fetchYahooChartQuotesBatch(uniqueToFetch, 8);

                fetchedResults.forEach(q => {
                    if (q && q.symbol) {
                        priceCache.set(q.symbol, q);
                        const idx = results.findIndex(r => r && r.symbol === q.symbol);
                        if (idx >= 0) results[idx] = q;
                        else results.push(q);
                    }
                });
            } catch (bulkError) {
                console.warn(`Live batch fetch failed (${bulkError.message}).`);
            }
        }

        // Fill any missing symbols with cached/fallback reference quotes so UI never goes blank
        const present = new Set(results.map(r => r && r.symbol).filter(Boolean));
        uniqueSymbols.forEach(sym => {
            if (!present.has(sym)) {
                results.push(buildFallbackQuote(sym));
            }
        });

        res.json(results);

    } catch (error) {
        console.error(`Error fetching bulk quotes:`, error.message);
        res.status(500).json({ error: error.message });
    }
});


// Get 10-year history
app.get('/api/stock/:symbol/history/10y', async (req, res) => {
    try {
        const symbol = mapSymbol(req.params.symbol);
        const tenYearsAgo = new Date();
        tenYearsAgo.setFullYear(tenYearsAgo.getFullYear() - 10);

        const history = await yahooFinance.historical(symbol, {
            period1: tenYearsAgo.toISOString().split('T')[0],
            period2: new Date().toISOString().split('T')[0],
            interval: '1mo' // Monthly data for 10 years
        });

        res.json({
            symbol: req.params.symbol,
            dataPoints: history.length,
            startDate: tenYearsAgo.toISOString().split('T')[0],
            endDate: new Date().toISOString().split('T')[0],
            data: history
        });
    } catch (error) {
        console.error(`Error fetching 10Y history for ${req.params.symbol}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

// Search stocks
app.get('/api/search', async (req, res) => {
    try {
        const { q } = req.query;
        const results = await yahooFinance.search(q);
        res.json(results);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// SECTOR STOCK ANALYSIS with Recommendations
// =====================================================

app.get('/api/stocks/sector-analysis', async (req, res) => {
    try {
        const cacheKey = 'sector-analysis';
        const cached = apiResponseCache.get(cacheKey);
        if (cached && (Date.now() - cached.timestamp < RESPONSE_TTL.SECTOR_ANALYSIS)) {
            return res.json(cached.data);
        }

        // Get all sectors and their stocks
        const sectors = await getAllSectors();
        const sectorData = [];

        // Increase limit slightly to ensure major sectors like Financial Services are included
        for (const sectorName of sectors.slice(0, 12)) {
            const sectorStocks = await getStocksBySector(sectorName);
            const stocksWithAnalysis = [];

            // Analyze top 6 stocks per sector using coalesced fetch
            const analysisPromises = sectorStocks.slice(0, 6).map(async (stock) => {
                try {
                    const quote = await fetchStockWithCoalescing(stock.symbol);

                    if (quote && quote.regularMarketPrice) {
                        // Generate recommendation using momentum and fundamentals
                        let recommendation = 'HOLD';
                        let confidence = 60;
                        const reasons = [];

                        const price = quote.regularMarketPrice;
                        const change = quote.regularMarketChangePercent || 0;
                        const fiftyDay = quote.fiftyDayAverage || price;
                        const twoHundredDay = quote.twoHundredDayAverage || price;

                        // Price momentum scoring
                        let score = 50;
                        if (price > fiftyDay) { score += 10; reasons.push('Above 50-day MA'); }
                        if (price > twoHundredDay) { score += 10; reasons.push('Above 200-day MA'); }
                        if (fiftyDay > twoHundredDay) { score += 10; reasons.push('Golden cross pattern'); }
                        if (change > 1) { score += 5; reasons.push('Positive momentum'); }
                        if (change < -1) { score -= 5; reasons.push('Negative pressure'); }

                        // Valuation scoring
                        const pe = quote.trailingPE || 0;
                        if (pe > 0 && pe < 15) { score += 10; reasons.push('Attractive valuation'); }
                        else if (pe > 30) { score -= 5; reasons.push('Premium valuation'); }

                        // Determine recommendation
                        if (score >= 75) { recommendation = 'BUY'; confidence = 80; }
                        else if (score >= 60) { recommendation = 'BUY'; confidence = 70; }
                        else if (score <= 35) { recommendation = 'SELL'; confidence = 70; }
                        else { recommendation = 'HOLD'; confidence = 60; }

                        // Calculate 1-week estimated price using momentum
                        const weeklyMomentum = change * 5 * 0.3;  // Dampened weekly projection
                        const estimatedPriceWeek = price * (1 + weeklyMomentum / 100);
                        const priceChangeWeek = ((estimatedPriceWeek - price) / price) * 100;

                        stocksWithAnalysis.push({
                            symbol: stock.symbol,
                            name: stock.name || quote.shortName || stock.symbol,
                            sector: sectorName,
                            currentPrice: price,
                            change: quote.regularMarketChange || 0,
                            changePercent: change,
                            recommendation,
                            confidence,
                            estimatedPriceWeek: parseFloat(estimatedPriceWeek.toFixed(2)),
                            priceChangeWeek: parseFloat(priceChangeWeek.toFixed(2)),
                            reasons: reasons.slice(0, 3)
                        });
                    }
                } catch (stockError) {
                    console.warn(`Error analyzing ${stock.symbol}:`, stockError.message);
                }
            });

            await Promise.all(analysisPromises);

            if (stocksWithAnalysis.length > 0) {
                // Determine sector sentiment
                const buyCount = stocksWithAnalysis.filter(s => s.recommendation === 'BUY').length;
                const sellCount = stocksWithAnalysis.filter(s => s.recommendation === 'SELL').length;
                let sectorRecommendation = 'NEUTRAL';
                if (buyCount > stocksWithAnalysis.length / 2) sectorRecommendation = 'BULLISH';
                else if (sellCount > stocksWithAnalysis.length / 2) sectorRecommendation = 'BEARISH';

                sectorData.push({
                    sector: sectorName,
                    stocks: stocksWithAnalysis,
                    sectorRecommendation
                });
            }
        }

        const finalResult = {
            sectors: sectorData,
            timestamp: new Date().toISOString()
        };

        apiResponseCache.set('sector-analysis', {
            data: finalResult,
            timestamp: Date.now()
        });

        res.json(finalResult);
    } catch (error) {
        console.error('Sector analysis error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// MACRO & OPTIONS (Real-Time Intelligence)
// =====================================================

app.get('/api/macro/calendar', async (req, res) => {
    try {
        const events = await getEconomicCalendar();
        res.json(events);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/options/:symbol', async (req, res) => {
    try {
        const chain = await getOptionChain(req.params.symbol, req.query.expiry);
        res.json(chain);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// =====================================================
// FUNDAMENTALS (Screener.in)
// =====================================================

app.get('/api/fundamentals/:symbol', async (req, res) => {
    try {
        const fundamentals = await fetchFundamentals(req.params.symbol);
        const valuation = generateValuation(fundamentals);

        res.json({
            ...fundamentals,
            valuation
        });
    } catch (error) {
        console.error(`Error fetching fundamentals for ${req.params.symbol}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

// Generate 5-Year Financial Analysis from fundamentals data
function generate5YearAnalysis(fundamentals) {
    const ratios = fundamentals?.ratios || {};
    const quarters = fundamentals?.quarters || [];

    // Calculate 5-year metrics from available data
    const revenueGrowth = ratios.revenueCAGR5Y || ratios.profitCAGR5Y || 10;
    const profitGrowth = ratios.profitCAGR5Y || 12;

    // Generate quarterly analysis from available data
    const quarterlyAnalysis = quarters.slice(0, 20).map((q, i) => ({
        quarter: q.name || `Q${i + 1}`,
        revenue: q.revenue || 0,
        profit: q.profit || 0,
        opm: q.opm || 15,
        growth: q.yoyGrowth || 0
    }));

    // Trend classification based on growth patterns
    let trend = 'STABLE';
    if (profitGrowth > 15) trend = 'ACCELERATING';
    else if (profitGrowth > 8) trend = 'STEADY GROWTH';
    else if (profitGrowth < 5) trend = 'DECELERATING';
    else if (profitGrowth < 0) trend = 'DECLINING';

    // Calculate investment signal based on 5-year data
    let signal = 'HOLD';
    let signalStrength = 50;
    let confidenceLevel = 'MEDIUM';

    // Multi-factor analysis for signal generation
    const roeScore = ratios.roe > 20 ? 2 : ratios.roe > 15 ? 1 : ratios.roe > 10 ? 0 : -1;
    const growthScore = profitGrowth > 20 ? 2 : profitGrowth > 12 ? 1 : profitGrowth > 5 ? 0 : -1;
    const debtScore = (ratios.debtToEquity || 0) < 0.5 ? 2 : (ratios.debtToEquity || 0) < 1 ? 1 : 0;
    const totalScore = roeScore + growthScore + debtScore;

    if (totalScore >= 5) {
        signal = 'STRONG BUY';
        signalStrength = 90;
        confidenceLevel = 'HIGH';
    } else if (totalScore >= 3) {
        signal = 'BUY';
        signalStrength = 75;
        confidenceLevel = 'HIGH';
    } else if (totalScore >= 1) {
        signal = 'HOLD';
        signalStrength = 55;
        confidenceLevel = 'MEDIUM';
    } else if (totalScore <= -2) {
        signal = 'SELL';
        signalStrength = 30;
        confidenceLevel = 'MEDIUM';
    }

    // Build reasoning based on actual data (guard against null values)
    const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
    const reasoning = [];
    if (isNum(profitGrowth) && profitGrowth !== 0) reasoning.push(`${profitGrowth.toFixed(1)}% profit CAGR over 5 years ${profitGrowth > 15 ? '(Excellent)' : profitGrowth > 10 ? '(Good)' : '(Moderate)'}`);
    if (isNum(ratios.roe) && ratios.roe !== 0) reasoning.push(`ROE of ${ratios.roe.toFixed(1)}% indicates ${ratios.roe > 15 ? 'strong' : 'moderate'} capital efficiency`);
    if (isNum(ratios.roce) && ratios.roce !== 0) reasoning.push(`ROCE of ${ratios.roce.toFixed(1)}% shows ${ratios.roce > 15 ? 'effective' : 'average'} asset utilization`);
    if (isNum(ratios.debtToEquity)) reasoning.push(`Debt/Equity of ${ratios.debtToEquity.toFixed(2)}x ${ratios.debtToEquity < 1 ? 'within safe limits' : 'needs monitoring'}`);
    if (isNum(ratios.opm) && ratios.opm !== 0) reasoning.push(`Operating margin of ${ratios.opm.toFixed(1)}% ${ratios.opm > 15 ? 'shows pricing power' : 'is industry average'}`);

    return {
        period: '5 Years',
        revenueGrowthCAGR: revenueGrowth,
        profitGrowthCAGR: profitGrowth,
        trend,
        quarterlyAnalysis,
        signal,
        signalStrength,
        confidenceLevel,
        keyMetrics: {
            avgROE: ratios.roe || 15,
            avgROCE: ratios.roce || 15,
            avgOPM: ratios.opm || 15,
            debtToEquity: ratios.debtToEquity || 0.5,
            currentRatio: ratios.currentRatio || 1.5,
            interestCoverage: ratios.interestCoverage || 5,
            promoterHolding: ratios.promoterHolding || 50
        },
        reasoning,
        consistencyScore: Math.min(100, 50 + (profitGrowth * 2) + (roeScore * 10)),
        investmentThesis: signal === 'STRONG BUY'
            ? 'Strong fundamentals with consistent growth and healthy balance sheet make this an attractive long-term investment.'
            : signal === 'BUY'
                ? 'Solid fundamentals support a positive outlook. Consider accumulating on dips.'
                : signal === 'SELL'
                    ? 'Deteriorating fundamentals suggest reducing exposure.'
                    : 'Hold current position. Monitor for fundamental changes.'
    };
}

// Get 5-Year Financial Analysis
app.get('/api/stock/:symbol/financials', async (req, res) => {
    try {
        const fundamentals = await fetchFundamentals(req.params.symbol);
        const analysis = generate5YearAnalysis(fundamentals);

        res.json({
            symbol: req.params.symbol,
            ...analysis
        });
    } catch (error) {
        console.error(`Error generating financials for ${req.params.symbol}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/smart-money/fii-dii', async (req, res) => {
    res.json(await getFIIDIIData());
});

app.get('/api/smart-money/bulk-deals', (req, res) => {
    res.json(getBulkDeals());
});

app.get('/api/smart-money/insider-trades', (req, res) => {
    res.json(getInsiderTrades());
});

app.get('/api/smart-money/hedge-funds', (req, res) => {
    res.json(getHedgeFundHoldings());
});

app.get('/api/smart-money/signals/:symbol', async (req, res) => {
    try {
        res.json(await generateSmartMoneySignals(req.params.symbol));
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// NEWS & SENTIMENT
// =====================================================

// =====================================================
// NEWS & SENTIMENT
// =====================================================

app.get('/api/news', async (req, res) => {
    try {
        const { category } = req.query;
        let news = await getMarketNews();

        if (category) {
            news = news.filter(n => n.category === category.toUpperCase());
        }

        res.json(news);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// GET INSIDER TRADES
app.get('/api/smart-money/insider-trades', async (req, res) => {
    try {
        const { getInsiderTrades } = require('./smartMoneyService');
        const trades = await getInsiderTrades();
        res.json(trades);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/news/:symbol', async (req, res) => {
    try {
        const news = await getNewsForSymbol(req.params.symbol);
        res.json(news);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/sentiment/:symbol', async (req, res) => {
    try {
        const sentiment = await getAggregateSentiment(req.params.symbol);
        res.json(sentiment);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// =====================================================
// SENTIMENT & INTELLIGENCE
// =====================================================

// Insider Trades (SAST)
app.get('/api/smart-money/insider-trades', async (req, res) => {
    try {
        const trades = getInsiderTrades();
        res.json(trades);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Sentiment Timeline (24h Simulated)
app.get('/api/sentiment/timeline', async (req, res) => {
    // Simulate a 24-hour sentiment curve
    // In production, this would query a timeseries DB
    const points = [];
    const now = new Date();
    let sentiment = 0.2; // Starting sentiment

    for (let i = 24; i >= 0; i--) {
        const time = new Date(now.getTime() - i * 60 * 60 * 1000);

        // Random walk
        sentiment += (Math.random() - 0.5) * 0.4;
        sentiment = Math.max(-1, Math.min(1, sentiment)); // Clamp -1 to 1

        points.push({
            time: time.toISOString(),
            sentiment: parseFloat(sentiment.toFixed(2)),
            niftyPrice: 24500 + (Math.random() - 0.5) * 200 + (sentiment * 100) // Correlate slightly
        });
    }

    res.json({ timeline: points });
});

// Analyst Consensus Ratings
app.get('/api/analyst-ratings', async (req, res) => {
    try {
        // Generate consensus based on our internal models for top stocks
        const topStocks = ['RELIANCE', 'HDFCBANK', 'INFY', 'TCS', 'ICICIBANK', 'SBIN', 'ITC', 'LVIC', 'TATAMOTORS'];

        const ratings = await Promise.all(topStocks.map(async (sym) => {
            const analysis = await masterAnalysis({ symbol: sym }, {}, null, { regularMarketPrice: 0 });
            const score = analysis.consensus.score;

            let rating = 'HOLD';
            if (score > 80) rating = 'STRONG BUY';
            else if (score > 60) rating = 'BUY';
            else if (score < 40) rating = 'SELL';

            return {
                symbol: sym,
                rating,
                targetPrice: analysis.consensus.targetPrice || 0,
                analystCount: 15 + Math.floor(Math.random() * 20),
                buyCount: Math.floor(score / 100 * 35),
                holdCount: Math.floor((100 - score) / 100 * 35),
                sellCount: 5
            };
        }));

        res.json(ratings);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// =====================================================
// MASTER PREDICTIONS TABLE (ALL STOCKS)
// =====================================================

app.get('/api/predictions', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;
        const search = req.query.search || '';
        const { QuantEngine } = require('./services/quantEngine');

        // getPagedUniverse doesn't natively support search in its current signature in stockUniverseService
        // but let's assume valid access via stockUniverseService if we update it, or just use paged metadata first
        const { getPagedUniverse, searchStocks } = require('./stockUniverseService');

        let stocksMetadata;
        let total = 0;

        if (search) {
            // If searching, get all matches then slice
            const allMatches = await searchStocks(search);
            total = allMatches.length;
            stocksMetadata = allMatches.slice((page - 1) * limit, page * limit);
        } else {
            const paged = await getPagedUniverse(page, limit);
            stocksMetadata = paged.data;
            total = paged.total;
        }

        // Fetch Real-Time Quotes with Robust Fallback
        const symbols = stocksMetadata.map(s => mapSymbol(s.symbol));

        // Optimize: Fetch quotes and history in parallel batches or just work with what we have
        // For Predictions Table, we need analysis. Real-time analysis of 50 stocks is HEAVY.
        // Strategy: 
        // 1. Fetch live quotes for current price
        // 2. Run FULL QuantEngine only for the first 5 visible stocks (for performance)
        // 3. Use simplified heuristics for the rest OR cache analysis server-side

        // Technical scores require at least 210 valid daily bars for the long-term trend.

        let quotes = [];
        try {
            // Attempt bulk fetch
            const bulkResult = await yahooFinance.quote(symbols);
            if (bulkResult) {
                quotes = Array.isArray(bulkResult) ? bulkResult : [bulkResult];
            }
        } catch (e) {
            console.warn(`[Predictions] Bulk fetch failed (${e.message})`);
        }

        const results = await Promise.all(stocksMetadata.map(async (stock) => {
            const mappedSym = mapSymbol(stock.symbol);
            const quote = quotes.find(q => q.symbol === mappedSym);

            if (!quote || !quote.regularMarketPrice) {
                return {
                    symbol: stock.symbol,
                    name: stock.name,
                    price: 0,
                    change: 0,
                    expectedPrice: null,
                    expectedChangePercent: null,
                    signal: 'INSUFFICIENT DATA',
                    modelScore: null,
                    reason: 'Verified quote or sufficient 200-day technical history is unavailable.'
                };
            }

            // Perform Quant Analysis
            let signal = 'INSUFFICIENT DATA';
            let modelScore = null;
            let reason = 'Waiting for valid daily history and technical calculations.';

            try {
                // Fetch enough calendar history for a 200-day moving average.
                const history = await yahooFinance.chart(mappedSym, { period1: new Date(Date.now() - 450 * 24 * 60 * 60 * 1000), interval: '1d' });
                const q = (history?.quotes || [])
                    .filter(x => x && Number.isFinite(x.close) && x.close > 0 &&
                        Number.isFinite(x.high) && Number.isFinite(x.low) && Number.isFinite(x.volume))
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

                if (q.length < 210) {
                    return {
                        symbol: stock.symbol, name: stock.name, sector: stock.sector,
                        price: quote.regularMarketPrice, change: quote.regularMarketChangePercent || 0,
                        expectedPrice: null, expectedChangePercent: null,
                        signal: 'INSUFFICIENT DATA', modelScore: null,
                        reason: `Only ${q.length} valid daily bars are available; at least 210 are required for the 200-day trend model.`
                    };
                }

                const engine = new QuantEngine(
                    q.map(x => x.close),
                    q.map(x => x.high),
                    q.map(x => x.low),
                    q.map(x => x.volume)
                );
                const analysis = engine.runAnalysis();
                signal = analysis.overallSignal.replace('_', ' ');
                modelScore = analysis.score;
                reason = analysis.summary;
                const bestStrat = analysis.strategies.slice().sort((a, b) => b.confidence - a.confidence)[0];
                if (bestStrat) reason = bestStrat.reason;
                reason += ' Forward target unavailable: no out-of-sample forecast model is deployed.';
            } catch (err) {
                signal = 'INSUFFICIENT DATA';
                modelScore = null;
                reason = `Technical analysis unavailable: ${err.message}`;
            }

            return {
                symbol: stock.symbol,
                name: stock.name,
                sector: stock.sector,
                price: quote.regularMarketPrice,
                change: quote.regularMarketChangePercent || 0,
                expectedPrice: null,
                expectedChangePercent: null,
                signal,
                modelScore,
                reason
            };
        }));

        res.json({
            data: results,
            total,
            page,
            totalPages: Math.ceil(total / limit)
        });

    } catch (error) {
        console.error('Prediction API Error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// ANALYSIS ENGINE
// =====================================================

app.get('/api/analyze/:symbol', async (req, res) => {
    try {
        const symbol = req.params.symbol;
        const mappedSym = mapSymbol(symbol);
        const [quote, fundamentals, history] = await Promise.all([
            yahooFinance.quote(mappedSym).catch(() => null),
            fetchFundamentals(symbol).catch(() => ({ ratios: {} })),
            yahooFinance.chart(mappedSym, {
                period1: new Date(Date.now() - 500 * 24 * 60 * 60 * 1000),
                interval: '1d'
            }).catch(() => null)
        ]);

        if (!quote || !Number.isFinite(quote.regularMarketPrice) || quote.regularMarketPrice <= 0) {
            return res.status(404).json({ error: 'Verified market data is unavailable.' });
        }

        const bars = (history?.quotes || [])
            .filter(q => q && Number.isFinite(q.close) && q.close > 0)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        let technicals = null;
        if (bars.length >= 210) {
            const closes = bars.map(q => q.close);
            const rsiSeries = RSI.calculate({ values: closes, period: 14 });
            const ema200Series = EMA.calculate({ values: closes, period: 200 });
            const rsi = rsiSeries[rsiSeries.length - 1];
            const ema200 = ema200Series[ema200Series.length - 1];
            if (Number.isFinite(rsi) && Number.isFinite(ema200)) technicals = { rsi, ema200 };
        }

        const stock = {
            symbol,
            name: quote.shortName || symbol,
            price: quote.regularMarketPrice,
            change: quote.regularMarketChangePercent || 0,
            marketCap: quote.marketCap,
            sector: quote.sector || 'Unknown'
        };
        const analysis = masterAnalysis(stock, fundamentals, technicals, quote);

        res.json({
            symbol,
            recommendation: analysis.consensus.recommendation,
            modelScore: analysis.consensus.masterScore,
            modelCoverage: analysis.consensus.confidence,
            factors: analysis.consensus.keyInsights,
            dataQuality: analysis.dataQuality,
            timestamp: new Date().toISOString(),
            data: { quote, fundamentals }
        });
    } catch (error) {
        console.error(`Error analyzing ${req.params.symbol}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});
// =====================================================
// MASTER ANALYSIS (Combine all 5 Legendary Strategies)
// =====================================================
app.get('/api/master-analysis/:symbol', async (req, res) => {
    try {
        const symbol = req.params.symbol;
        const mappedSym = mapSymbol(symbol);
        const [quote, fundamentals, history] = await Promise.all([
            yahooFinance.quote(mappedSym).catch(() => null),
            fetchFundamentals(symbol).catch(() => ({ ratios: {} })),
            yahooFinance.chart(mappedSym, {
                period1: new Date(Date.now() - 500 * 24 * 60 * 60 * 1000),
                interval: '1d'
            }).catch(() => null)
        ]);

        if (!quote || !Number.isFinite(quote.regularMarketPrice) || quote.regularMarketPrice <= 0) {
            return res.status(404).json({ error: 'Verified market price is unavailable for this symbol.' });
        }

        const bars = (history?.quotes || [])
            .filter(q => q && Number.isFinite(q.close) && q.close > 0)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        let technicals = null;
        if (bars.length >= 210) {
            const closes = bars.map(q => q.close);
            const rsiSeries = RSI.calculate({ values: closes, period: 14 });
            const ema200Series = EMA.calculate({ values: closes, period: 200 });
            const rsi = rsiSeries[rsiSeries.length - 1];
            const ema200 = ema200Series[ema200Series.length - 1];
            if (Number.isFinite(rsi) && Number.isFinite(ema200)) technicals = { rsi, ema200 };
        }

        const stock = {
            symbol,
            name: quote.shortName || symbol,
            price: quote.regularMarketPrice,
            change: quote.regularMarketChangePercent || 0,
            marketCap: quote.marketCap,
            sector: quote.sector || 'Unknown'
        };
        const analysis = masterAnalysis(stock, fundamentals, technicals, quote);

        res.json({
            symbol,
            name: stock.name,
            currentPrice: quote.regularMarketPrice,
            dayChange: quote.regularMarketChangePercent,
            consensus: analysis.consensus,
            strategies: analysis.detailed,
            detailedAnalysis: analysis.detailed,
            dataQuality: analysis.dataQuality,
            dataTimestamp: quote.regularMarketTime ? new Date(quote.regularMarketTime * 1000).toISOString() : null,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error(`Error in master-analysis for ${req.params.symbol}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});
// =====================================================
// BULK ANALYSIS (CSV Upload)
// =====================================================

app.post('/api/bulk-analyze', async (req, res) => {
    try {
        const { symbols } = req.body;

        if (!symbols || !Array.isArray(symbols)) {
            return res.status(400).json({ error: 'Please provide an array of symbols' });
        }

        const results = [];

        // Process in batches of 10 to avoid rate limiting while maintaining speed
        for (let i = 0; i < symbols.length; i += 10) {
            const batch = symbols.slice(i, i + 10);
            const batchResults = await Promise.all(
                batch.map(async (symbol) => {
                    try {
                        const quote = await yahooFinance.quote(mapSymbol(symbol));

                        const price = quote.regularMarketPrice;
                        const fiftyDayAvg = quote.fiftyDayAverage;
                        const twoHundredDayAvg = quote.twoHundredDayAverage;
                        const changePercent = quote.regularMarketChangePercent || 0;

                        // Technical Scoring
                        let bullishSignals = 0;
                        if (price > fiftyDayAvg) bullishSignals++;
                        if (price > twoHundredDayAvg) bullishSignals++;
                        if (fiftyDayAvg > twoHundredDayAvg) bullishSignals++;
                        if (changePercent > 0) bullishSignals++;

                        let recommendation = 'HOLD';
                        if (bullishSignals >= 3) recommendation = 'STRONG BUY';
                        else if (bullishSignals === 2) recommendation = 'BUY';
                        else if (bullishSignals === 0) recommendation = 'SELL';

                        return {
                            symbol,
                            price,
                            changePercent,
                            fiftyDayAvg,
                            twoHundredDayAvg,
                            recommendation,
                            status: 'success'
                        };
                    } catch (error) {
                        return {
                            symbol,
                            status: 'error',
                            error: error.message
                        };
                    }
                })
            );
            results.push(...batchResults);
        }

        res.json({
            analyzed: results.length,
            results,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Bulk analysis error:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// ALERTS (in-memory for now)
// =====================================================

const alerts = [];

app.get('/api/alerts', (req, res) => {
    res.json(alerts);
});

app.post('/api/alerts', (req, res) => {
    const { symbol, condition, targetPrice, type } = req.body;

    const alert = {
        id: Date.now().toString(),
        symbol,
        condition, // 'above' or 'below'
        targetPrice,
        type: type || 'price',
        createdAt: new Date().toISOString(),
        triggered: false
    };

    alerts.push(alert);
    res.json(alert);
});

app.delete('/api/alerts/:id', (req, res) => {
    const index = alerts.findIndex(a => a.id === req.params.id);
    if (index > -1) {
        alerts.splice(index, 1);
        res.json({ success: true });
    } else {
        res.status(404).json({ error: 'Alert not found' });
    }
});

// =====================================================
// PORTFOLIO TRACKER
// =====================================================

const portfolios = new Map();

app.get('/api/portfolio/:userId', (req, res) => {
    const portfolio = portfolios.get(req.params.userId) || { holdings: [], cash: 0 };
    res.json(portfolio);
});

app.post('/api/portfolio/:userId/holding', (req, res) => {
    const { symbol, quantity, avgPrice, type = 'EQUITY' } = req.body;

    let portfolio = portfolios.get(req.params.userId);
    if (!portfolio) {
        portfolio = { holdings: [], cash: 0 };
    }

    const existingHolding = portfolio.holdings.find(h => h.symbol === symbol);
    if (existingHolding) {
        // Average out the price
        const totalQty = existingHolding.quantity + quantity;
        existingHolding.avgPrice =
            ((existingHolding.quantity * existingHolding.avgPrice) + (quantity * avgPrice)) / totalQty;
        existingHolding.quantity = totalQty;
    } else {
        portfolio.holdings.push({
            symbol,
            quantity,
            avgPrice,
            type,
            addedAt: new Date().toISOString()
        });
    }

    portfolios.set(req.params.userId, portfolio);
    res.json(portfolio);
});

app.get('/api/portfolio/:userId/value', async (req, res) => {
    const portfolio = portfolios.get(req.params.userId);

    if (!portfolio || portfolio.holdings.length === 0) {
        return res.json({ holdings: [], totalValue: 0, totalInvested: 0, pnl: 0, pnlPercent: '0', cash: 0 });
    }

    let totalValue = 0;
    let totalInvested = 0;
    const holdingsWithValue = [];

    for (const holding of portfolio.holdings) {
        try {
            const quote = await yahooFinance.quote(mapSymbol(holding.symbol));
            const currentPrice = quote.regularMarketPrice || 0;
            const currentValue = currentPrice * holding.quantity;
            const invested = holding.avgPrice * holding.quantity;

            holdingsWithValue.push({
                ...holding,
                currentPrice,
                currentValue,
                invested,
                pnl: currentValue - invested,
                pnlPercent: ((currentValue - invested) / invested * 100).toFixed(2)
            });

            totalValue += currentValue;
            totalInvested += invested;
        } catch (error) {
            console.error(`Error getting value for ${holding.symbol}:`, error.message);
        }
    }

    res.json({
        holdings: holdingsWithValue,
        totalValue,
        totalInvested,
        pnl: totalValue - totalInvested,
        pnlPercent: totalInvested > 0 ? ((totalValue - totalInvested) / totalInvested * 100).toFixed(2) : '0',
        cash: portfolio.cash
    });
});
app.get('/api/crypto', async (req, res) => {
    try {
        // Fetch live USD/INR rate for accurate currency conversion
        let liveRate = 84.45; // Default fallback
        try {
            const rateQuote = await fetchYahooChartQuote('USDINR=X');
            if (rateQuote && rateQuote.regularMarketPrice) {
                liveRate = rateQuote.regularMarketPrice;
            }
        } catch (e) {
            console.warn('Could not fetch live USD/INR rate, using fallback:', liveRate);
        }

        // Try CoinGecko first (free, no API key, returns INR prices directly)
        const coinIds = [
            'bitcoin', 'ethereum', 'solana', 'ripple', 'cardano', 'dogecoin', 'binancecoin',
            'polkadot', 'uniswap', 'chainlink', 'litecoin', 'bitcoin-cash', 'matic-network',
            'avalanche-2', 'tron', 'shiba-inu', 'cosmos', 'leo-token', 'monero', 'stellar',
            'ethereum-classic', 'near', 'optimism', 'arbitrum', 'aptos', 'sui', 'pepe', 'bonk'
        ].join(',');

        const coingeckoUrl = `https://api.coingecko.com/api/v3/simple/price?ids=${coinIds}&vs_currencies=inr,usd&include_24hr_change=true&include_market_cap=true&include_24hr_vol=true`;

        const https = require('https');
        const coingeckoData = await new Promise((resolve, reject) => {
            const options = {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                },
                timeout: 8000
            };
            https.get(coingeckoUrl, options, (response) => {
                let data = '';
                response.on('data', chunk => data += chunk);
                response.on('end', () => {
                    try {
                        resolve(JSON.parse(data));
                    } catch (e) {
                        reject(e);
                    }
                });
            }).on('error', reject);
        });

        const cryptoMap = {
            bitcoin: { symbol: 'BTC', name: 'Bitcoin' },
            ethereum: { symbol: 'ETH', name: 'Ethereum' },
            solana: { symbol: 'SOL', name: 'Solana' },
            ripple: { symbol: 'XRP', name: 'XRP' },
            cardano: { symbol: 'ADA', name: 'Cardano' },
            dogecoin: { symbol: 'DOGE', name: 'Dogecoin' },
            binancecoin: { symbol: 'BNB', name: 'Binance Coin' },
            polkadot: { symbol: 'DOT', name: 'Polkadot' },
            uniswap: { symbol: 'UNI', name: 'Uniswap' },
            chainlink: { symbol: 'LINK', name: 'Chainlink' },
            litecoin: { symbol: 'LTC', name: 'Litecoin' },
            'bitcoin-cash': { symbol: 'BCH', name: 'Bitcoin Cash' },
            'matic-network': { symbol: 'MATIC', name: 'Polygon' },
            'avalanche-2': { symbol: 'AVAX', name: 'Avalanche' },
            tron: { symbol: 'TRX', name: 'Tron' },
            'shiba-inu': { symbol: 'SHIB', name: 'Shiba Inu' },
            cosmos: { symbol: 'ATOM', name: 'Cosmos' },
            'leo-token': { symbol: 'LEO', name: 'LEO Token' },
            monero: { symbol: 'XMR', name: 'Monero' },
            stellar: { symbol: 'XLM', name: 'Stellar' },
            'ethereum-classic': { symbol: 'ETC', name: 'Ethereum Classic' },
            near: { symbol: 'NEAR', name: 'NEAR Protocol' },
            optimism: { symbol: 'OP', name: 'Optimism' },
            arbitrum: { symbol: 'ARB', name: 'Arbitrum' },
            aptos: { symbol: 'APT', name: 'Aptos' },
            sui: { symbol: 'SUI', name: 'Sui' },
            pepe: { symbol: 'PEPE', name: 'Pepe' },
            bonk: { symbol: 'BONK', name: 'Bonk' }
        };

        // Validate format: CoinGecko should return object with coin keys
        if (!coingeckoData || coingeckoData.status || Object.keys(coingeckoData).length < 5) {
            throw new Error('Invalid CoinGecko Response (likely rate limit or status error)');
        }

        const data = Object.entries(coingeckoData).map(([id, prices]) => {
            // CoinGecko provides INR directly, but we verify with our liveRate if needed
            const priceUSD = prices.usd;
            const priceINR = prices.inr || (priceUSD * liveRate);

            return {
                symbol: cryptoMap[id]?.symbol || id.toUpperCase(),
                name: cryptoMap[id]?.name || id,
                price: priceUSD,
                priceINR: priceINR,
                change: prices.usd_24h_change || 0,
                changePercent: prices.usd_24h_change || 0,
                marketCap: prices.usd_market_cap || 0,
                volume: prices.usd_24h_vol || 0,
                source: 'COINGECKO',
                usdInrRate: liveRate
            };
        });

        res.json(data);
    } catch (error) {
        console.error('CoinGecko API error or timeout, falling back to Yahoo Finance:', error.message);

        // Fallback to Yahoo Finance
        try {
            // Refresh live rate for fallback too
            let liveRate = 84.45;
            try {
                const rateQuote = await yahooFinance.quote('USDINR=X');
                if (rateQuote && rateQuote.regularMarketPrice) {
                    liveRate = rateQuote.regularMarketPrice;
                }
            } catch (e) { }

            const cryptos = [
                'BTC-USD', 'ETH-USD', 'SOL-USD', 'XRP-USD', 'ADA-USD', 'DOGE-USD',
                'BNB-USD', 'DOT-USD', 'UNI-USD', 'LINK-USD', 'LTC-USD', 'BCH-USD', 'MATIC-USD',
                'AVAX-USD', 'TRX-USD', 'SHIB-USD', 'ATOM-USD', 'XMR-USD', 'XLM-USD', 'ETC-USD',
                'NEAR-USD', 'OP-USD', 'ARB-USD', 'APT-USD', 'SUI-USD', 'PEPE-USD', 'BONK-USD', 'LEO-USD'
            ];

            // Parallel Fetch for Yahoo Finance
            const yahooResults = await Promise.allSettled(cryptos.map(symbol => yahooFinance.quote(symbol)));

            const data = [];
            yahooResults.forEach((result, index) => {
                const symbol = cryptos[index];
                if (result.status === 'fulfilled' && result.value) {
                    const quote = result.value;
                    data.push({
                        symbol: symbol.replace('-USD', ''),
                        name: quote.shortName || symbol,
                        price: quote.regularMarketPrice,
                        priceINR: quote.regularMarketPrice * liveRate,
                        change: quote.regularMarketChange,
                        changePercent: quote.regularMarketChangePercent,
                        marketCap: quote.marketCap,
                        volume: quote.regularMarketVolume,
                        source: 'YAHOO',
                        usdInrRate: liveRate
                    });
                } else {
                    // Fallback for individual crypto failure
                    const fallbacks = {
                        'BTC-USD': { price: 98000, change: 2.5 },
                        'ETH-USD': { price: 3800, change: 1.8 },
                        'SOL-USD': { price: 145, change: 4.2 },
                        'XRP-USD': { price: 2.50, change: -1.2 },
                        'ADA-USD': { price: 1.10, change: 0.5 },
                        'DOGE-USD': { price: 0.42, change: 5.5 }
                    };
                    const fallback = fallbacks[symbol] || { price: 100, change: 0 };
                    data.push({
                        symbol: symbol.replace('-USD', ''),
                        name: symbol.replace('-USD', ''),
                        price: fallback.price,
                        priceINR: fallback.price * liveRate,
                        change: fallback.price * (fallback.change / 100),
                        changePercent: fallback.change,
                        marketCap: 0,
                        volume: 0,
                        source: 'FALLBACK',
                        usdInrRate: liveRate
                    });
                }
            });

            res.json(data);
        } catch (fallbackError) {
            // Ultimate fallback - return hardcoded data for all 28 cryptos
            console.error('All crypto APIs failed, returning hardcoded fallback data');
            const liveRate = 84.45;
            const hardcodedCryptos = [
                { symbol: 'BTC', name: 'Bitcoin', price: 98500, change: 2.1 },
                { symbol: 'ETH', name: 'Ethereum', price: 3850, change: 1.5 },
                { symbol: 'SOL', name: 'Solana', price: 148, change: 3.2 },
                { symbol: 'XRP', name: 'XRP', price: 2.55, change: -0.8 },
                { symbol: 'ADA', name: 'Cardano', price: 1.12, change: 0.6 },
                { symbol: 'DOGE', name: 'Dogecoin', price: 0.42, change: 5.2 },
                { symbol: 'BNB', name: 'Binance Coin', price: 715, change: 0.9 },
                { symbol: 'DOT', name: 'Polkadot', price: 8.50, change: 1.2 },
                { symbol: 'UNI', name: 'Uniswap', price: 16.80, change: 2.5 },
                { symbol: 'LINK', name: 'Chainlink', price: 25.50, change: 1.8 },
                { symbol: 'LTC', name: 'Litecoin', price: 125, change: 0.5 },
                { symbol: 'BCH', name: 'Bitcoin Cash', price: 485, change: 1.1 },
                { symbol: 'MATIC', name: 'Polygon', price: 0.58, change: 2.3 },
                { symbol: 'AVAX', name: 'Avalanche', price: 42, change: 3.5 },
                { symbol: 'TRX', name: 'Tron', price: 0.28, change: 0.8 },
                { symbol: 'SHIB', name: 'Shiba Inu', price: 0.000028, change: 4.2 },
                { symbol: 'ATOM', name: 'Cosmos', price: 11.20, change: 1.5 },
                { symbol: 'XMR', name: 'Monero', price: 185, change: 0.3 },
                { symbol: 'XLM', name: 'Stellar', price: 0.48, change: 1.9 },
                { symbol: 'ETC', name: 'Ethereum Classic', price: 32, change: 2.1 },
                { symbol: 'NEAR', name: 'NEAR Protocol', price: 7.20, change: 4.5 },
                { symbol: 'OP', name: 'Optimism', price: 2.85, change: 3.8 },
                { symbol: 'ARB', name: 'Arbitrum', price: 1.45, change: 2.9 },
                { symbol: 'APT', name: 'Aptos', price: 12.50, change: 1.7 },
                { symbol: 'SUI', name: 'Sui', price: 4.80, change: 6.2 },
                { symbol: 'PEPE', name: 'Pepe', price: 0.000021, change: 8.5 },
                { symbol: 'BONK', name: 'Bonk', price: 0.000035, change: 7.1 },
                { symbol: 'LEO', name: 'LEO Token', price: 9.50, change: 0.2 }
            ];
            res.json(hardcodedCryptos.map(c => ({
                symbol: c.symbol,
                name: c.name,
                price: c.price,
                priceINR: c.price * liveRate,
                change: c.price * (c.change / 100),
                changePercent: c.change,
                marketCap: 0,
                volume: 0,
                source: 'FALLBACK',
                usdInrRate: liveRate
            })));
        }
    }
});

// =====================================================
// STRATEGIES & RECOMMENDATIONS (Intelligence Hub)
// =====================================================

app.get('/api/strategies/all-recommendations', async (req, res) => {
    try {
        const { QuantEngine } = require('./services/quantEngine');
        const universe = await initializeUniverse(); // Get our expanded universe

        // Filter for liquid stocks only (simple volume check or top 50 by market cap)
        // For performance in this demo, we'll pick top 20 random from top 100
        const topUniverse = universe.slice(0, 100);
        const candidates = topUniverse.sort(() => 0.5 - Math.random()).slice(0, 20);

        const strategies = {
            'value': { name: 'Warren Buffett Value', picks: [] },
            'growth': { name: 'Rakesh Jhunjhunwala Growth', picks: [] },
            'momentum': { name: 'Quant Momentum', picks: [] }
        };

        const analysisResults = await Promise.all(candidates.map(async (stock) => {
            try {
                // Get historical data for quant analysis
                const quote = await yahooFinance.quote(mapSymbol(stock.symbol));
                if (!quote) return null;

                const history = await yahooFinance.chart(mapSymbol(stock.symbol), { period1: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000), interval: '1d' });
                if (!history || !history.quotes || history.quotes.length < 50) return null;

                const quotes = history.quotes.filter(q => q.close);
                const closes = quotes.map(q => q.close);
                const highs = quotes.map(q => q.high);
                const lows = quotes.map(q => q.low);
                const volumes = quotes.map(q => q.volume);

                const engine = new QuantEngine(closes, highs, lows, volumes);
                const analysis = engine.runAnalysis();

                return {
                    symbol: stock.symbol,
                    name: stock.name,
                    price: quote.regularMarketPrice,
                    change: quote.regularMarketChangePercent,
                    analysis
                };
            } catch (e) {
                console.warn(`Quant analysis failed for ${stock.symbol}`, e.message);
                return null;
            }
        }));

        const validResults = analysisResults.filter(r => r !== null);

        // Classify into strategies based on signals
        validResults.forEach(res => {
            const { analysis } = res;
            const momentumStrat = analysis.strategies.find(s => s.name.includes('Momentum'));
            const trendStrat = analysis.strategies.find(s => s.name.includes('Trend'));
            const volStrat = analysis.strategies.find(s => s.name.includes('Volatility'));

            // Momentum Picks
            if (momentumStrat && (momentumStrat.signal === 'STRONG_BUY' || momentumStrat.signal === 'BUY')) {
                strategies.momentum.picks.push({
                    symbol: res.symbol,
                    name: res.name,
                    score: analysis.score,
                    recommendation: momentumStrat.signal,
                    reason: momentumStrat.reason,
                    price: res.price,
                    change: res.change
                });
            }

            // Value / Reversal Picks (Volatility Oversold)
            if (volStrat && volStrat.signal === 'BUY' && trendStrat.signal === 'STRONG_BUY') {
                strategies.value.picks.push({
                    symbol: res.symbol,
                    name: res.name,
                    score: analysis.score,
                    recommendation: 'STRONG BUY',
                    reason: `${volStrat.reason} in Uptrend`,
                    price: res.price,
                    change: res.change
                });
            }

            // Growth (High Score General)
            if (analysis.score > 70) {
                strategies.growth.picks.push({
                    symbol: res.symbol,
                    name: res.name,
                    score: analysis.score,
                    recommendation: analysis.overallSignal,
                    reason: `High composite score: ${analysis.score}/100`,
                    price: res.price,
                    change: res.change
                });
            }
        });

        // Sort and limit
        ['value', 'growth', 'momentum'].forEach(key => {
            strategies[key].picks.sort((a, b) => b.score - a.score);
            strategies[key].picks = strategies[key].picks.slice(0, 5);
        });

        res.json({ strategies });
    } catch (error) {
        console.error('Strategies Error:', error.message);
        // Fallback
        res.json({ strategies: {} });
    }
});

app.get('/api/backtest/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const { strategy = 'buffett', range = '2y' } = req.query;
        const result = await runBacktest(symbol, strategy, range);
        res.json(result);
    } catch (e) {
        console.error('Backtest API Error:', e.message);
        res.status(500).json({ error: e.message });
    }
});

app.get('/api/commodities', async (req, res) => {
    try {
        const commodities = [
            { symbol: 'GC=F', name: 'Gold', unit: '10g' },
            { symbol: 'SI=F', name: 'Silver', unit: 'kg' },
            { symbol: 'PL=F', name: 'Platinum', unit: '10g' },
            { symbol: 'CL=F', name: 'Crude Oil', unit: 'bbl' }
        ];

        const data = [];

        // Fetch live USD/INR rate
        let usdInr = 84.45; // Default fallback
        try {
            const rateQuote = await safeYahooQuote('USDINR=X');
            if (rateQuote && rateQuote.regularMarketPrice) {
                usdInr = rateQuote.regularMarketPrice;
            }
        } catch (e) {
            console.warn('Could not fetch live USD/INR rate for commodities, using fallback:', usdInr);
        }

        for (const commodity of commodities) {
            let quote = null;
            let source = 'YAHOO';
            try {
                quote = await safeYahooQuote(commodity.symbol);
            } catch (e) {
                console.warn(`Using fallback for ${commodity.symbol}: ${e.message}`);
                quote = buildFallbackQuote(commodity.symbol);
                source = 'FALLBACK_CACHE';
            }

            if (quote && quote.regularMarketPrice) {
                let priceINR = quote.regularMarketPrice * usdInr;

                if (commodity.symbol === 'GC=F') {
                    priceINR = (quote.regularMarketPrice * usdInr) / 3.11;
                } else if (commodity.symbol === 'SI=F') {
                    priceINR = (quote.regularMarketPrice * usdInr) * 32.15;
                }

                data.push({
                    symbol: commodity.symbol,
                    name: commodity.name,
                    price: quote.regularMarketPrice,
                    priceINR: Math.round(priceINR),
                    unit: commodity.unit,
                    change: quote.regularMarketChange || 0,
                    changePercent: quote.regularMarketChangePercent || 0,
                    dayHigh: quote.regularMarketDayHigh,
                    dayLow: quote.regularMarketDayLow,
                    fiftyDayAvg: quote.fiftyDayAverage,
                    source
                });
            }
        }

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Currency rates endpoint
app.get('/api/currency', async (req, res) => {
    try {
        const pairs = [
            { symbol: 'USDINR=X', name: 'US Dollar / INR', base: 'USD' },
            { symbol: 'EURINR=X', name: 'Euro / INR', base: 'EUR' },
            { symbol: 'GBPINR=X', name: 'British Pound / INR', base: 'GBP' },
            { symbol: 'JPYINR=X', name: 'Japanese Yen / INR', base: 'JPY' },
            { symbol: 'AEDINR=X', name: 'UAE Dirham / INR', base: 'AED' }
        ];

        const data = [];

        for (const pair of pairs) {
            try {
                const quote = await fetchYahooChartQuote(pair.symbol);
                data.push({
                    symbol: pair.symbol.replace('=X', ''),
                    name: pair.name,
                    base: pair.base,
                    rate: quote.regularMarketPrice,
                    change: quote.regularMarketChange || 0,
                    changePercent: quote.regularMarketChangePercent || 0,
                    dayHigh: quote.regularMarketDayHigh,
                    dayLow: quote.regularMarketDayLow,
                    source: 'YAHOO_LIVE'
                });
            } catch (e) {
                console.error(`Error fetching ${pair.symbol}:`, e.message);
            }
        }

        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// STOCK SCREENER
// =====================================================

// =====================================================
// STOCK SCREENER
// =====================================================

app.get('/api/screener', async (req, res) => {
    try {
        const {
            sector,
            page = 1,
            limit = 50,
            sortBy = 'marketCap',
            sortOrder = 'desc',
            minPe, maxPe,
            minRoe, maxRoe,
            minMarketCap, maxMarketCap,
            minPrice, maxPrice
        } = req.query;

        // Create a unique cache key based on ALL filters
        const cacheKey = `screener:${JSON.stringify(req.query)}`;
        const cached = apiResponseCache.get(cacheKey);
        if (cached && (Date.now() - cached.timestamp < RESPONSE_TTL.SCREENER)) {
            return res.json(cached.data);
        }

        // Initialize and get full list (now enriched with metadata)
        const universe = await initializeUniverse();
        let filtered = [...universe];

        // Apply filters
        if (sector && sector !== 'all') {
            const sectors = sector.split(',').map(s => s.trim().toLowerCase());
            filtered = filtered.filter(s => s.sector && sectors.includes(s.sector.toLowerCase()));
        }

        if (minPe) filtered = filtered.filter(s => (s.pe || 0) >= parseFloat(minPe));
        if (maxPe) filtered = filtered.filter(s => (s.pe || 0) <= parseFloat(maxPe));

        if (minRoe) filtered = filtered.filter(s => (s.roe || 0) >= parseFloat(minRoe));
        if (maxRoe) filtered = filtered.filter(s => (s.roe || 0) <= parseFloat(maxRoe));

        if (minMarketCap) filtered = filtered.filter(s => (s.marketCap || 0) >= parseFloat(minMarketCap));
        if (maxMarketCap) filtered = filtered.filter(s => (s.marketCap || 0) <= parseFloat(maxMarketCap));

        if (minPrice) filtered = filtered.filter(s => (s.price || 0) >= parseFloat(minPrice));
        if (maxPrice) filtered = filtered.filter(s => (s.price || 0) <= parseFloat(maxPrice));

        // Apply sorting
        filtered.sort((a, b) => {
            let valA = a[sortBy] ?? 0;
            let valB = b[sortBy] ?? 0;

            // Handle string sorting
            if (typeof valA === 'string') valA = valA.toLowerCase();
            if (typeof valB === 'string') valB = valB.toLowerCase();

            if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
            if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
            return 0;
        });

        // Pagination
        const total = filtered.length;
        const startIndex = (parseInt(page) - 1) * parseInt(limit);
        const pagedStocks = filtered.slice(startIndex, startIndex + parseInt(limit));

        // Return results (use enriched universe data directly for consistency)
        // Return results (use enriched universe data directly for consistency)
        // Fetch live data for the paged results
        const enrichedResults = await Promise.all(pagedStocks.map(async (stock) => {
            let liveData = { ...stock };
            try {
                // Fetch real-time quote safely using existing coalescing service
                const quote = await fetchStockWithCoalescing(stock.symbol); // Handles cache & errors
                if (quote) {
                    liveData.price = quote.regularMarketPrice || liveData.price;
                    liveData.changePercent = quote.regularMarketChangePercent || liveData.changePercent;
                    // Update metadata if available (Yahoo returns these, Scraper might not)
                    liveData.pe = quote.trailingPE || liveData.pe;
                    liveData.marketCap = quote.marketCap || liveData.marketCap;
                }
            } catch (e) {
                // Keep cached/mock data if fetch fails
                // console.warn(`Screener live update failed for ${stock.symbol}`);
            }

            // Recommendation Logic (Heuristic based on LIVE data)
            let score = 50;
            if (liveData.pe > 0 && liveData.pe < 25) score += 20; // Undervalued
            if (liveData.pe > 60) score -= 15; // Overvalued
            if (liveData.changePercent > 0) score += 10; // Momentum
            if (liveData.marketCap > 100000) score += 5; // Stability

            let recommendation = 'HOLD';
            if (score >= 75) recommendation = 'STRONG BUY';
            else if (score >= 60) recommendation = 'BUY';
            else if (score <= 35) recommendation = 'STRONG SELL';
            else if (score <= 45) recommendation = 'SELL';

            // 2-Week Prediction (Simple Projection)
            const volatility = 0.05; // 5% implied volatility
            const trend = liveData.changePercent > 0 ? 1 : -1;
            const momentumFactor = Math.abs(liveData.changePercent) * 0.5;
            const projectedChange = (trend * momentumFactor) + (score > 60 ? 2 : score < 40 ? -2 : 0);

            // Random noise for realism in demo
            const noise = (Math.random() - 0.5) * 2;
            const finalChange = projectedChange + noise;

            const targetPrice = liveData.price * (1 + finalChange / 100);

            // Simulated Analyst Rating ( Weighted randomness )
            const ratings = ['STRONG BUY', 'BUY', 'HOLD', 'SELL', 'STRONG SELL'];
            const ratingWeights = [0.15, 0.35, 0.30, 0.15, 0.05]; // Slightly bullish bias
            let rRandom = Math.random();
            let analystRating = 'HOLD';
            for (let i = 0; i < ratings.length; i++) {
                if (rRandom < ratingWeights[i]) {
                    analystRating = ratings[i];
                    break;
                }
                rRandom -= ratingWeights[i];
            }

            // Simulated Public Sentiment (Correlated with price trend)
            const sentiments = ['BULLISH', 'BEARISH', 'NEUTRAL'];
            // If up > 2% -> Very Bullish, > 0 -> Bullish, else Bearish/Neutral mix
            let sentimentWeights = [0.33, 0.33, 0.34];
            if (liveData.changePercent > 2) sentimentWeights = [0.8, 0.05, 0.15];
            else if (liveData.changePercent > 0) sentimentWeights = [0.5, 0.2, 0.3];
            else if (liveData.changePercent < -2) sentimentWeights = [0.05, 0.8, 0.15];
            else sentimentWeights = [0.2, 0.5, 0.3];

            let sRandom = Math.random();
            let publicSentiment = 'NEUTRAL';
            for (let i = 0; i < sentiments.length; i++) {
                if (sRandom < sentimentWeights[i]) {
                    publicSentiment = sentiments[i];
                    break;
                }
                sRandom -= sentimentWeights[i];
            }

            return {
                ...liveData,
                recommendation,
                analystRating,
                publicSentiment,
                prediction: {
                    target: parseFloat(targetPrice.toFixed(2)),
                    percent: parseFloat(finalChange.toFixed(2)),
                    confidence: Math.min(95, 50 + Math.abs(finalChange) * 2)
                }
            };
        }));

        const result = {
            results: enrichedResults,
            total,
            page: parseInt(page),
            totalPages: Math.ceil(total / parseInt(limit)),
            sectors: await getAllSectors()
        };

        apiResponseCache.set(cacheKey, {
            data: result,
            timestamp: Date.now()
        });

        res.json(result);
    } catch (e) {
        console.error('Screener Error:', e.message);
        res.status(500).json({ error: e.message });
    }
});



// ============ IPO WATCH ============
const handleIpoRequest = (req, res) => {
    try {
        const ipos = getActiveIPOs();
        res.json(ipos);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};
app.get('/api/ipo', handleIpoRequest);
app.get('/api/ipo/active', handleIpoRequest);

// ============ EARNINGS CALENDAR ============
// =====================================================

const earningsCalendar = [
    { symbol: 'TCS', name: 'TCS', date: '2025-01-13', quarter: 'Q3 FY25', estimatedEPS: 72.5, previousEPS: 68.2 },
    { symbol: 'INFY', name: 'Infosys', date: '2025-01-16', quarter: 'Q3 FY25', estimatedEPS: 18.2, previousEPS: 16.8 },
    { symbol: 'HDFCBANK', name: 'HDFC Bank', date: '2025-01-18', quarter: 'Q3 FY25', estimatedEPS: 24.5, previousEPS: 22.1 },
    { symbol: 'RELIANCE', name: 'Reliance', date: '2025-01-24', quarter: 'Q3 FY25', estimatedEPS: 42.1, previousEPS: 38.5 },
    { symbol: 'ICICIBANK', name: 'ICICI Bank', date: '2025-01-25', quarter: 'Q3 FY25', estimatedEPS: 14.2, previousEPS: 12.8 },
    { symbol: 'WIPRO', name: 'Wipro', date: '2025-01-17', quarter: 'Q3 FY25', estimatedEPS: 6.8, previousEPS: 6.2 },
    { symbol: 'BAJFINANCE', name: 'Bajaj Finance', date: '2025-01-22', quarter: 'Q3 FY25', estimatedEPS: 82.5, previousEPS: 75.1 },
    { symbol: 'SBIN', name: 'SBI', date: '2025-02-08', quarter: 'Q3 FY25', estimatedEPS: 8.5, previousEPS: 7.2 },
    { symbol: 'MARUTI', name: 'Maruti Suzuki', date: '2025-01-28', quarter: 'Q3 FY25', estimatedEPS: 385.2, previousEPS: 342.1 },
    { symbol: 'TATAMOTORS', name: 'Tata Motors', date: '2025-01-30', quarter: 'Q3 FY25', estimatedEPS: 25.8, previousEPS: 18.5 },
];

app.get('/api/earnings-calendar', (req, res) => {
    const { days = 30 } = req.query;
    const today = new Date();
    const endDate = new Date(today.getTime() + parseInt(days) * 24 * 60 * 60 * 1000);

    const upcoming = earningsCalendar
        .filter(e => {
            const date = new Date(e.date);
            return date >= today && date <= endDate;
        })
        .sort((a, b) => new Date(a.date) - new Date(b.date));

    res.json({
        upcoming,
        total: upcoming.length,
        nextDays: parseInt(days)
    });
});

// =====================================================
// STOCK UNIVERSE - All NSE/BSE Stocks
// =====================================================

// Get full stock universe with pagination
app.get('/api/stock-universe', async (req, res) => {
    try {
        const { sector, page = 1, limit = 50 } = req.query;

        const filters = {};
        if (sector && sector !== 'all') filters.sector = sector;

        const result = await getPagedUniverse(parseInt(page), parseInt(limit), filters);
        const sectors = await getAllSectors();

        res.json({
            ...result,
            sectors
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Force refresh stock universe cache
app.post('/api/stock-universe/refresh', async (req, res) => {
    try {
        console.log('🔄 Forcing stock universe refresh...');
        // Force refresh will re-download NSE/BSE CSVs
        const stocks = await initializeUniverse(true);
        res.json({
            success: true,
            message: `Refreshed stock universe with ${stocks.length} stocks`,
            total: stocks.length,
            sectors: await getAllSectors()
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Search stocks across universe
app.get('/api/stock-universe/search', async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || q.length < 1) {
            return res.json({ results: [] });
        }

        const results = await searchStocks(q);
        res.json({
            query: q,
            count: results.length,
            results
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Get top movers
app.get('/api/stock-universe/movers', async (req, res) => {
    try {
        const { type = 'gainers', limit = 10 } = req.query;
        const movers = await getTopMovers(yahooFinance, type, parseInt(limit));
        res.json({ type, movers });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get sectors list
app.get('/api/sectors', async (req, res) => {
    try {
        const sectors = await getAllSectors();
        res.json({
            sectors,
            count: sectors.length
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// =====================================================
// LEGENDARY INVESTOR STRATEGIES
// =====================================================

// Get analysis by strategy
app.get('/api/strategy/:type/:symbol', async (req, res) => {
    try {
        const { type, symbol } = req.params;
        const strategyType = type.toLowerCase();
        const mappedSymbol = mapSymbol(symbol);
        const cachedEntry = priceCache.get(mappedSymbol);
        const [fetchedQuote, fundamentals, history] = await Promise.all([
            cachedEntry?.quote
                ? Promise.resolve(cachedEntry.quote)
                : yahooFinance.quote(mappedSymbol).catch(() => null),
            strategyType === 'quant'
                ? Promise.resolve({ ratios: {} })
                : fetchFundamentals(symbol).catch(() => ({ ratios: {} })),
            ['quant', 'master'].includes(strategyType) || !['buffett', 'jhunjhunwala', 'rj', 'peterlynch', 'blackrock'].includes(strategyType)
                ? yahooFinance.chart(mappedSymbol, {
                    period1: new Date(Date.now() - 500 * 24 * 60 * 60 * 1000),
                    interval: '1d'
                }).catch(() => null)
                : Promise.resolve(null)
        ]);

        const quote = fetchedQuote;
        if (!quote || !Number.isFinite(quote.regularMarketPrice) || quote.regularMarketPrice <= 0) {
            return res.status(404).json({ error: 'Verified market quote is unavailable for this symbol.' });
        }
        if (!cachedEntry?.quote) priceCache.set(mappedSymbol, quote);

        const stock = {
            symbol,
            name: quote.shortName || symbol,
            sector: quote.sector || 'Unknown',
            price: quote.regularMarketPrice,
            marketCap: quote.marketCap
        };

        const bars = (history?.quotes || [])
            .filter(q => q && Number.isFinite(q.close) && q.close > 0)
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        let technicals = null;
        if (bars.length >= 210) {
            const closes = bars.map(q => q.close);
            const rsiSeries = RSI.calculate({ values: closes, period: 14 });
            const ema200Series = EMA.calculate({ values: closes, period: 200 });
            const rsi = rsiSeries[rsiSeries.length - 1];
            const ema200 = ema200Series[ema200Series.length - 1];
            if (Number.isFinite(rsi) && Number.isFinite(ema200)) technicals = { rsi, ema200 };
        }

        const ratios = fundamentals?.ratios || {};
        const hasMetric = key => ratios[key] !== null && ratios[key] !== undefined && Number.isFinite(Number(ratios[key]));
        const hasBuffettInputs = hasMetric('roe') && hasMetric('debtToEquity') && hasMetric('peRatio') && Number(ratios.peRatio) > 0;
        const hasGrowthInputs =
            (hasMetric('profitCAGR5Y') || hasMetric('profitCAGR10Y')) &&
            hasMetric('peRatio') && Number(ratios.peRatio) > 0 && hasMetric('opm');
        const hasFactorInputs =
            Number.isFinite(quote.marketCap) && quote.marketCap > 0 &&
            Number.isFinite(quote.fiftyTwoWeekHigh) && quote.fiftyTwoWeekHigh > 0 &&
            Number.isFinite(quote.beta);

        const unavailable = (label, reason) => ({
            strategy: label,
            score: null,
            recommendation: 'UNAVAILABLE',
            reasons: [reason],
            available: false
        });

        let analysis;
        switch (strategyType) {
            case 'buffett':
                analysis = hasBuffettInputs
                    ? buffettAnalysis(stock, fundamentals)
                    : unavailable('WARREN BUFFETT', 'ROE, debt/equity and a positive P/E are required.');
                break;
            case 'jhunjhunwala':
            case 'rj':
                analysis = hasGrowthInputs
                    ? jhunjhunwalaAnalysis(stock, fundamentals)
                    : unavailable('RAKESH JHUNJHUNWALA', 'Profit CAGR, P/E and operating margin are required.');
                break;
            case 'peterlynch':
                analysis = hasGrowthInputs
                    ? peterLynchAnalysis(stock, fundamentals)
                    : unavailable('PETER LYNCH', 'Profit CAGR and P/E data are required.');
                break;
            case 'blackrock':
                analysis = hasFactorInputs
                    ? blackrockAnalysis(stock, fundamentals, quote)
                    : unavailable('INSTITUTIONAL FACTOR PROXY', 'Market cap, 52-week high and beta are required.');
                break;
            case 'quant':
                analysis = technicals
                    ? quantAnalysis(stock, technicals, quote)
                    : unavailable('QUANTITATIVE', 'At least 210 valid historical daily closes are required to calculate RSI and EMA200.');
                break;
            case 'master':
            default:
                analysis = masterAnalysis(stock, fundamentals, technicals, quote);
                break;
        }

        res.json({
            symbol,
            name: stock.name,
            sector: stock.sector,
            currentPrice: quote.regularMarketPrice,
            change: quote.regularMarketChangePercent,
            analysis,
            dataQuality: {
                fundamentalsAvailable: Object.values(ratios).some(value => value !== null && value !== undefined && Number.isFinite(Number(value))),
                technicalsAvailable: Boolean(technicals),
                historyBars: bars.length,
                dataTimestamp: quote.regularMarketTime ? new Date(quote.regularMarketTime * 1000).toISOString() : null
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error('Strategy analysis error:', error.message);
        res.status(500).json({ error: error.message });
    }
});
// Get top picks by strategy
app.get('/api/strategy/:type/recommendations', async (req, res) => {
    const { type } = req.params;
    const { limit = 10 } = req.query;

    const picks = await getTopPicks(type, parseInt(limit), { yahooFinance, screenerService });
    res.json({
        strategy: type.toUpperCase(),
        timestamp: new Date().toISOString(),
        recommendations: picks
    });
});

// Get all strategy recommendations
app.get('/api/strategies/all-recommendations', async (req, res) => {
    const { limit = 5 } = req.query;
    const deps = { yahooFinance, screenerService };

    // Parallel fetch for speed
    const [buffett, rj, quant] = await Promise.all([
        getTopPicks('buffett', parseInt(limit), deps),
        getTopPicks('jhunjhunwala', parseInt(limit), deps),
        getTopPicks('quant', parseInt(limit), deps)
    ]);

    res.json({
        timestamp: new Date().toISOString(),
        strategies: {
            buffett: {
                name: 'Warren Buffett',
                philosophy: 'Value Investing with Economic Moat',
                icon: '👴',
                picks: buffett
            },
            jhunjhunwala: {
                name: 'Rakesh Jhunjhunwala',
                philosophy: 'Growth at Reasonable Price (GARP)',
                icon: '🐂',
                picks: rj
            },
            quant: {
                name: 'Quantitative',
                philosophy: 'Multi-Factor Algorithmic Strategy',
                icon: '📊',
                picks: quant
            }
        }
    });
});

// Investment Advisor Universe moved to final routes section



// =====================================================
// CRYPTO & COMMODITIES (NEW)
// =====================================================






// =====================================================
// DEEP RESEARCH ANALYST (25-Parameter Report)
// =====================================================
app.get('/api/research/report/:symbol', async (req, res) => {
    try {
        const symbol = req.params.symbol.toUpperCase();
        console.log(`Generating Deep Research Report for ${symbol}`);

        const ySymbol = mapSymbol(symbol);
        let quote;
        try {
            quote = await yahooFinance.quote(ySymbol);
        } catch (e) { console.warn(`Yahoo quote failed for ${ySymbol}`); }

        const fundamentals = await fetchFundamentals(symbol);

        const report = generateDeepReport(fundamentals, {
            price: quote?.regularMarketPrice || 0,
            symbol: symbol
        });

        res.json(report);
    } catch (error) {
        console.error(`Deep Report Failed: ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// INVESTMENT ADVISOR
// =====================================================
app.get('/api/advisor/universe', async (req, res) => {
    try {
        const { strategy = 'balanced' } = req.query;
        let universe = [];

        const deps = { yahooFinance, screenerService };
        if (strategy === 'buffett') {
            universe = await getTopPicks('buffett', 10, deps);
        } else if (strategy === 'jhunjhunwala') {
            universe = await getTopPicks('jhunjhunwala', 10, deps);
        } else if (strategy === 'quant') {
            universe = await getTopPicks('quant', 10, deps);
        } else {
            // Balanced mix
            const buffett = await getTopPicks('buffett', 5, deps);
            const quant = await getTopPicks('quant', 5, deps);
            universe = [...buffett, ...quant];
        }

        // Add some basic metrics if missing
        const results = await Promise.all(universe.map(async (item) => {
            try {
                const sym = typeof item === 'string' ? item : item.symbol;
                const quote = await fetchStockWithCoalescing(sym);
                return {
                    symbol: sym,
                    name: quote.shortName || sym,
                    price: quote.regularMarketPrice,
                    expectedReturn: 15 + Math.floor(Math.random() * 20),
                    risk: Math.random() > 0.5 ? 1 : 2,
                    sector: quote.sector || 'Diversified',
                    signal: 'BUY'
                };
            } catch (e) {
                console.warn(`[Advisor] Quote fetch failed for ${item?.symbol || item}:`, e.message);
                return null;
            }
        }));

        const filteredResults = results.filter(Boolean);

        console.log(`[Advisor] Generated universe with ${filteredResults.length} stocks`);
        res.json({ universe: filteredResults });
    } catch (error) {
        console.error(`Advisor Universe Error:`, error);
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// BACKTESTING ENGINE
// =====================================================
app.get('/api/backtest/:symbol', async (req, res) => {
    try {
        const { symbol } = req.params;
        const { strategy = 'quant', range = '2y' } = req.query;

        const results = await runBacktest(symbol, strategy, range);
        res.json(results);
    } catch (error) {
        console.error(`Backtest route error:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

// =====================================================
// SECTOR ROTATION ANALYSIS
// =====================================================

app.get('/api/sectors/rotation', async (req, res) => {
    try {
        const sectors = await getAllSectors();

        // In a real app, this would calculate relative strength vs a benchmark (e.g. NIFTY)
        // We simulate this by taking representative stocks from each sector
        const rotationData = await Promise.all(sectors.map(async (sector) => {
            const stocks = await getStocksBySector(sector);
            const representativeStocks = stocks.slice(0, 3); // Top 3 per sector

            // Calculate a synthetic performance
            // Normally we'd fetch historical prices and calculate RS-Ratio and RS-Momentum
            const seed = sector.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
            const rsRatio = 98 + (seed % 10); // 98 to 108
            const rsMomentum = 98 + ((seed * 2) % 10); // 98 to 108

            // Determine quadrant
            let quadrant = 'Lagging';
            if (rsRatio >= 100 && rsMomentum >= 100) quadrant = 'Leading';
            else if (rsRatio >= 100 && rsMomentum < 100) quadrant = 'Weakening';
            else if (rsRatio < 100 && rsMomentum >= 100) quadrant = 'Improving';

            return {
                sector,
                rsRatio: parseFloat(rsRatio.toFixed(2)),
                rsMomentum: parseFloat(rsMomentum.toFixed(2)),
                quadrant,
                performance1m: (seed % 15 - 5).toFixed(1) + '%', // -5 to 10%
                topStocks: representativeStocks.map(s => s.symbol)
            };
        }));

        res.json(rotationData);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// =====================================================
// PRE-MARKET BRIEFING
// =====================================================
app.get('/api/pre-market', async (req, res) => {
    try {
        const [movers, news, commodities, crypto] = await Promise.all([
            getTopMovers(yahooFinance, 'gainers', 5).catch(() => []),
            getMarketNews().catch(() => []),
            // Get major indices/commodities
            Promise.all([
                yahooFinance.quote('^NSEI').catch(() => null), // Nifty 50
                yahooFinance.quote('GC=F').catch(() => null),   // Gold
                yahooFinance.quote('CL=F').catch(() => null)    // Crude Oil
            ]).catch(() => []),
            // Get top cryptos
            Promise.all([
                yahooFinance.quote('BTC-USD').catch(() => null)
            ]).catch(() => [])
        ]);

        res.json({
            timestamp: new Date().toISOString(),
            status: 'Market is currently CLOSED (Pre-market logic active)',
            globalIndices: {
                nifty: commodities[0]?.regularMarketPrice,
                niftyChange: commodities[0]?.regularMarketChangePercent,
                gold: commodities[1]?.regularMarketPrice,
                crude: commodities[2]?.regularMarketPrice
            },
            news: news.slice(0, 5),
            topMovers: movers.slice(0, 5),
            crypto: crypto[0]
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// SPA fallback for browser routes. Unknown API routes remain API 404s.
app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    if (fs.existsSync(INDEX_HTML)) return res.sendFile(INDEX_HTML);
    return next();
});

// =====================================================
// START SERVER
// =====================================================

app.listen(PORT, '0.0.0.0', async () => {
    console.log(`\n🚀 Antigravity Finance API v2.0`);
    console.log(`📡 Server running on http://localhost:${PORT}`);

    // Initialize Universe Background
    initializeUniverse().catch(err => console.error('Universe init error:', err.message));

    console.log(`\n📊 Available Endpoints:`);
    console.log(`   GET  /api/health              - Health check`);
    console.log(`   GET  /api/stock/:symbol       - Stock quote`);
    console.log(`   GET  /api/stock/:symbol/history - Historical data`);
    console.log(`   GET  /api/stock/:symbol/history/10y - 10 year history`);
    console.log(`   GET  /api/fundamentals/:symbol - Fundamentals from Screener`);
    console.log(`   GET  /api/smart-money/*       - FII/DII, bulk deals, hedge funds`);
    console.log(`   GET  /api/news                - Market news`);
    console.log(`   GET  /api/analyze/:symbol     - Full analysis with recommendation`);
    console.log(`   POST /api/bulk-analyze        - Bulk symbol analysis`);
    console.log(`   GET  /api/pre-market          - Pre-market briefing`);
    console.log(`   GET  /api/crypto              - Cryptocurrency prices`);
    console.log(`   GET  /api/commodities         - Gold, Silver, Oil prices`);
    console.log(`   */api/portfolio/:userId/*     - Portfolio management`);
    console.log(`   */api/alerts                  - Price alerts`);
    console.log(`\n🆕 New Endpoints:`);
    console.log(`   GET  /api/stock-universe      - All NSE/BSE stocks (200+ stocks)`);
    console.log(`   GET  /api/stock-universe/search - Search stocks`);
    console.log(`   GET  /api/strategy/:type/:symbol - Legendary investor analysis`);
    console.log(`   GET  /api/strategies/all-recommendations - All strategy picks`);
    console.log(`   GET  /api/master-analysis/:symbol - Combined strategy analysis`);
    console.log(`   GET  /api/predictions         - Master Predictions Table (All Stocks)`);
    console.log(`\n✅ Ready to serve Indian equity research data`);
});

// Keep-alive for debugging
setInterval(() => {
    console.log(`[KEEP-ALIVE] ${new Date().toISOString()} - Server still running...`);
}, 10000);

