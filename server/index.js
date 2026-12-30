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
        if (!quote || !Number.isFinite(quote.regularMarketPrice) || quote.regularMarketPrice <= 0) {
            return res.status(503).json({
                error: 'Verified market quote is temporarily unavailable.',
                dataStatus: 'UNAVAILABLE'
            });
        }
        res.json({ ...quote, dataStatus: 'LIVE_OR_PROVIDER_CACHED' });
    } catch (error) {
        console.warn(`Quote unavailable for ${req.params.symbol}: ${error.message}`);
        res.status(503).json({
            error: 'Verified market quote is temporarily unavailable.',
            dataStatus: 'UNAVAILABLE'
        });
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
            if (!Array.isArray(chartData) || chartData.length === 0) {
                return res.status(503).json({ error: 'Verified historical market data is unavailable.', dataStatus: 'UNAVAILABLE' });
            }
            res.json(chartData);
        } catch (yahooError) {
            console.warn(`[History API] Historical provider failed for ${symbol}: ${yahooError.message}`);
            res.status(503).json({
                error: 'Verified historical market data is temporarily unavailable. No synthetic price history was generated.',
                dataStatus: 'UNAVAILABLE',
                symbol
            });
        }
    } catch (error) {
        console.error(`Error in history handler for ${req.params.symbol}:`, error.message);
        res.status(500).json({ error: error.message });
    }
});

