// Stock Universe Service - Full NSE/BSE Stock List
// Provides access to all 7200+ listed Indian stocks with persistent caching

const https = require('https');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const CACHE_FILE = path.join(DATA_DIR, 'stock_universe.json');
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    } catch (err) {
        console.error('Failed to create data directory:', err);
    }
}

// Cache for stock universe (In-memory)
let stockUniverseCache = {
    all: [],
    nse: [],
    bse: [],
    lastFetched: null,
    isInitialized: false
};

// Top/Seed stocks (used if fetch fails or for immediate access)
const TOP_STOCKS = [
    // Banking
    { symbol: 'HDFCBANK', name: 'HDFC Bank', sector: 'Banking', exchange: 'NSE', marketCap: 1100000 },
    { symbol: 'ICICIBANK', name: 'ICICI Bank', sector: 'Banking', exchange: 'NSE', marketCap: 650000 },
    { symbol: 'SBIN', name: 'State Bank of India', sector: 'Banking', exchange: 'NSE', marketCap: 500000 },
    { symbol: 'KOTAKBANK', name: 'Kotak Mahindra Bank', sector: 'Banking', exchange: 'NSE', marketCap: 380000 },
    { symbol: 'AXISBANK', name: 'Axis Bank', sector: 'Banking', exchange: 'NSE', marketCap: 320000 },
    { symbol: 'INDUSINDBK', name: 'IndusInd Bank', sector: 'Banking', exchange: 'NSE', marketCap: 110000 },
    { symbol: 'BANKBARODA', name: 'Bank of Baroda', sector: 'Banking', exchange: 'NSE', marketCap: 100000 },

    // Financial Services (NBFC, Insurance)
    { symbol: 'BAJFINANCE', name: 'Bajaj Finance', sector: 'Financial Services', exchange: 'NSE', marketCap: 420000 },
    { symbol: 'BAJAJFINSV', name: 'Bajaj Finserv', sector: 'Financial Services', exchange: 'NSE', marketCap: 250000 },
    { symbol: 'LICI', name: 'Life Insurance Corp', sector: 'Financial Services', exchange: 'NSE', marketCap: 480000 },
    { symbol: 'SBILIFE', name: 'SBI Life Insurance', sector: 'Financial Services', exchange: 'NSE', marketCap: 140000 },
    { symbol: 'HDFCLIFE', name: 'HDFC Life', sector: 'Financial Services', exchange: 'NSE', marketCap: 130000 },
    { symbol: 'CHOLAFIN', name: 'Cholamandalam Inv', sector: 'Financial Services', exchange: 'NSE', marketCap: 90000 },
    { symbol: 'MUTHOOTFIN', name: 'Muthoot Finance', sector: 'Financial Services', exchange: 'NSE', marketCap: 60000 },
    { symbol: 'PFC', name: 'Power Finance Corp', sector: 'Financial Services', exchange: 'NSE', marketCap: 80000 },

    // IT
    { symbol: 'TCS', name: 'Tata Consultancy Services', sector: 'Information Technology', exchange: 'NSE', marketCap: 1400000 },
    { symbol: 'INFY', name: 'Infosys', sector: 'Information Technology', exchange: 'NSE', marketCap: 700000 },
    { symbol: 'HCLTECH', name: 'HCL Technologies', sector: 'Information Technology', exchange: 'NSE', marketCap: 320000 },
    { symbol: 'WIPRO', name: 'Wipro', sector: 'Information Technology', exchange: 'NSE', marketCap: 280000 },
    { symbol: 'LTIM', name: 'LTIMindtree', sector: 'Information Technology', exchange: 'NSE', marketCap: 150000 },
    { symbol: 'TECHM', name: 'Tech Mahindra', sector: 'Information Technology', exchange: 'NSE', marketCap: 120000 },

    // Energy & Power
    { symbol: 'RELIANCE', name: 'Reliance Industries', sector: 'Energy', exchange: 'NSE', marketCap: 1800000, price: 1388.50 },
    { symbol: 'NTPC', name: 'NTPC Limited', sector: 'Energy', exchange: 'NSE', marketCap: 300000 },
    { symbol: 'ONGC', name: 'Oil & Natural Gas Corp', sector: 'Energy', exchange: 'NSE', marketCap: 250000 },
    { symbol: 'POWERGRID', name: 'Power Grid Corp', sector: 'Energy', exchange: 'NSE', marketCap: 240000 },
    { symbol: 'ADANIGREEN', name: 'Adani Green Energy', sector: 'Energy', exchange: 'NSE', marketCap: 200000 },
    { symbol: 'TATAPOWER', name: 'Tata Power', sector: 'Energy', exchange: 'NSE', marketCap: 110000 },
    { symbol: 'COALINDIA', name: 'Coal India', sector: 'Energy', exchange: 'NSE', marketCap: 150000 },
    { symbol: 'IOC', name: 'Indian Oil Corp', sector: 'Energy', exchange: 'NSE', marketCap: 140000 },
    { symbol: 'BPCL', name: 'Bharat Petroleum', sector: 'Energy', exchange: 'NSE', marketCap: 100000 },

    // Auto
    { symbol: 'MARUTI', name: 'Maruti Suzuki', sector: 'Automobile', exchange: 'NSE', marketCap: 350000 },
    { symbol: 'TATAMOTORS', name: 'Tata Motors', sector: 'Automobile', exchange: 'NSE', marketCap: 300000 },
    { symbol: 'M&M', name: 'Mahindra & Mahindra', sector: 'Automobile', exchange: 'NSE', marketCap: 220000 },
    { symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto', sector: 'Automobile', exchange: 'NSE', marketCap: 200000 },
    { symbol: 'EICHERMOT', name: 'Eicher Motors', sector: 'Automobile', exchange: 'NSE', marketCap: 110000 },
    { symbol: 'HEROMOTOCO', name: 'Hero MotoCorp', sector: 'Automobile', exchange: 'NSE', marketCap: 90000 },

    // Consumer Goods (FMCG)
    { symbol: 'ITC', name: 'ITC Limited', sector: 'Consumer Goods', exchange: 'NSE', marketCap: 520000 },
    { symbol: 'HINDUNILVR', name: 'Hindustan Unilever', sector: 'Consumer Goods', exchange: 'NSE', marketCap: 580000 },
    { symbol: 'NESTLEIND', name: 'Nestle India', sector: 'Consumer Goods', exchange: 'NSE', marketCap: 240000 },
    { symbol: 'TITAN', name: 'Titan Company', sector: 'Consumer Goods', exchange: 'NSE', marketCap: 300000 },
    { symbol: 'ASIANPAINT', name: 'Asian Paints', sector: 'Consumer Goods', exchange: 'NSE', marketCap: 280000 },
    { symbol: 'BRITANNIA', name: 'Britannia Industries', sector: 'Consumer Goods', exchange: 'NSE', marketCap: 120000 },
    { symbol: 'DMART', name: 'Avenue Supermarts', sector: 'Consumer Goods', exchange: 'NSE', marketCap: 250000 },

    // Pharma
    { symbol: 'SUNPHARMA', name: 'Sun Pharmaceutical', sector: 'Pharmaceuticals', exchange: 'NSE', marketCap: 350000 },
    { symbol: 'DIVISLAB', name: 'Divis Laboratories', sector: 'Pharmaceuticals', exchange: 'NSE', marketCap: 100000 },
    { symbol: 'CIPLA', name: 'Cipla', sector: 'Pharmaceuticals', exchange: 'NSE', marketCap: 110000 },
    { symbol: 'DRREDDY', name: 'Dr. Reddys Labs', sector: 'Pharmaceuticals', exchange: 'NSE', marketCap: 100000 },
    { symbol: 'APOLLOHOSP', name: 'Apollo Hospitals', sector: 'Pharmaceuticals', exchange: 'NSE', marketCap: 90000 },

    // Metals
    { symbol: 'TATASTEEL', name: 'Tata Steel', sector: 'Metals & Mining', exchange: 'NSE', marketCap: 180000 },
    { symbol: 'JSWSTEEL', name: 'JSW Steel', sector: 'Metals & Mining', exchange: 'NSE', marketCap: 200000 },
    { symbol: 'HINDALCO', name: 'Hindalco', sector: 'Metals & Mining', exchange: 'NSE', marketCap: 120000 },
    { symbol: 'VEDL', name: 'Vedanta', sector: 'Metals & Mining', exchange: 'NSE', marketCap: 100000 },

    // Telecom
    { symbol: 'BHARTIARTL', name: 'Bharti Airtel', sector: 'Telecom', exchange: 'NSE', marketCap: 600000 },
    { symbol: 'IDEA', name: 'Vodafone Idea', sector: 'Telecom', exchange: 'NSE', marketCap: 50000 },

    // Infrastructure & Real Estate
    { symbol: 'LT', name: 'Larsen & Toubro', sector: 'Infrastructure', exchange: 'NSE', marketCap: 450000 },
    { symbol: 'ADANIENT', name: 'Adani Enterprises', sector: 'Infrastructure', exchange: 'NSE', marketCap: 350000 },
    { symbol: 'ADANIPORTS', name: 'Adani Ports', sector: 'Infrastructure', exchange: 'NSE', marketCap: 280000 },
    { symbol: 'ULTRACEMCO', name: 'UltraTech Cement', sector: 'Infrastructure', exchange: 'NSE', marketCap: 280000 },
    { symbol: 'DLF', name: 'DLF Limited', sector: 'Real Estate', exchange: 'NSE', marketCap: 200000 },

    // Chemicals
    { symbol: 'PIDILITIND', name: 'Pidilite Industries', sector: 'Chemicals', exchange: 'NSE', marketCap: 150000 },
    { symbol: 'SRF', name: 'SRF Limited', sector: 'Chemicals', exchange: 'NSE', marketCap: 70000 },
];

/**
 * Fetch NSE Stock List CSV and parse it
 */
async function fetchNSECSV() {
    return new Promise((resolve, reject) => {
        const url = 'https://archives.nseindia.com/content/equities/EQUITY_L.csv';
        const options = {
            timeout: 15000,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9',
                'Cache-Control': 'no-cache',
                'Pragma': 'no-cache'
            }
        };

        https.get(url, options, (res) => {
            if (res.statusCode !== 200) {
                res.resume();
                return reject(new Error(`Failed to fetch NSE list: ${res.statusCode} ${res.statusMessage}`));
            }

            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const lines = data.split('\n');
                    const stocks = [];
                    // Headers: SYMBOL,NAME OF COMPANY,SERIES,DATE OF LISTING,PAID UP VALUE,MARKET LOT,ISIN NUMBER,FACE VALUE
                    for (let i = 1; i < lines.length; i++) {
                        const line = lines[i].trim();
                        if (!line) continue;

                        const cells = line.split(',');
                        if (cells.length < 2) continue;

                        const symbol = cells[0].trim();
                        const name = cells[1].trim().replace(/^"|"$/g, '');
                        const series = cells[2].trim();

                        if (series === 'EQ' || series === 'BE') { // Equity and Book Entry
                            stocks.push({
                                symbol,
                                name,
                                sector: 'NSE Equity',
                                exchange: 'NSE',
                                marketCap: 0 // Placeholder
                            });
                        }
                    }
                    resolve(stocks);
                } catch (e) {
                    reject(e);
                }
            });
        }).on('error', reject);
    });
}

