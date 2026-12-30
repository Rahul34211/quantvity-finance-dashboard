// API Service for communicating with the backend
// Same-origin by default: works behind the Vite proxy in development and
// behind the Express static host in production. Set VITE_API_BASE_URL only
// when the API is intentionally deployed on a separate trusted origin.
export const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

// ============ CLIENT-SIDE CACHING & DEDUPLICATION ============

interface CacheEntry<T> {
    data: T;
    timestamp: number;
    ttl: number;
}

// Cache for API responses
const apiCache = new Map<string, CacheEntry<any>>();

// In-flight requests for deduplication
const inFlightRequests = new Map<string, Promise<any>>();

// Default TTL values (in milliseconds)
const TTL = {
    QUOTES: 30 * 1000,        // 30 seconds for real-time quotes
    ANALYSIS: 5 * 60 * 1000,  // 5 minutes for analysis (expensive)
    STATIC: 10 * 60 * 1000,   // 10 minutes for static data
    NEWS: 2 * 60 * 1000       // 2 minutes for news
};

function getCacheKey(endpoint: string, body?: any): string {
    return body ? `${endpoint}:${JSON.stringify(body)}` : endpoint;
}

function getFromCache<T>(key: string): T | null {
    const entry = apiCache.get(key);
    if (entry && Date.now() - entry.timestamp < entry.ttl) {
        return entry.data as T;
    }
    if (entry) {
        apiCache.delete(key); // Clean up expired entry
    }
    return null;
}

function setCache<T>(key: string, data: T, ttl: number): void {
    apiCache.set(key, { data, timestamp: Date.now(), ttl });
}

// Clear stale cache entries periodically
setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of apiCache.entries()) {
        if (now - entry.timestamp > entry.ttl) {
            apiCache.delete(key);
        }
    }
}, 60 * 1000); // Clean up every minute