// Get Earnings Surprise Data
app.get('/api/stock/:symbol/earnings', async (req, res) => {
    res.status(503).json({
        symbol: req.params.symbol,
        history: [],
        dataStatus: 'UNAVAILABLE',
        error: 'An earnings estimates/actuals provider is not connected. Historical demo values are intentionally not returned.'
    });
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

            // A filter must never treat a missing field as zero or as a pass.
            const withinRange = (value, min, max) => {
                if (min !== undefined || max !== undefined) {
                    if (value === null || value === undefined || !Number.isFinite(Number(value))) return false;
                }
                const numeric = Number(value);
                if (min !== undefined && numeric < Number(min)) return false;
                if (max !== undefined && numeric > Number(max)) return false;
                return true;
            };
            if (!withinRange(s.pe, minPe, maxPe)) return false;
            if (!withinRange(s.roe, minRoe, maxRoe)) return false;
            if (!withinRange(s.marketCap, minMarketCap, maxMarketCap)) return false;
            if (!withinRange(s.price, minPrice, maxPrice)) return false;

            // New Filters
            if (sentiment && sentiment !== 'all') {
                if (s.sentimentScore === null || s.sentimentScore === undefined || !Number.isFinite(Number(s.sentimentScore))) return false;
                const sVal = Number(s.sentimentScore);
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
            dataStatus: 'PARTIAL_PROVIDER_DATA',
            warning: 'Prices and some valuation fields are best-effort Yahoo data; unavailable values remain blank. Broker consensus and sentiment feeds are not connected.',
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

        // Missing quotes remain absent; static reference values are not market data.
        res.json(results.filter(Boolean).map(quote => ({
            ...quote,
            dataStatus: quote.source === 'CACHE_FRESH' || quote.source === 'CACHE_STALE'
                ? 'PROVIDER_CACHED'
                : 'LIVE_PROVIDER'
        })));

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
    res.status(503).json({
        timeline: [],
        dataStatus: 'UNAVAILABLE',
        warning: 'A verified timestamped news-sentiment and index-price series is not connected.'
    });
});

// Analyst Consensus Ratings
app.get('/api/analyst-ratings', async (req, res) => {
    res.status(503).json({
        ratings: [],
        dataStatus: 'UNAVAILABLE',
        warning: 'No licensed broker-consensus, analyst-count or target-price data provider is connected.'
    });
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

    try {
        const ids = Object.keys(cryptoMap).join(',');
        const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=inr,usd&include_24hr_change=true&include_market_cap=true&include_24hr_vol=true`;
        const https = require('https');
        const payload = await new Promise((resolve, reject) => {
            const request = https.get(url, {
                headers: { 'User-Agent': 'Quantvity/1.0' },
                timeout: 8000
            }, response => {
                let body = '';
                response.on('data', chunk => body += chunk);
                response.on('end', () => {
                    if (response.statusCode !== 200) return reject(new Error(`CoinGecko HTTP ${response.statusCode}`));
                    try { resolve(JSON.parse(body)); } catch (error) { reject(error); }
                });
            });
            request.on('error', reject);
            request.on('timeout', () => request.destroy(new Error('CoinGecko request timed out')));
        });

        const data = Object.entries(payload || {}).flatMap(([id, prices]) => {
            const mapping = cryptoMap[id];
            const usd = Number(prices?.usd);
            const inr = Number(prices?.inr);
            if (!mapping || !Number.isFinite(usd) || usd <= 0 || !Number.isFinite(inr) || inr <= 0) return [];
            return [{
                symbol: mapping.symbol,
                name: mapping.name,
                price: usd,
                priceINR: inr,
                changePercent: Number.isFinite(prices.usd_24h_change) ? prices.usd_24h_change : null,
                marketCap: Number.isFinite(prices.usd_market_cap) ? prices.usd_market_cap : null,
                volume: Number.isFinite(prices.usd_24h_vol) ? prices.usd_24h_vol : null,
                source: 'COINGECKO',
                dataStatus: 'LIVE_PROVIDER',
                timestamp: new Date().toISOString()
            }];
        });

        if (data.length === 0) {
            return res.status(503).json({
                data: [],
                dataStatus: 'UNAVAILABLE',
                error: 'No verified crypto quotes were returned by the provider.'
            });
        }
        return res.json({ data, dataStatus: 'LIVE_PROVIDER' });
    } catch (error) {
        console.error('Crypto provider unavailable:', error.message);
        return res.status(503).json({
            data: [],
            dataStatus: 'UNAVAILABLE',
            error: 'Live crypto prices are temporarily unavailable. No fallback prices are returned.'
        });
    }
});

// =====================================================
// STRATEGIES & RECOMMENDATIONS (Intelligence Hub)
// =====================================================

app.get('/api/strategies/all-recommendations', async (req, res) => {
    try {
        const { QuantEngine } = require('./services/quantEngine');
        const universe = await initializeUniverse();
        const candidates = universe.slice(0, 20); // Deterministic bounded scan; not a full market scan.

        const strategies = {
            value: {
                name: 'Value / GARP',
                picks: [],
                dataStatus: 'UNAVAILABLE',
                warning: 'A point-in-time, verified fundamentals and valuation dataset is not connected to this scan.'
            },
            growth: {
                name: 'Fundamental Growth',
                picks: [],
                dataStatus: 'UNAVAILABLE',
                warning: 'Verified earnings growth and analyst-estimate history are not available in this scan.'
            },
            momentum: {
                name: 'Quant Technical Momentum',
                picks: [],
                dataStatus: 'PARTIAL_REAL_DATA',
                warning: 'Rule-based technical signals only; scores are not win probabilities.'
            }
        };

        const results = await Promise.all(candidates.map(async stock => {
            const symbol = mapSymbol(stock.symbol);
            try {
                const [quote, history] = await Promise.all([
                    yahooFinance.quote(symbol),
                    yahooFinance.chart(symbol, {
                        period1: new Date(Date.now() - 500 * 24 * 60 * 60 * 1000),
                        interval: '1d'
                    })
                ]);
                const bars = (history?.quotes || [])
                    .filter(q => q &&
                        Number.isFinite(q.close) && q.close > 0 &&
                        Number.isFinite(q.high) && Number.isFinite(q.low) &&
                        Number.isFinite(q.volume) && q.high >= q.close && q.low <= q.close)
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                if (!quote || !Number.isFinite(quote.regularMarketPrice) || bars.length < 210) return null;

                const engine = new QuantEngine(
                    bars.map(q => q.close),
                    bars.map(q => q.high),
                    bars.map(q => q.low),
                    bars.map(q => q.volume)
                );
                const analysis = engine.runAnalysis();
                return {
                    symbol: stock.symbol,
                    name: quote.shortName || stock.name,
                    price: quote.regularMarketPrice,
                    change: quote.regularMarketChangePercent ?? null,
                    score: analysis.score,
                    signal: analysis.overallSignal,
                    reason: analysis.summary,
                    historyBars: bars.length,
                    dataTimestamp: quote.regularMarketTime ? new Date(quote.regularMarketTime * 1000).toISOString() : null
                };
            } catch (error) {
                console.warn(`Technical scan skipped ${stock.symbol}: ${error.message}`);
                return null;
            }
        }));

        results.filter(Boolean).forEach(result => {
            if (['BUY', 'STRONG_BUY'].includes(result.signal)) {
                strategies.momentum.picks.push({
                    ...result,
                    recommendation: result.signal.replace('_', ' ')
                });
            }
        });
        strategies.momentum.picks.sort((a, b) => b.score - a.score);
        strategies.momentum.picks = strategies.momentum.picks.slice(0, 5);

        res.json({
            timestamp: new Date().toISOString(),
            scanned: results.filter(Boolean).length,
            sampleSize: candidates.length,
            universeStatus: 'DETERMINISTIC_SAMPLE_NOT_FULL_MARKET',
            strategies
        });
    } catch (error) {
        console.error('Strategies Error:', error.message);
        res.status(503).json({
            strategies: {},
            dataStatus: 'UNAVAILABLE',
            error: 'Verified strategy scan could not be completed.'
        });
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
        const instruments = [
            { symbol: 'GC=F', name: 'Gold', unit: 'troy oz' },
            { symbol: 'SI=F', name: 'Silver', unit: 'troy oz' },
            { symbol: 'PL=F', name: 'Platinum', unit: 'troy oz' },
            { symbol: 'CL=F', name: 'Crude Oil', unit: 'bbl' }
        ];
        const [fx, ...quotes] = await Promise.all([
            safeYahooQuote('USDINR=X').catch(() => null),
            ...instruments.map(item => safeYahooQuote(item.symbol).catch(() => null))
        ]);
        const usdInr = Number(fx?.regularMarketPrice);
        const data = instruments.flatMap((instrument, index) => {
            const quote = quotes[index];
            const price = Number(quote?.regularMarketPrice);
            if (!Number.isFinite(price) || price <= 0) return [];
            const priceINR = Number.isFinite(usdInr) && usdInr > 0 ? price * usdInr : null;
            return [{
                symbol: instrument.symbol,
                name: instrument.name,
                price,
                priceINR: priceINR === null ? null : Math.round(priceINR),
                unit: instrument.unit,
                change: quote.regularMarketChange ?? null,
                changePercent: quote.regularMarketChangePercent ?? null,
                dayHigh: quote.regularMarketDayHigh ?? null,
                dayLow: quote.regularMarketDayLow ?? null,
                fiftyDayAvg: quote.fiftyDayAverage ?? null,
                source: 'YAHOO_FINANCE',
                dataStatus: 'LIVE_PROVIDER',
                usdInrAvailable: priceINR !== null,
                timestamp: quote.regularMarketTime ? new Date(quote.regularMarketTime * 1000).toISOString() : null
            }];
        });

        if (data.length === 0) {
            return res.status(503).json({
                data: [],
                dataStatus: 'UNAVAILABLE',
                error: 'Verified commodity quotes are temporarily unavailable.'
            });
        }
        res.json({ data, dataStatus: 'PARTIAL_OR_FULL_PROVIDER_DATA' });
    } catch (error) {
        res.status(503).json({ data: [], dataStatus: 'UNAVAILABLE', error: error.message });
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
        const deps = { yahooFinance, screenerService };
        let picks = [];

        if (strategy === 'buffett') {
            picks = await getTopPicks('buffett', 10, deps);
        } else if (strategy === 'jhunjhunwala') {
            picks = await getTopPicks('jhunjhunwala', 10, deps);
        } else if (strategy === 'quant') {
            picks = await getTopPicks('quant', 10, deps);
        } else {
            const [buffett, quant] = await Promise.all([
                getTopPicks('buffett', 5, deps),
                getTopPicks('quant', 5, deps)
            ]);
            picks = [...buffett, ...quant];
        }

        const seen = new Set();
        const universe = [];
        for (const pick of picks) {
            if (!pick?.symbol || seen.has(pick.symbol)) continue;
            seen.add(pick.symbol);
            try {
                const quote = await fetchStockWithCoalescing(pick.symbol);
                if (!quote || !Number.isFinite(quote.regularMarketPrice) || quote.regularMarketPrice <= 0) continue;
                universe.push({
                    symbol: pick.symbol,
                    name: quote.shortName || pick.name || pick.symbol,
                    price: quote.regularMarketPrice,
                    change: quote.regularMarketChangePercent ?? null,
                    sector: quote.sector || pick.sector || 'Unknown',
                    score: pick.score,
                    signal: pick.recommendation,
                    expectedReturn: null,
                    risk: null,
                    dataStatus: 'VERIFIED_QUOTE_AND_RULE_BASED_SIGNAL'
                });
            } catch (error) {
                console.warn(`[Advisor] Skipping ${pick.symbol}: ${error.message}`);
            }
        }

        res.json({
            universe,
            dataStatus: universe.length ? 'PARTIAL_REAL_DATA' : 'INSUFFICIENT_DATA',
            warning: 'This list ranks rule-based strategy picks. It has no validated forward return or portfolio risk model.'
        });
    } catch (error) {
        console.error('Advisor Universe Error:', error.message);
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
    res.status(503).json({
        data: [],
        dataStatus: 'UNAVAILABLE',
        warning: 'Relative-strength ratio and momentum require verified sector-index and benchmark history. Demo values are not returned.'
    });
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