/**
 * Fetch BSE Stock List and parse it
 */
async function fetchBSEStocks() {
    return new Promise((resolve, reject) => {
        // BSE provides a publicly accessible JSON endpoint
        const url = 'https://api.bseindia.com/BseIndiaAPI/api/ListofScripData/w?Group=&Scripcode=&industry=&segment=Equity&status=Active';
        const options = {
            timeout: 20000, // Increased timeout
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*',
                'Referer': 'https://www.bseindia.com/',
                'Origin': 'https://www.bseindia.com'
            }
        };

        https.get(url, options, (res) => {
            if (res.statusCode !== 200) {
                res.resume();
                return reject(new Error(`Failed to fetch BSE list: ${res.statusCode}`));
            }

            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    // Handle both direct array (new API) and Table object (old API)
                    const items = Array.isArray(json) ? json : (json.Table || []);

                    const stocks = items.map(item => ({
                        symbol: item.scrip_cd || item.SCRIP_CD,
                        name: item.Scrip_Name || item.SCRIP_NAME || '',
                        sector: 'BSE Equity',
                        exchange: 'BSE',
                        marketCap: 0
                    })).filter(s => s.symbol && s.name);
                    resolve(stocks);
                } catch (e) {
                    console.warn('BSE JSON parse failed, trying alternate...');
                    resolve([]); // Return empty, will use NSE only
                }
            });
        }).on('error', (e) => {
            console.warn('❌ BSE fetch failed (Network/Parse):', e.message);
            resolve([]); // Graceful fallback
        });
    });
}