// Generic fetch wrapper with caching and deduplication
async function fetchAPI<T>(endpoint: string, options?: RequestInit & { ttl?: number }): Promise<T> {
    const isGet = !options?.method || options.method === 'GET';
    const cacheKey = getCacheKey(endpoint, options?.body);
    const ttl = options?.ttl ?? TTL.QUOTES;

    // Only cache GET requests
    if (isGet) {
        // Check cache first
        const cached = getFromCache<T>(cacheKey);
        if (cached) {
            return cached;
        }

        // Check for in-flight request (deduplication)
        const inFlight = inFlightRequests.get(cacheKey);
        if (inFlight) {
            return inFlight;
        }
    }

    const fetchPromise = (async () => {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options?.headers
            }
        });

        if (!response.ok) {
            let payload: any = null;
            try { payload = await response.json(); } catch { /* response may be non-JSON */ }
            throw new Error(payload?.warning || payload?.error || `API Error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();

        // Cache the result for GET requests
        if (isGet) {
            setCache(cacheKey, data, ttl);
        }

        return data;
    })();

    // Track in-flight request for deduplication
    if (isGet) {
        inFlightRequests.set(cacheKey, fetchPromise);
        fetchPromise.finally(() => {
            inFlightRequests.delete(cacheKey);
        });
    }

    return fetchPromise;
}

// ============ STOCK DATA ============

export async function getStockQuote(symbol: string) {
    return fetchAPI(`/stock/${symbol}`);
}

export async function getStockQuotes(symbols: string) {
    return fetchAPI<any[]>(`/stocks?symbols=${symbols}`);
}

export async function getStockHistory(symbol: string, range: string = '1y', interval: string = '1d') {
    const params = new URLSearchParams();
    params.append('range', range);
    params.append('interval', interval);

    return fetchAPI(`/stock/${symbol}/history?${params.toString()}`);
}

export async function get10YearHistory(symbol: string) {
    return fetchAPI(`/stock/${symbol}/history/10y`);
}

export async function getEarningsData(symbol: string) {
    return fetchAPI<{ symbol: string; history: any[] }>(`/stock/${symbol}/earnings`);
}

export async function searchStocks(query: string) {
    // Use the full universe search endpoint
    return fetchAPI(`/stock-universe/search?q=${encodeURIComponent(query)}`);
}

export async function getSectorRotation() {
    return fetchAPI<any[]>('/sectors/rotation');
}

// ============ FUNDAMENTALS ============

export async function getFundamentals(symbol: string) {
    return fetchAPI(`/fundamentals/${symbol}`, { ttl: TTL.ANALYSIS });
}

export async function getFinancials(symbol: string) {
    return fetchAPI(`/stock/${symbol}/financials`, { ttl: TTL.ANALYSIS });
}

// ============ SMART MONEY ============

export async function getFIIDIIData() {
    return fetchAPI('/smart-money/fii-dii');
}

export async function getBulkDeals() {
    return fetchAPI('/smart-money/bulk-deals');
}

export async function getInsiderTrades() {
    return fetchAPI('/smart-money/insider-trades');
}

export async function getHedgeFundHoldings() {
    return fetchAPI('/smart-money/hedge-funds');
}

export async function getSmartMoneySignals(symbol: string) {
    return fetchAPI(`/smart-money/signals/${symbol}`);
}

// ============ NEWS ============

export async function getMarketNews(category?: string) {
    const query = category ? `?category=${category}` : '';
    return fetchAPI(`/news${query}`, { ttl: TTL.NEWS });
}

export async function getNewsForSymbol(symbol: string) {
    return fetchAPI(`/news/${symbol}`);
}

export async function getSentiment(symbol: string) {
    return fetchAPI(`/sentiment/${symbol}`);
}

// ============ ANALYSIS ============
export async function getBacktestData(symbol: string, strategy: string = 'quant', range: string = '2y') {
    return fetchAPI(`/backtest/${symbol}?strategy=${strategy}&range=${range}`, { ttl: TTL.ANALYSIS });
}

export async function analyzeSymbol(symbol: string) {
    return fetchAPI(`/analyze/${symbol}`, { ttl: TTL.ANALYSIS });
}

export async function getMasterAnalysis(symbol: string) {
    return fetchAPI(`/master-analysis/${symbol}`, { ttl: TTL.ANALYSIS });
}

export async function getPredictions(page: number = 1, limit: number = 50, search: string = '') {
    return fetchAPI(`/predictions?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`, { ttl: TTL.QUOTES });
}

export async function getResearchReport(symbol: string) {
    return fetchAPI(`/research/report/${symbol}`, { ttl: TTL.ANALYSIS });
}

export async function bulkAnalyze(symbols: string[]) {
    return fetchAPI('/bulk-analyze', {
        method: 'POST',
        body: JSON.stringify({ symbols })
    });
}

// ============ PRE-MARKET ============

export async function getIPOs() {
    return fetchAPI('/ipo', { ttl: TTL.QUOTES }); // Reduced cache time for fresh updates
}

export async function getPreMarketBriefing() {
    return fetchAPI('/pre-market');
}

// ============ CRYPTO & COMMODITIES ============

export async function getCryptoData() {
    return fetchAPI('/crypto');
}

export async function getCommoditiesData() {
    return fetchAPI('/commodities');
}

// ============ PORTFOLIO ============

export async function getPortfolio(userId: string = 'default') {
    return fetchAPI(`/portfolio/${userId}`);
}

export async function addHolding(userId: string = 'default', holding: {
    symbol: string;
    quantity: number;
    avgPrice: number;
    type?: string;
}) {
    return fetchAPI(`/portfolio/${userId}/holding`, {
        method: 'POST',
        body: JSON.stringify(holding)
    });
}

export async function getPortfolioValue(userId: string = 'default') {
    return fetchAPI(`/portfolio/${userId}/value`);
}

// ============ ALERTS ============

export async function getServerAlerts() {
    return fetchAPI('/alerts');
}

export async function createServerAlert(alert: {
    symbol: string;
    condition: 'above' | 'below';
    targetPrice: number;
    type?: string;
}) {
    return fetchAPI('/alerts', {
        method: 'POST',
        body: JSON.stringify(alert)
    });
}

export async function deleteServerAlert(id: string) {
    return fetchAPI(`/alerts/${id}`, { method: 'DELETE' });
}

// ============ SCREENER ============

export async function getScreenerData(filters?: {
    sector?: string;
    minPe?: number;
    maxPe?: number;
    minRoe?: number;
    maxRoe?: number;
    minMarketCap?: number;
    maxMarketCap?: number;
    minPrice?: number;
    maxPrice?: number;
    sentiment?: string;
    rating?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
}) {
    const params = new URLSearchParams();
    if (filters?.sector) params.append('sector', filters.sector);
    if (filters?.minPe !== undefined) params.append('minPe', filters.minPe.toString());
    if (filters?.maxPe !== undefined) params.append('maxPe', filters.maxPe.toString());
    if (filters?.minRoe !== undefined) params.append('minRoe', filters.minRoe.toString());
    if (filters?.maxRoe !== undefined) params.append('maxRoe', filters.maxRoe.toString());
    if (filters?.minMarketCap !== undefined) params.append('minMarketCap', filters.minMarketCap.toString());
    if (filters?.maxMarketCap !== undefined) params.append('maxMarketCap', filters.maxMarketCap.toString());
    if (filters?.minPrice !== undefined) params.append('minPrice', filters.minPrice.toString());
    if (filters?.maxPrice !== undefined) params.append('maxPrice', filters.maxPrice.toString());
    if (filters?.sentiment) params.append('sentiment', filters.sentiment);
    if (filters?.rating) params.append('rating', filters.rating);
    if (filters?.sortBy) params.append('sortBy', filters.sortBy);
    if (filters?.sortOrder) params.append('sortOrder', filters.sortOrder);
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());

    return fetchAPI(`/screener?${params.toString()}`, { ttl: TTL.STATIC });
}

// ============ ADVISOR ============

export async function getAdvisorUniverse(strategy: string = 'balanced') {
    return fetchAPI(`/advisor/universe?strategy=${strategy}`);
}

// ============ EARNINGS CALENDAR ============

export async function getEarningsCalendar(days: number = 30) {
    return fetchAPI(`/earnings-calendar?days=${days}`);
}

// ============ HEALTH CHECK ============

export async function healthCheck() {
    return fetchAPI('/health');
}


export async function getIntegrationStatus() {
    const response = await fetch(`${API_BASE}/integrations/status`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.warning || data?.error || `Integration status HTTP ${response.status}`);
    return data;
}

export async function getNseResearchTools() {
    const response = await fetch(`${API_BASE}/research/nse/tools`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || `NSE MCP HTTP ${response.status}`);
    return data;
}

export async function getNseResearchQuote(symbol: string) {
    const response = await fetch(`${API_BASE}/research/nse/quote/${encodeURIComponent(symbol)}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || `NSE quote HTTP ${response.status}`);
    return data;
}

export async function getNseResearchHistory(symbol: string, months = 3) {
    const response = await fetch(`${API_BASE}/research/nse/history/${encodeURIComponent(symbol)}?months=${months}`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || `NSE history HTTP ${response.status}`);
    return data;
}
