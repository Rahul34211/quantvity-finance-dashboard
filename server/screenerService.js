// Screener.in scraping service for Indian stock fundamentals
// Uses web scraping to fetch ROE, PE, CAGR, D/E and other metrics

const https = require('https');
const http = require('http');

// Simple HTML fetch without external dependencies
function fetchHTML(url) {
    return new Promise((resolve, reject) => {
        const protocol = url.startsWith('https') ? https : http;
        protocol.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.5',
            },
            timeout: 10000
        }, (res) => {
            const { statusCode } = res;
            if (statusCode !== 200) {
                res.resume(); // Consume response data to free up memory
                return reject(new Error(`Request Failed. Status Code: ${statusCode}`));
            }

            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve(data));
        }).on('error', (e) => {
            reject(new Error(`Network Error: ${e.message}`));
        }).on('timeout', () => {
            reject(new Error('Request Timeout after 10s'));
        });
    });
}

// Extract number from string (handles Indian number format)
function parseNumber(str) {
    if (!str) return null;
    const cleaned = str.replace(/[₹%,\s]/g, '').trim();
    const num = parseFloat(cleaned);
    return isNaN(num) ? null : num;
}

// Extract Quarterly Results from HTML
function extractQuarterlyResults(html) {
    const quarters = [];
    try {
        // Find the Quarterly Results table block
        const quartersSection = html.match(/Quarterly Results[\s\S]*?data-result-table[\s\S]*?<table[^>]*>([\s\S]*?)<\/table>/i);
        if (!quartersSection) return [];

        const tableHtml = quartersSection[1];

        // 1. Extract Headers (Dates)
        const headerMatch = tableHtml.match(/<thead>([\s\S]*?)<\/thead>/i);
        if (!headerMatch) return [];

        const dates = [];
        const dateMatches = headerMatch[1].match(/<th[^>]*>\s*([A-Za-z]{3}\s+\d{4})\s*/gi); // Matches "Sep 2022"
        if (dateMatches) {
            dateMatches.forEach(th => {
                const date = th.replace(/<[^>]+>/g, '').trim();
                dates.push(date);
            });
        }

        // 2. Extract Sales
        const salesRowVal = extractRowValues(tableHtml, 'Sales');
        const profitRowVal = extractRowValues(tableHtml, 'Net Profit');
        let epsRowVal = extractRowValues(tableHtml, 'EPS');

        // Fallback for EPS if mostly zeros (sometimes labeled "EPS in Rs")
        const epsSum = epsRowVal.reduce((a, b) => a + b, 0);
        if (epsSum === 0) {
            const altEps = extractRowValues(tableHtml, 'EPS in Rs');
            if (altEps.length > 0) epsRowVal = altEps;
        }

        // Combined into objects
        for (let i = 0; i < dates.length; i++) {
            if (i < salesRowVal.length) {
                quarters.push({
                    period: dates[i],
                    revenue: salesRowVal[i] || 0,
                    netProfit: profitRowVal[i] || 0,
                    eps: epsRowVal[i] || 0,
                    margin: salesRowVal[i] ? ((profitRowVal[i] / salesRowVal[i]) * 100).toFixed(2) : 0
                });
            }
        }

    } catch (e) {
        console.error('Error parsing quarterly results:', e.message);
    }
    return quarters;
}

// Helper to extract values from a specific row
function extractRowValues(tableHtml, rowName) {
    const values = [];

    // Create a safe regex to find the row by its visible text label
    // Matches: <tr> ... <td class="text">Sales</td> ... </tr>
    // We escape special chars in rowName just in case
    const safeName = rowName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Look for a row where the first cell contains the name
    // <td[^>]*>\s*Sales\s*<
    const rowRegex = new RegExp(`<tr[^>]*>[\\s\\S]*?<td[^>]*>[\\s\\S]*?${safeName}[\\s\\S]*?<\\/td>([\\s\\S]*?)<\\/tr>`, 'i');

    const rowMatch = tableHtml.match(rowRegex);

    if (rowMatch) {
        // rowMatch[1] contains the rest of the row (tds)
        const colMatches = rowMatch[1].match(/<td[^>]*>([\s\S]*?)<\/td>/gi);
        if (colMatches) {
            for (let i = 0; i < colMatches.length; i++) {
                const num = parseNumber(colMatches[i].replace(/<[^>]+>/g, ''));
                values.push(num !== null ? num : 0);
            }
        }
    }
    return values;
}