function loadCache(allowStale = false) {
    try {
        if (fs.existsSync(CACHE_FILE)) {
            const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
            const data = JSON.parse(raw);
            const age = Date.now() - new Date(data.timestamp).getTime();

            if (data.stocks && data.stocks.length > 0 && (allowStale || age < CACHE_DURATION)) {
                const label = age < CACHE_DURATION ? 'local cache' : 'stale local cache';
                console.log(`📂 Loaded ${data.stocks.length} stocks from ${label} (${(age / 3600000).toFixed(1)}h old)`);
                return data.stocks;
            } else {
                console.log('⚠️ Cache expired or invalid, refetching...');
                return null;
            }
        }
    } catch (e) {
        console.warn('Failed to load cache:', e.message);
    }
    return null;
}

function saveCache(stocks) {
    try {
        const data = {
            timestamp: new Date(),
            stocks: stocks
        };
        fs.writeFileSync(CACHE_FILE, JSON.stringify(data));
        console.log(`💾 Saved ${stocks.length} stocks to local cache`);
    } catch (e) {
        console.error('Failed to save cache:', e.message);
    }
}

// Helper to classify sector based on name and symbol
function classifySector(symbol, name) {
    const text = (symbol + ' ' + name).toLowerCase();

    // Banking
    if (text.includes('bank') || text.includes('kvb') || text.includes('pnb') || text.includes('sbi')) return 'Banking';

    // Financial Services (NBFC, Insurance, Asset Management)
    if (text.includes('finance') || text.includes('capital') || text.includes('nbfc') || text.includes('insurance') || text.includes('invest') || text.includes('asset') || text.includes('wealth') || text.includes('holdings') || symbol === 'HDFC' || symbol === 'LICI' || symbol === 'PFC' || symbol === 'REC') return 'Financial Services';

    // IT
    if (text.includes('tech') || text.includes('software') || text.includes('info') || text.includes('digital') || text.includes('compute') || text.includes('system') || text.includes('data') || symbol === 'TCS' || symbol === 'WIPRO') return 'Information Technology';

    // Pharma & Healthcare
    if (text.includes('pharma') || text.includes('health') || text.includes('biotech') || text.includes('drug') || text.includes('hospital') || text.includes('lab') || text.includes('care') || symbol === 'DIVISLAB') return 'Pharmaceuticals';

    // Auto
    if (text.includes('auto') || text.includes('motor') || text.includes('tyre') || text.includes('part') || text.includes('vehic') || symbol === 'M&M') return 'Automobile';

    // Energy
    if (text.includes('power') || text.includes('energy') || text.includes('oil') || text.includes('gas') || text.includes('solar') || text.includes('renew') || symbol === 'NTPC' || symbol === 'ONGC') return 'Energy';

    // Metals
    if (text.includes('steel') || text.includes('metal') || text.includes('iron') || text.includes('alumini') || text.includes('copp') || text.includes('mining') || text.includes('zinc') || symbol === 'VEDL') return 'Metals & Mining';

    // Infra & Real Estate
    if (text.includes('infra') || text.includes('build') || text.includes('construct') || text.includes('cement') || text.includes('real') || text.includes('estate') || text.includes('proper') || text.includes('dlf') || text.includes('lodha')) return 'Real Estate';

    // Telecom
    if (text.includes('tele') || text.includes('comm') || text.includes('media') || text.includes('news') || text.includes('entert') || symbol === 'IDEA' || symbol === 'BHARTIARTL') return 'Telecom';

    // Consumer Goods
    if (text.includes('food') || text.includes('bever') || text.includes('fmcg') || text.includes('consumer') || text.includes('retail') || text.includes('mart') || text.includes('shoe') || text.includes('cloth') || text.includes('titan') || text.includes('paint') || symbol === 'ITC' || symbol === 'HUL' || symbol === 'DMART') return 'Consumer Goods';

    // Chemicals
    if (text.includes('chem') || text.includes('fertili') || text.includes('plastic') || symbol === 'UPL' || symbol === 'PIIND') return 'Chemicals';

    return 'Other Industrials';
}

