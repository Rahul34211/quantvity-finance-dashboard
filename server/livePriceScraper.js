const https = require('https');

// Cache for scraped prices with TTL
const scrapeCache = new Map();
const CACHE_TTL = 60 * 1000; // 1 minute cache

// Retry configuration
const MAX_RETRIES = 2;
const BASE_DELAY = 300; // 300ms base delay for exponential backoff

// Circuit breaker when Google Finance HTML changes or blocks requests
let scraperCooldownUntil = 0;
let consecutiveScraperFailures = 0;
const SCRAPER_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes

/**
 * Enhanced Fetch with Timeouts and Headers
 */
function fetchRaw(url, timeout = 5000) {
    return new Promise((resolve, reject) => {
        const req = https.get(url, {
            timeout,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
                'Referer': 'https://www.google.com/'
            }
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve(data));
        });

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });
    });
}

/**
 * Sleep utility for retries
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Scrape Live Price from Google Finance with retry logic
 */
async function scrapeLivePriceWithRetry(symbol, retries = MAX_RETRIES) {
    if (Date.now() < scraperCooldownUntil) {
        throw new Error('Scraper in cooldown');
    }

    let lastError;

    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            const result = await scrapeLivePrice(symbol);
            if (result) {
                consecutiveScraperFailures = 0;
                return result;
            }
        } catch (error) {
            lastError = error;
            consecutiveScraperFailures++;
            console.warn(`[Scraper] Attempt ${attempt}/${retries} failed for ${symbol}: ${error.message}`);

            if (consecutiveScraperFailures >= 3) {
                scraperCooldownUntil = Date.now() + SCRAPER_COOLDOWN_MS;
                console.warn('[Scraper] Too many failures; entering 2m cooldown.');
                throw lastError;
            }

            if (attempt < retries) {
                const delay = BASE_DELAY * Math.pow(2, attempt - 1); // Exponential backoff
                await sleep(delay);
            }
        }
    }

    throw lastError || new Error(`All ${retries} attempts failed for ${symbol}`);
}

/**
 * Scrape Live Price from Google Finance
 */
async function scrapeLivePrice(symbol) {
    const cleanSymbol = symbol.replace('.NS', '').replace('.BO', '');
    const exchange = symbol.includes('.BO') ? 'BOM' : 'NSE';

    // Google Finance is extremely fast and has near zero delay for NSE/BSE
    const url = `https://www.google.com/finance/quote/${cleanSymbol}:${exchange}`;
    const html = await fetchRaw(url);

    // Use more robust regex patterns
    // Pattern 1: Large price display
    const priceMatch = html.match(/class="YMlKec fxKb9a">₹?([\d,]+\.?\d*)</) ||
        html.match(/data-last-price="([\d,]+\.?\d*)"/) ||
        html.match(/meta itemProp="price" content="([\d,]+\.?\d*)"/);

    const changeMatch = html.match(/class="P6K39c">([+-][\d,]+\.?\d*)</) ||
        html.match(/data-price-change="([+-][\d,]+\.?\d*)"/);

    const percentMatch = html.match(/class="P6K39c">.*?\(([\d\.]+)%\)</) ||
        html.match(/data-price-change-percentage="([\d\.]+)"/);

    if (priceMatch) {
        const price = parseFloat(priceMatch[1].replace(/,/g, ''));
        const change = changeMatch ? parseFloat(changeMatch[1].replace(/,/g, '')) : 0;
        const percent = percentMatch ? parseFloat(percentMatch[1]) : 0;

        const result = {
            symbol,
            regularMarketPrice: price,
            regularMarketChange: change,
            regularMarketChangePercent: percent,
            shortName: cleanSymbol,
            source: 'GOOGLE_FINANCE',
            timestamp: new Date().toISOString(),
            cached: false
        };

        // Update cache
        scrapeCache.set(symbol, {
            data: result,
            timestamp: Date.now()
        });

        return result;
    }

    throw new Error('Price not found in HTML');
}

/**
 * Get cached price if available and not expired
 */
function getCachedPrice(symbol) {
    const cached = scrapeCache.get(symbol);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        return { ...cached.data, cached: true };
    }
    return null;
}

/**
 * Get live price with cache check first
 */
async function getLivePrice(symbol) {
    // Check cache first
    const cached = getCachedPrice(symbol);
    if (cached) {
        return cached;
    }

    // Fetch fresh data
    return scrapeLivePriceWithRetry(symbol);
}

/**
 * Bulk Scrape with concurrency limit
 */
async function bulkScrape(symbols, concurrency = 5) {
    if (Date.now() < scraperCooldownUntil) {
        return [];
    }

    const results = [];

    for (let i = 0; i < symbols.length; i += concurrency) {
        if (Date.now() < scraperCooldownUntil) break;
        const batch = symbols.slice(i, i + concurrency);
        const batchResults = await Promise.allSettled(
            batch.map(s => getLivePrice(s))
        );

        batchResults.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                results.push(result.value);
            } else {
                console.error(`Failed to scrape ${batch[index]}: ${result.reason}`);
                results.push(null);
            }
        });
    }

    return results;
}

/**
 * Clear cache for testing
 */
function clearCache() {
    scrapeCache.clear();
}

module.exports = {
    scrapeLivePrice,
    scrapeLivePriceWithRetry,
    getLivePrice,
    getCachedPrice,
    bulkScrape,
    clearCache
};