// Helper to extract a value from the top ratios list
function extractTopRatio(html, label) {
    // Escaping label for regex
    const escapedLabel = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Pattern: <span class="name"> Label </span> ... <span class="number"> Value </span>
    // More robust pattern that looks for the name span and the next number span within reasonable distance
    const regex = new RegExp(`<span[^>]*class="name"[^>]*>\\s*${escapedLabel}\\s*<\\/span>[\\s\\S]{0,300}?<span[^>]*class="number"[^>]*>([\\d\\.,]+)<\\/span>`, 'i');
    const match = html.match(regex);
    return match ? parseNumber(match[1]) : null;
}

// Extract metrics from Screener.in HTML
function extractMetricsFromHTML(html, symbol) {
    const metrics = {
        symbol,
        source: 'screener.in',
        fetchedAt: new Date().toISOString(),
        ratios: {},
        financials: {},
        quarters: [],
        peers: [],
        pros: [],
        cons: []
    };

    try {
        // Essential metrics
        metrics.ratios.marketCap = extractTopRatio(html, 'Market Cap');
        metrics.ratios.peRatio = extractTopRatio(html, 'Stock P/E');
        metrics.ratios.roe = extractTopRatio(html, 'ROE');
        metrics.ratios.roce = extractTopRatio(html, 'ROCE');
        metrics.ratios.dividendYield = extractTopRatio(html, 'Dividend Yield');
        metrics.ratios.faceValue = extractTopRatio(html, 'Face Value');

        // 52 week high/low are special (often two numbers in one li)
        const highMatch = html.match(/High\s*\/\s*Low[\s\S]*?<span[^>]*class="number"[^>]*>([\d\.,]+)<\/span>[\s\S]*?<span[^>]*class="number"[^>]*>([\d\.,]+)<\/span>/i);
        if (highMatch) {
            metrics.ratios.week52High = parseNumber(highMatch[1]);
            metrics.ratios.week52Low = parseNumber(highMatch[2]);
        }

        // Extended metrics
        metrics.ratios.debtToEquity = extractTopRatio(html, 'Debt to equity');
        metrics.ratios.promoterHolding = extractTopRatio(html, 'Promoter holding');
        metrics.ratios.pledgedPercent = extractTopRatio(html, 'Pledged percentage');
        metrics.ratios.interestCoverage = extractTopRatio(html, 'Interest Coverage');
        metrics.ratios.currentRatio = extractTopRatio(html, 'Current Ratio');
        metrics.ratios.opm = extractTopRatio(html, 'OPM');
        metrics.ratios.debtorDays = extractTopRatio(html, 'Debtor Days');
        metrics.ratios.inventoryDays = extractTopRatio(html, 'Inventory Days');
        metrics.ratios.industryPE = extractTopRatio(html, 'Industry PE');
        metrics.ratios.priceToBook = extractTopRatio(html, 'Price to book value');

        // Extract Compounded Profit Growth
        const cagr10 = html.match(/Profit\s*Growth[\s\S]*?10\s*Years:[\s\S]*?(?:<span[^>]*>)?([\d\.,]+)%/i);
        if (cagr10) metrics.ratios.profitCAGR10Y = parseNumber(cagr10[1]);

        const cagr5 = html.match(/Profit\s*Growth[\s\S]*?5\s*Years:[\s\S]*?(?:<span[^>]*>)?([\d\.,]+)%/i);
        if (cagr5) metrics.ratios.profitCAGR5Y = parseNumber(cagr5[1]);

        // Extract Pros/Cons
        const prosSection = html.match(/<div[^>]*class="[^"]*pros[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
        if (prosSection) {
            const proItems = prosSection[1].match(/<li[^>]*>([\s\S]*?)<\/li>/gi);
            if (proItems) metrics.pros = proItems.map(item => item.replace(/<[^>]+>/g, '').trim()).filter(Boolean);
        }

        const consSection = html.match(/<div[^>]*class="[^"]*cons[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
        if (consSection) {
            const conItems = consSection[1].match(/<li[^>]*>([\s\S]*?)<\/li>/gi);
            if (conItems) metrics.cons = conItems.map(item => item.replace(/<[^>]+>/g, '').trim()).filter(Boolean);
        }

        // Extract Real Quarterly Data
        metrics.quarters = extractQuarterlyResults(html);

    } catch (error) {
        console.error('Error parsing Screener HTML:', error.message);
    }

    return metrics;
}
// Calculate CAGR from annual data
function calculateCAGR(startValue, endValue, years) {
    if (!startValue || !endValue || years <= 0) return null;
    return ((Math.pow(endValue / startValue, 1 / years) - 1) * 100).toFixed(2);
}

// Fetch fundamental data for a stock
async function fetchFundamentals(symbol) {
    try {
        // Clean symbol for Screener URL
        const cleanSymbol = symbol.replace('.NS', '').replace('.BO', '').toUpperCase();
        const url = `https://www.screener.in/company/${cleanSymbol}/consolidated/`;

        console.log(`Fetching fundamentals for ${cleanSymbol} from Screener.in`);
        const html = await fetchHTML(url);

        if (html.includes('Page not found') || html.includes('404')) {
            // Try standalone if consolidated fails
            const standaloneUrl = `https://www.screener.in/company/${cleanSymbol}/`;
            const standaloneHtml = await fetchHTML(standaloneUrl);
            return extractMetricsFromHTML(standaloneHtml, cleanSymbol);
        }

        return extractMetricsFromHTML(html, cleanSymbol);
    } catch (error) {
        console.error(`Error fetching fundamentals for ${symbol}:`, error.message);
        return {
            symbol,
            error: error.message,
            source: 'screener.in',
            fetchedAt: new Date().toISOString()
        };
    }
}

// Generate valuation analysis
function generateValuation(metrics) {
    const ratios = metrics?.ratios || {};
    const required = ['peRatio', 'roe', 'debtToEquity'];
    const present = required.filter(key =>
        ratios[key] !== null && ratios[key] !== undefined && ratios[key] !== '' && Number.isFinite(Number(ratios[key]))
    );
    const growth = Number(ratios.profitCAGR10Y ?? ratios.profitCAGR5Y);
    const hasGrowth = Number.isFinite(growth) && (
        (ratios.profitCAGR10Y !== null && ratios.profitCAGR10Y !== undefined && ratios.profitCAGR10Y !== '') ||
        (ratios.profitCAGR5Y !== null && ratios.profitCAGR5Y !== undefined && ratios.profitCAGR5Y !== '')
    );

    const analysis = {
        overallRating: 'INSUFFICIENT DATA',
        modelScore: null,
        modelType: 'RULE_BASED_HEURISTIC',
        dataStatus: 'INSUFFICIENT_VERIFIED_FUNDAMENTALS',
        availableMetrics: present.length + (hasGrowth ? 1 : 0),
        factors: [],
        riskReward: null,
        forwardTarget: null,
        warning: 'This is a screening heuristic, not a target-price model or probability of profit.'
    };

    // Require actual P/E, ROE, debt/equity and profit growth. Missing data is
    // not assigned a neutral value, and no arbitrary target P/E is invented.
    if (present.length < 3 || !hasGrowth || Number(ratios.peRatio) <= 0) {
        return analysis;
    }

    let score = 50;
    const pe = Number(ratios.peRatio);
    const roe = Number(ratios.roe);
    const debtToEquity = Number(ratios.debtToEquity);

    if (pe < 15) {
        score += 15;
        analysis.factors.push({ factor: 'P/E Ratio', value: pe, signal: 'POSITIVE', reason: 'Below the heuristic screening threshold; compare with sector and history.' });
    } else if (pe > 50) {
        score -= 15;
        analysis.factors.push({ factor: 'P/E Ratio', value: pe, signal: 'NEGATIVE', reason: 'High valuation multiple; assess growth and sector context.' });
    } else {
        analysis.factors.push({ factor: 'P/E Ratio', value: pe, signal: 'NEUTRAL', reason: 'P/E is within the broad screening range.' });
    }

    if (roe > 20) {
        score += 10;
        analysis.factors.push({ factor: 'ROE', value: roe, signal: 'POSITIVE', reason: 'High return on equity.' });
    } else if (roe < 10) {
        score -= 10;
        analysis.factors.push({ factor: 'ROE', value: roe, signal: 'NEGATIVE', reason: 'Low return on equity.' });
    }

    if (growth > 20) {
        score += 15;
        analysis.factors.push({ factor: 'Profit Growth', value: growth, signal: 'POSITIVE', reason: 'Strong reported historical profit growth.' });
    } else if (growth > 12) {
        score += 5;
        analysis.factors.push({ factor: 'Profit Growth', value: growth, signal: 'POSITIVE', reason: 'Positive reported historical profit growth.' });
    } else if (growth < 5) {
        score -= 10;
        analysis.factors.push({ factor: 'Profit Growth', value: growth, signal: 'NEGATIVE', reason: 'Weak reported historical profit growth.' });
    }

    const peg = growth > 0 ? pe / growth : null;
    if (peg !== null && peg < 1) {
        score += 10;
        analysis.factors.push({ factor: 'PEG Ratio', value: Number(peg.toFixed(2)), signal: 'POSITIVE', reason: 'Low P/E relative to reported historical growth; not a forecast.' });
    } else if (peg !== null && peg > 3) {
        score -= 5;
        analysis.factors.push({ factor: 'PEG Ratio', value: Number(peg.toFixed(2)), signal: 'NEGATIVE', reason: 'High P/E relative to reported historical growth.' });
    }

    if (debtToEquity < 0.5) {
        score += 5;
        analysis.factors.push({ factor: 'Debt/Equity', value: debtToEquity, signal: 'POSITIVE', reason: 'Low leverage under this screening threshold.' });
    } else if (debtToEquity > 1.5) {
        score -= 10;
        analysis.factors.push({ factor: 'Debt/Equity', value: debtToEquity, signal: 'NEGATIVE', reason: 'High leverage under this screening threshold.' });
    }

    analysis.modelScore = Math.max(0, Math.min(100, score));
    analysis.dataStatus = 'SCREENING_INPUTS_AVAILABLE';
    if (analysis.modelScore >= 75) analysis.overallRating = 'STRONG BUY';
    else if (analysis.modelScore >= 60) analysis.overallRating = 'BUY';
    else if (analysis.modelScore <= 30) analysis.overallRating = 'STRONG SELL';
    else if (analysis.modelScore <= 45) analysis.overallRating = 'SELL';
    else analysis.overallRating = 'HOLD';

    return analysis;
}

// Generate 5-year quarterly financial analysis
function generate5YearAnalysis(metrics) {
    const quarters = Array.isArray(metrics?.quarters) ? metrics.quarters
        .filter(q => q &&
            q.revenue !== null && q.revenue !== undefined &&
            q.netProfit !== null && q.netProfit !== undefined &&
            Number.isFinite(Number(q.revenue)) && Number.isFinite(Number(q.netProfit)))
        : [];
    const analysis = {
        quarters,
        annual: [],
        verdict: 'INSUFFICIENT DATA',
        modelScore: null,
        dataStatus: 'INSUFFICIENT_VERIFIED_QUARTERS',
        growth: { revenue: null, profit: null, eps: null },
        consistency: { revenue: null, profit: null }
    };

    // Require at least 8 valid quarters before comparing year-over-year.
    if (quarters.length < 8) return analysis;

    const startRev = Number(quarters[0].revenue);
    const endRev = Number(quarters[quarters.length - 1].revenue);
    const startProfit = Number(quarters[0].netProfit);
    const endProfit = Number(quarters[quarters.length - 1].netProfit);
    const years = (quarters.length - 1) / 4;

    if (startRev > 0 && endRev > 0 && years > 0) {
        analysis.growth.revenue = Number(((Math.pow(endRev / startRev, 1 / years) - 1) * 100).toFixed(2));
    }
    if (startProfit > 0 && endProfit > 0 && years > 0) {
        analysis.growth.profit = Number(((Math.pow(endProfit / startProfit, 1 / years) - 1) * 100).toFixed(2));
    }

    let score = 50;
    const lastQ = quarters[quarters.length - 1];
    const priorYearQ = quarters[quarters.length - 5];
    if (Number(lastQ.netProfit) > Number(priorYearQ.netProfit) * 1.15) score += 15;
    else if (Number(lastQ.netProfit) > Number(priorYearQ.netProfit)) score += 5;
    else score -= 10;

    if (Number(lastQ.revenue) > Number(priorYearQ.revenue) * 1.10) score += 10;
    else if (Number(lastQ.revenue) < Number(priorYearQ.revenue)) score -= 5;

    if (Number.isFinite(Number(metrics?.ratios?.roe)) && Number(metrics.ratios.roe) > 15) score += 10;
    if (Number.isFinite(Number(metrics?.ratios?.debtToEquity)) && Number(metrics.ratios.debtToEquity) < 0.5) score += 5;

    analysis.modelScore = Math.max(0, Math.min(100, score));
    analysis.dataStatus = 'VERIFIED_QUARTERS_AVAILABLE';
    if (analysis.modelScore >= 80) analysis.verdict = 'STRONG BUY';
    else if (analysis.modelScore >= 65) analysis.verdict = 'BUY';
    else if (analysis.modelScore <= 35) analysis.verdict = 'SELL';
    else if (analysis.modelScore <= 50) analysis.verdict = 'AVOID';
    else analysis.verdict = 'HOLD';

    return analysis;
}

module.exports = {
    fetchFundamentals,
    generateValuation,
    calculateCAGR,
    generate5YearAnalysis
};