/**
 * Initialize the stock universe
 */
async function initializeUniverse(forceRefresh = false) {
    if (stockUniverseCache.isInitialized && !forceRefresh) return stockUniverseCache.all;

    console.log('🔄 Initializing Full Stock Universe...');

    // 1. Try Load from Cache (unless force refresh)
    let cachedStocks = forceRefresh ? null : loadCache();

    // 2. Try Fetch from NSE and BSE if cache missing or we want fresh list
    if (!cachedStocks) {
        try {
            console.log('📡 Fetching fresh stock data from NSE and BSE...');
            const [nseStocks, bseStocks] = await Promise.all([
                fetchNSECSV().catch(e => { console.warn('NSE fetch failed:', e.message); return []; }),
                fetchBSEStocks().catch(e => { console.warn('BSE fetch failed:', e.message); return []; })
            ]);

            console.log(`✅ Fetched ${nseStocks.length} stocks from NSE`);
            console.log(`✅ Fetched ${bseStocks.length} stocks from BSE`);

            // Apply sector classification to NSE stocks
            nseStocks.forEach(s => {
                if (s.sector === 'NSE Equity') {
                    s.sector = classifySector(s.symbol, s.name);
                }
            });

            // Apply sector classification to BSE stocks
            bseStocks.forEach(s => {
                if (s.sector === 'BSE Equity') {
                    s.sector = classifySector(s.symbol, s.name);
                }
            });

            // Combine NSE + BSE + TOP_STOCKS (deduplicated)
            // Preserve previously cached entries (e.g. BSE) if a live source returned empty
            const previousStocks = loadCache(true) || [];
            const combinedMap = new Map();

            if (nseStocks.length > 0 || bseStocks.length > 0) {
                previousStocks.forEach(s => {
                    if (s && s.symbol) combinedMap.set(s.symbol, s);
                });

                // Add BSE first (lower priority)
                bseStocks.forEach(s => combinedMap.set(s.symbol, s));

                // Add NSE (higher priority, overwrites BSE duplicates)
                nseStocks.forEach(s => combinedMap.set(s.symbol, s));

                // Add TOP_STOCKS (highest priority - better metadata)
                TOP_STOCKS.forEach(s => combinedMap.set(s.symbol, s));

                cachedStocks = Array.from(combinedMap.values());
                console.log(`📊 Total unique stocks: ${cachedStocks.length}`);

                // Save to Cache only if we actually fetched fresh data
                saveCache(cachedStocks);
            } else if (previousStocks.length > 0) {
                console.warn(`⚠️ Live NSE/BSE fetches returned no data; retaining ${previousStocks.length} cached stocks.`);
                cachedStocks = previousStocks;
            } else {
                cachedStocks = [...TOP_STOCKS];
            }
        } catch (error) {
            console.warn('❌ Failed to fetch live stock lists:', error.message);
        }
    }

    // 3. Enrich with Mock Data for Demo (Deterministic)
    if (cachedStocks) {
        cachedStocks.forEach(s => {
            // Seed based on symbol for consistency
            const seed = s.symbol.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
            const rand = (offset = 0) => {
                const x = Math.sin(seed + offset) * 10000;
                return x - Math.floor(x);
            };

            // Double check classification
            if (!s.sector || s.sector === 'NSE Equity' || s.sector === 'BSE Equity' || s.sector === 'Unknown') {
                s.sector = classifySector(s.symbol, s.name);
            }
            // Fallback sector if still unknown
            if (s.sector === 'Other Industrials' && rand(1) > 0.5) {
                const sectors = ['Information Technology', 'Banking', 'Finance', 'Capital Goods', 'Textiles', 'Consumer Durables'];
                s.sector = sectors[Math.floor(rand(2) * sectors.length)];
            }

            // Mock Data if missing
            if (!s.marketCap || s.marketCap === 0) {
                // Skew towards small/mid cap
                const tier = rand(3);
                if (tier > 0.95) s.marketCap = 50000 + rand(4) * 200000; // Large Cap
                else if (tier > 0.7) s.marketCap = 10000 + rand(4) * 40000; // Mid Cap
                else s.marketCap = 100 + rand(4) * 10000; // Small Cap
            }

            if (!s.pe) s.pe = 5 + rand(5) * 80;
            if (!s.roe) s.roe = -10 + rand(6) * 40;
            if (!s.price) s.price = 10 + rand(7) * 5000;
            if (!s.changePercent) s.changePercent = -5 + rand(8) * 10;

            // Mock Data for New Screener Features
            if (!s.sentimentScore) s.sentimentScore = rand(9); // 0 to 1
            if (!s.analystRating) {
                const r = rand(10);
                s.analystRating = r > 0.8 ? 'STRONG BUY' : r > 0.6 ? 'BUY' : r > 0.4 ? 'HOLD' : r > 0.2 ? 'SELL' : 'STRONG SELL';
            }
            if (!s.logoUrl) {
                // Placeholder logo service or initials
                s.logoUrl = `https://ui-avatars.com/api/?name=${s.symbol}&background=random&color=fff&size=64`;
            }
            if (s.isWatchlisted === undefined) s.isWatchlisted = rand(11) > 0.8;

            // Prediction Data for 2-Week Forecast
            if (!s.prediction) {
                const trend = rand(12) > 0.5 ? 1 : -1;
                const change = rand(13) * 15 * trend; // -15% to +15%
                s.prediction = {
                    target: parseFloat((s.price * (1 + change / 100)).toFixed(2)),
                    percent: parseFloat(change.toFixed(1))
                };
            }
        });

        // Re-save enriched data to cache
        // saveCache(cachedStocks); // Optional: Save if we want to persist mock data

        updateInMemoryCache(cachedStocks);
        return stockUniverseCache.all;
    }

    // 4. Final Fallback (Should rarely hit)
    console.warn('⚠️ Using fallback seed list (29 stocks)');
    updateInMemoryCache(TOP_STOCKS);
    return stockUniverseCache.all;
}

function mergeWithTopStocks(fetchedStocks) {
    const stockMap = new Map();
    // Add fetched
    fetchedStocks.forEach(s => stockMap.set(s.symbol, s));
    // Overwrite with Top Stocks (better metadata)
    TOP_STOCKS.forEach(s => stockMap.set(s.symbol, s));
    return Array.from(stockMap.values());
}

function updateInMemoryCache(stocks) {
    stockUniverseCache.all = stocks;
    stockUniverseCache.nse = stocks.filter(s => s.exchange === 'NSE');
    stockUniverseCache.isInitialized = true;
    stockUniverseCache.lastFetched = new Date();
}

// Get all sectors
async function getAllSectors() {
    const universe = await initializeUniverse();
    const sectors = new Set(universe.map(s => s.sector));
    return Array.from(sectors).filter(Boolean).sort();
}

// Get stocks by sector
async function getStocksBySector(sector) {
    const universe = await initializeUniverse();
    return universe.filter(s => s.sector && s.sector.toLowerCase() === sector.toLowerCase());
}

// Search stocks with full universe
async function searchUniverse(query) {
    const universe = await initializeUniverse();
    const q = (query || '').toLowerCase();

    return universe.filter(s =>
        (s.symbol && s.symbol.toLowerCase().includes(q)) ||
        (s.name && s.name.toLowerCase().includes(q))
    ).slice(0, 50);
}

// Paginated universe access
async function getPagedUniverse(page = 1, limit = 50, filters = {}) {
    let universe = await initializeUniverse();

    // Apply filters
    if (filters.sector) {
        universe = universe.filter(s => s.sector && s.sector.toLowerCase() === filters.sector.toLowerCase());
    }

    const startIndex = (page - 1) * limit;
    const paged = universe.slice(startIndex, startIndex + limit);

    return {
        total: universe.length,
        page,
        limit,
        totalPages: Math.ceil(universe.length / limit),
        data: paged
    };
}

/**
 * Get top movers (gainers/losers)
 */
async function getTopMovers(yahooFinance, type = 'gainers', limit = 10) {
    const universe = await initializeUniverse();
    // For performance, we take top 100 stocks by market cap and check their current status
    const candidates = universe.slice(0, 100).map(s => s.symbol);

    try {
        const quotes = await yahooFinance.quote(candidates.map(s => s.endsWith('.NS') || s.endsWith('.BO') ? s : `${s}.NS`));
        const quotesArray = Array.isArray(quotes) ? quotes : [quotes];

        const movers = quotesArray
            .filter(q => q && q.regularMarketChangePercent !== undefined)
            .map(q => ({
                symbol: q.symbol.replace('.NS', '').replace('.BO', ''),
                name: q.shortName || q.symbol,
                price: q.regularMarketPrice,
                change: q.regularMarketChange,
                changePercent: q.regularMarketChangePercent
            }))
            .sort((a, b) => type === 'gainers' ? b.changePercent - a.changePercent : a.changePercent - b.changePercent);

        return movers.slice(0, limit);
    } catch (e) {
        console.warn('Failed to fetch top movers live, using universe cache:', e.message);
        return universe
            .slice(0, 100)
            .sort((a, b) => type === 'gainers' ? (b.changePercent || 0) - (a.changePercent || 0) : (a.changePercent || 0) - (b.changePercent || 0))
            .slice(0, limit);
    }
}

/**
 * Get 52-week high/low data
 */
async function get52WeekHighLow(yahooFinance, symbol) {
    try {
        const mapped = symbol.endsWith('.NS') || symbol.endsWith('.BO') ? symbol : `${symbol}.NS`;
        const quote = await yahooFinance.quote(mapped);
        return {
            high: quote.fiftyTwoWeekHigh,
            low: quote.fiftyTwoWeekLow,
            current: quote.regularMarketPrice,
            distFromHigh: ((quote.fiftyTwoWeekHigh - quote.regularMarketPrice) / quote.fiftyTwoWeekHigh * 100).toFixed(2),
            distFromLow: ((quote.regularMarketPrice - quote.fiftyTwoWeekLow) / quote.fiftyTwoWeekLow * 100).toFixed(2)
        };
    } catch (e) {
        return { high: 0, low: 0, current: 0, error: e.message };
    }
}

module.exports = {
    TOP_STOCKS, // Still export for compat
    initializeUniverse,
    getAllSectors,
    getStocksBySector,
    searchStocks: searchUniverse, // Alias for compat
    getPagedUniverse,
    getTopMovers,
    get52WeekHighLow,
    // Keep internal for compat
    searchUniverse
};
