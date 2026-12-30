// Legendary Trading Strategies Service
// Investment philosophies from Warren Buffett, Rakesh Jhunjhunwala, and quantitative approaches

const { TOP_STOCKS, initializeUniverse } = require('./stockUniverseService');
const { RSI, EMA } = require('technicalindicators');

// =============================================================================
// CACHING SYSTEM (In-Memory)
// =============================================================================

const strategyCache = {
    buffett: { data: null, timestamp: 0 },
    jhunjhunwala: { data: null, timestamp: 0 },
    quant: { data: null, timestamp: 0 },
    blackrock: { data: null, timestamp: 0 },
    innovation: { data: null, timestamp: 0 }
};

const CACHE_TTL = 60 * 60 * 1000; // 1 Hour

// =============================================================================
// WARREN BUFFETT STRATEGY - Value Investing with Economic Moat
// =============================================================================

function buffettAnalysis(stock, fundamentals) {
    const analysis = {
        strategy: 'WARREN BUFFETT',
        icon: '👴',
        philosophy: 'Value Investing with Economic Moat',
        score: 50,
        factors: [],
        recommendation: 'HOLD',
        reasons: [],
        symbol: stock.symbol,
        name: stock.name,
        price: stock.price,
        sector: stock.sector
    };

    const ratios = fundamentals?.ratios || {};

    // 1. Return on Equity (Buffett loves > 15%)
    if (ratios.roe) {
        if (ratios.roe > 20) {
            analysis.score += 15;
            analysis.factors.push({ name: 'ROE Excellence', value: `${ratios.roe}%`, signal: 'VERY BULLISH' });
            analysis.reasons.push(`Exceptional capital efficiency (ROE: ${ratios.roe}%) indicates strong competitive advantage`);
        } else if (ratios.roe > 15) {
            analysis.score += 10;
            analysis.factors.push({ name: 'ROE', value: `${ratios.roe}%`, signal: 'BULLISH' });
        } else if (ratios.roe < 10) {
            analysis.score -= 10;
        }
    }

    // 2. ROCE (Buffett also looks at ROCE for capital intensive businesses)
    if (ratios.roce > 20) {
        analysis.score += 10;
        analysis.reasons.push(`High ROCE of ${ratios.roce}% confirms efficient capital allocation`);
    }

    // 3. Debt Analysis
    if (ratios.debtToEquity !== undefined) {
        if (ratios.debtToEquity < 0.5) {
            analysis.score += 15;
            analysis.reasons.push('Conservative leverage (D/E < 0.5) - Buffett safety hallmark');
        } else if (ratios.debtToEquity > 1.5) {
            analysis.score -= 20;
            analysis.reasons.push('Excessive debt adds significant financial risk');
        }
    }

    // 4. P/E Ratio (Margin of Safety)
    if (ratios.peRatio) {
        if (ratios.peRatio < 20) {
            analysis.score += 15;
            analysis.reasons.push(`Reasonable P/E (${ratios.peRatio.toFixed(1)}) provides margin of safety`);
        } else if (ratios.peRatio > 50) {
            analysis.score -= 15;
        }
    }

    // 5. Interest Coverage
    if (ratios.interestCoverage > 5) {
        analysis.score += 10;
        analysis.reasons.push('Strong interest coverage indicates high debt servicing capacity');
    }

    // Generate recommendation
    analysis.score = Math.max(0, Math.min(100, analysis.score));
    if (analysis.score >= 80) analysis.recommendation = 'STRONG BUY';
    else if (analysis.score >= 60) analysis.recommendation = 'BUY';
    else if (analysis.score <= 35) analysis.recommendation = 'SELL';

    return analysis;
}

function jhunjhunwalaAnalysis(stock, fundamentals) {
    const analysis = {
        strategy: 'RAKESH JHUNJHUNWALA',
        icon: '🐂',
        philosophy: 'Growth at Reasonable Price (GARP)',
        score: 50,
        factors: [],
        recommendation: 'HOLD',
        reasons: [],
        symbol: stock.symbol,
        name: stock.name,
        price: stock.price,
        sector: stock.sector
    };

    const ratios = fundamentals?.ratios || {};

    // 1. Growth Focus (Profit Growth)
    const growth = Number(ratios.profitCAGR10Y ?? ratios.profitCAGR5Y);
    if (growth > 20) {
        analysis.score += 20;
        analysis.reasons.push(`Aggressive profit growth (${growth}%) - The Big Bull's preference`);
    } else if (growth > 12) {
        analysis.score += 10;
    }

    // 2. PEG Ratio (Growth at Reasonable Price)
    if (ratios.peRatio && growth > 0) {
        const peg = ratios.peRatio / growth;
        if (peg < 1.2) {
            analysis.score += 20;
            analysis.reasons.push(`GARP Alert: PEG ratio is attractive at ${peg.toFixed(2)}`);
        } else if (peg > 3) {
            analysis.score -= 15;
        }
    }

    // 3. Operating Profit Margin (OPM)
    if (ratios.opm > 20) {
        analysis.score += 10;
        analysis.reasons.push('High operating margins indicate strong pricing power');
    }

    // 4. Promoter Holding
    if (ratios.promoterHolding > 50) {
        analysis.score += 10;
        analysis.reasons.push('High promoter skin in the game (Skin in the game)');
    }

    analysis.score = Math.max(0, Math.min(100, analysis.score));
    if (analysis.score >= 75) analysis.recommendation = 'STRONG BUY';
    else if (analysis.score >= 60) analysis.recommendation = 'BUY';
    else if (analysis.score <= 35) analysis.recommendation = 'AVOID';

    return analysis;
}

// =============================================================================
// QUANTITATIVE STRATEGY
// =============================================================================

function quantAnalysis(stock, technicals, quote) {
    const analysis = {
        strategy: 'QUANTITATIVE',
        icon: '📊',
        philosophy: 'Multi-Factor Algorithmic Strategy',
        score: 50,
        factors: [],
        recommendation: 'HOLD',
        reasons: [],
        signals: [],
        symbol: stock.symbol,
        name: stock.name,
        price: stock.price,
        sector: stock.sector
    };

    // A valid 200-day trend requires actual historical indicator values.
    // Never substitute a percentage of today's price for an EMA.
    const rsi = Number.isFinite(technicals?.rsi) ? technicals.rsi : null;
    const ema200 = Number.isFinite(technicals?.ema200) ? technicals.ema200 : null;
    const price = Number.isFinite(quote?.regularMarketPrice) ? quote.regularMarketPrice : stock.price;

    if (rsi === null || ema200 === null || !Number.isFinite(price) || price <= 0) {
        analysis.reasons.push('Insufficient verified technical history: RSI and a calculated 200-day EMA are required.');
        analysis.signals.push('No trade signal: missing technical inputs');
        return analysis;
    }

    if (rsi < 30) {
        analysis.score += 15;
        analysis.signals.push('RSI Oversold (potential bounce; confirm trend)');
    } else if (rsi > 70) {
        analysis.score -= 10;
        analysis.signals.push('RSI Overbought (pullback risk)');
    }

    if (price > ema200) {
        analysis.score += 10;
        analysis.signals.push('Trading above calculated 200-day EMA');
    } else {
        analysis.score -= 10;
        analysis.signals.push('Trading below calculated 200-day EMA');
    }

    if (quote?.regularMarketVolume && quote?.averageVolume &&
        quote.regularMarketVolume > quote.averageVolume * 1.5 &&
        quote.regularMarketChangePercent > 0) {
        analysis.score += 10;
        analysis.signals.push('High-volume positive session');
    }

    analysis.score = Math.max(0, Math.min(100, analysis.score));
    if (analysis.score >= 70) analysis.recommendation = 'STRONG BUY';
    else if (analysis.score >= 60) analysis.recommendation = 'BUY';
    else if (analysis.score <= 40) analysis.recommendation = 'SELL';

    if (analysis.signals.length > 0) analysis.reasons.push(analysis.signals[0]);
    return analysis;
}

// =============================================================================
// BLACKROCK INSTITUTIONAL STRATEGY - Momentum + Market Cap + Liquidity
// =============================================================================

function blackrockAnalysis(stock, fundamentals, quote) {
    const analysis = {
        strategy: 'BLACKROCK',
        icon: '🏛️',
        philosophy: 'Institutional Momentum & Risk-Adjusted Returns',
        score: 50,
        factors: [],
        recommendation: 'HOLD',
        reasons: [],
        symbol: stock.symbol,
        name: stock.name,
        price: stock.price,
        sector: stock.sector
    };

    const ratios = fundamentals?.ratios || {};

    // 1. Market Cap Filter (Institutions prefer large-cap for liquidity)
    const marketCap = Number(quote?.marketCap) || 0;
    if (marketCap > 100000) { // > ₹1 Lakh Crore
        analysis.score += 15;
        analysis.reasons.push('Large-cap with high institutional liquidity');
        analysis.factors.push({ name: 'Market Cap', value: 'Large Cap', signal: 'BULLISH' });
    } else if (marketCap > 50000) {
        analysis.score += 8;
        analysis.factors.push({ name: 'Market Cap', value: 'Mid Cap', signal: 'NEUTRAL' });
    } else if (marketCap < 10000) {
        analysis.score -= 10;
        analysis.reasons.push('Small-cap liquidity constraints');
    }

    // 2. Momentum (Price Performance)
    const fiftyTwoWeekHigh = Number(quote?.fiftyTwoWeekHigh);
    const priceToHighRatio = Number.isFinite(fiftyTwoWeekHigh) && fiftyTwoWeekHigh > 0
        ? Number(quote?.regularMarketPrice) / fiftyTwoWeekHigh
        : null;

    if (priceToHighRatio !== null && priceToHighRatio > 0.9) {
        analysis.score += 15;
        analysis.reasons.push('Trading near 52-week high - strong momentum');
        analysis.factors.push({ name: 'Momentum', value: '52W High', signal: 'VERY BULLISH' });
    } else if (priceToHighRatio !== null && priceToHighRatio < 0.7) {
        analysis.score -= 10;
        analysis.factors.push({ name: 'Momentum', value: 'Weak', signal: 'BEARISH' });
    }

    // 3. Institutional Ownership Proxy (FII + DII holding)
    const institutionalHolding = ratios.fiiHolding || ratios.diiHolding || 0;
    if (institutionalHolding > 40) {
        analysis.score += 12;
        analysis.reasons.push(`High institutional ownership (${institutionalHolding}%) - smart money confidence`);
    } else if (institutionalHolding > 25) {
        analysis.score += 6;
    }

    // 4. Beta & Risk-Adjusted Returns
    const beta = Number(quote?.beta);
    if (Number.isFinite(beta) && beta >= 0.8 && beta <= 1.3) {
        analysis.score += 8;
        analysis.reasons.push('Moderate beta indicates controlled volatility');
    } else if (Number.isFinite(beta) && beta > 1.5) {
        analysis.score -= 5;
    }

    // 5. Dividend Yield (Institutions love dividends)
    const divYield = Number(ratios.dividendYield ?? ratios.divYield);
    if (divYield > 2) {
        analysis.score += 10;
        analysis.reasons.push(`Dividend yield of ${divYield}% provides income stability`);
    }

    // 6. Volume Analysis
    if (quote?.regularMarketVolume && quote?.averageVolume) {
        if (quote.regularMarketVolume > quote.averageVolume * 1.2) {
            analysis.score += 5;
            analysis.factors.push({ name: 'Volume', value: 'Above Avg', signal: 'BULLISH' });
        }
    }

    analysis.score = Math.max(0, Math.min(100, analysis.score));
    if (analysis.score >= 75) analysis.recommendation = 'STRONG BUY';
    else if (analysis.score >= 60) analysis.recommendation = 'BUY';
    else if (analysis.score <= 35) analysis.recommendation = 'UNDERWEIGHT';

    return analysis;
}

// =============================================================================
// PETER LYNCH STRATEGY - Growth at Reasonable Price (GARP) + "Buy What You Know"
// =============================================================================

function peterLynchAnalysis(stock, fundamentals) {
    const analysis = {
        strategy: 'PETER LYNCH',
        icon: '📈',
        philosophy: 'GARP - Growth at Reasonable Price',
        score: 50,
        factors: [],
        recommendation: 'HOLD',
        reasons: [],
        category: 'Unknown', // Lynch categorizes stocks
        symbol: stock.symbol,
        name: stock.name,
        price: stock.price,
        sector: stock.sector
    };

    const ratios = fundamentals?.ratios || {};

    // 1. PEG Ratio (Peter Lynch's favorite metric)
    const growth = Number(ratios.profitCAGR5Y ?? ratios.profitCAGR10Y);
    const peRatio = Number(ratios.peRatio);

    if (growth > 0 && peRatio > 0) {
        const peg = peRatio / growth;
        if (peg < 1) {
            analysis.score += 25;
            analysis.reasons.push(`PEG ratio ${peg.toFixed(2)} < 1 - Peter Lynch's ideal buy zone`);
            analysis.factors.push({ name: 'PEG Ratio', value: peg.toFixed(2), signal: 'VERY BULLISH' });
        } else if (peg < 1.5) {
            analysis.score += 15;
            analysis.reasons.push(`Attractive PEG of ${peg.toFixed(2)} indicates fair value`);
            analysis.factors.push({ name: 'PEG Ratio', value: peg.toFixed(2), signal: 'BULLISH' });
        } else if (peg > 2.5) {
            analysis.score -= 15;
            analysis.factors.push({ name: 'PEG Ratio', value: peg.toFixed(2), signal: 'BEARISH' });
        }
    }

    // 2. Earnings Growth (Lynch loved 20-25% growers)
    if (growth >= 20 && growth <= 30) {
        analysis.score += 20;
        analysis.category = 'Fast Grower';
        analysis.reasons.push(`${growth}% earnings growth - Lynch's "fast grower" sweet spot`);
    } else if (growth >= 10 && growth < 20) {
        analysis.score += 10;
        analysis.category = 'Stalwart';
    } else if (growth < 5) {
        analysis.category = 'Slow Grower';
        analysis.score -= 5;
    } else if (growth > 30) {
        analysis.category = 'Fast Grower';
        analysis.score += 12; // Slightly lower - too fast can be risky
    }

    // 3. Debt/Equity (Lynch avoided high debt companies)
    if (ratios.debtToEquity !== undefined) {
        if (ratios.debtToEquity < 0.3) {
            analysis.score += 12;
            analysis.reasons.push('Conservative leverage - reduced bankruptcy risk');
        } else if (ratios.debtToEquity > 1) {
            analysis.score -= 10;
            analysis.reasons.push('High debt reduces margin of safety');
        }
    }

    // 4. P/E vs Industry / Historical
    if (peRatio) {
        if (peRatio < 15) {
            analysis.score += 10;
            analysis.reasons.push('Low P/E suggests undervaluation');
        } else if (peRatio > 40) {
            analysis.score -= 10;
        }
    }

    // 5. Net Profit Margin (Lynch liked profitable companies)
    if (ratios.netProfitMargin > 15) {
        analysis.score += 8;
        analysis.reasons.push('Strong profit margins indicate pricing power');
    }

    // 6. Inventory Turnover (for retail/manufacturing - Lynch's specialty)
    // (Not always available, so optional bonus)
    if (ratios.inventoryTurnover && ratios.inventoryTurnover > 5) {
        analysis.score += 5;
    }

    analysis.score = Math.max(0, Math.min(100, analysis.score));
    if (analysis.score >= 75) analysis.recommendation = 'STRONG BUY';
    else if (analysis.score >= 60) analysis.recommendation = 'BUY';
    else if (analysis.score <= 35) analysis.recommendation = 'AVOID';

    return analysis;
}

// =============================================================================
// SCANNING ENGINE
// =============================================================================

// Scan Engine Optimization
async function scanUniverse(strategyType, { yahooFinance, screenerService }) {
    console.log(`[StrategyEngine] Starting scan for ${strategyType}...`);
    const startTime = Date.now();
    const TIMEOUT_LIMIT = 25000; // 25s hard limit to avoid 30s Gateway Timeout

    const results = [];
    const fullUniverse = await initializeUniverse();

    // Prioritize TOP_STOCKS (Blue chips) for immediate quality results
    // Deduplicate: Map to symbol set
    const topSymbols = new Set(TOP_STOCKS.map(s => s.symbol));

    // Create optimized scan list: Balanced mix of Top Stocks and others
    const highPriority = fullUniverse.filter(s => topSymbols.has(s.symbol));
    const otherStocks = fullUniverse.filter(s => !topSymbols.has(s.symbol));

    // Shuffle both lists independently first
    for (let i = highPriority.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [highPriority[i], highPriority[j]] = [highPriority[j], highPriority[i]];
    }

    for (let i = otherStocks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [otherStocks[i], otherStocks[j]] = [otherStocks[j], otherStocks[i]];
    }

    // Combine: Take 15 random Top Stocks + 35 random Other stocks = 50 total candidates
    // This ensures we always look at some big names AND some unknowns, but never the SAME big names
    const scanList = [...highPriority.slice(0, 15), ...otherStocks.slice(0, 35)];

    // Final shuffle of the combined list so we don't process all blue chips first
    for (let i = scanList.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [scanList[i], scanList[j]] = [scanList[j], scanList[i]];
    }

    console.log(`[StrategyEngine] Scanning ${scanList.length} stocks (Priority: ${highPriority.length}, Random: 20)`);

    // Process in larger batches for speed
    const BATCH_SIZE = 10; // Increased from 5

    for (let i = 0; i < scanList.length; i += BATCH_SIZE) {
        // Fail-fast check
        if (Date.now() - startTime > TIMEOUT_LIMIT) {
            console.warn(`[StrategyEngine] Time limit reached (${TIMEOUT_LIMIT}ms). Returning ${results.length} results found so far.`);
            break;
        }

        const batch = scanList.slice(i, i + BATCH_SIZE);

        const batchResults = await Promise.all(batch.map(async (stock) => {
            try {
                // Fetch Data with stricter timeout (2s) and robust fallback
                let quote = null;
                try {
                    quote = await Promise.race([
                        yahooFinance.quote(`${stock.symbol}.NS`).catch(() => null),
                        new Promise(resolve => setTimeout(() => resolve(null), 2500))
                    ]);
                } catch (e) {
                    console.warn(`[StrategyEngine] Yahoo failed for ${stock.symbol}, trying Google Scraper...`);
                }

                // Fallback to Google Scraper if Yahoo fails
                if (!quote) {
                    try {
                        const { getLivePrice } = require('./livePriceScraper');
                        const liveData = await getLivePrice(`${stock.symbol}.NS`);
                        if (liveData) {
                            quote = {
                                symbol: liveData.symbol,
                                regularMarketPrice: liveData.regularMarketPrice,
                                regularMarketChangePercent: liveData.regularMarketChangePercent,
                                regularMarketChange: liveData.regularMarketChange,
                                shortName: liveData.shortName
                            };
                        }
                    } catch (scraperError) {
                        console.error(`[StrategyEngine] All price sources failed for ${stock.symbol}`);
                    }
                }

                if (!quote) return null;

                // Fundementals Fetch with Fallback
                let fundamentals = null;
                if (!['quant'].includes(strategyType)) {
                    try {
                        fundamentals = await Promise.race([
                            screenerService.fetchFundamentals(stock.symbol).catch(() => null),
                            new Promise(resolve => setTimeout(() => resolve(null), 3000))
                        ]);
                    } catch (e) {
                        console.warn(`[StrategyEngine] Screener failed for ${stock.symbol}`);
                    }

                    const ratios = fundamentals?.ratios || {};
                    const metric = key => ratios[key] !== null && ratios[key] !== undefined && Number.isFinite(Number(ratios[key]));
                    const hasBuffettInputs = metric('roe') && metric('debtToEquity') && metric('peRatio');
                    const hasGrowthInputs =
                        (metric('profitCAGR5Y') || metric('profitCAGR10Y')) &&
                        metric('peRatio') && metric('opm');
                    if (strategyType === 'buffett' && !hasBuffettInputs) return null;
                    if (['jhunjhunwala', 'peterlynch'].includes(strategyType) && !hasGrowthInputs) return null;
                    if (strategyType === 'blackrock' &&
                        !(Number.isFinite(quote.marketCap) && Number.isFinite(quote.fiftyTwoWeekHigh) && Number.isFinite(quote.beta))) return null;
                }

                if (!quote) return null;

                const liveStock = { ...stock, price: quote.regularMarketPrice };
                let analysis;

                switch (strategyType.toLowerCase()) {
                    case 'buffett': analysis = buffettAnalysis(liveStock, fundamentals); break;
                    case 'jhunjhunwala': analysis = jhunjhunwalaAnalysis(liveStock, fundamentals); break;
                    case 'quant': {
                        const mappedSymbol = stock.symbol.endsWith('.NS') || stock.symbol.endsWith('.BO')
                            ? stock.symbol
                            : `${stock.symbol}.NS`;
                        const historical = await yahooFinance.chart(mappedSymbol, {
                            period1: new Date(Date.now() - 500 * 24 * 60 * 60 * 1000),
                            interval: '1d'
                        });
                        const bars = (historical?.quotes || [])
                            .filter(q => q && Number.isFinite(q.close) && q.close > 0)
                            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                        if (bars.length < 210) return null;
                        const closes = bars.map(q => q.close);
                        const rsiSeries = RSI.calculate({ values: closes, period: 14 });
                        const ema200Series = EMA.calculate({ values: closes, period: 200 });
                        const rsi = rsiSeries[rsiSeries.length - 1];
                        const ema200 = ema200Series[ema200Series.length - 1];
                        if (!Number.isFinite(rsi) || !Number.isFinite(ema200)) return null;
                        analysis = quantAnalysis(liveStock, { rsi, ema200 }, quote);
                        break;
                    }
                    case 'blackrock': analysis = blackrockAnalysis(liveStock, fundamentals, quote); break;
                    case 'peterlynch': analysis = peterLynchAnalysis(liveStock, fundamentals); break;
                    default: return null;
                }

                if (['BUY', 'STRONG BUY'].includes(analysis.recommendation)) {
                    return {
                        symbol: stock.symbol,
                        name: stock.name,
                        score: analysis.score,
                        recommendation: analysis.recommendation,
                        reason: analysis.reasons?.[0] || analysis.signals?.[0] || 'Strong technicals',
                        price: liveStock.price,
                        change: quote.regularMarketChangePercent
                    };
                }
            } catch (e) {
                // Silent catch to keep batch moving
            }
            return null;
        }));

        results.push(...batchResults.filter(r => r !== null));
    }

    return results.sort((a, b) => b.score - a.score);
}

// =============================================================================
// PUBLIC API
// =============================================================================

async function getTopPicks(strategy, limit = 10, dependencies) {
    const key = strategy?.toLowerCase() || 'quant';

    // Check Cache
    const entry = strategyCache[key];
    if (entry?.data && entry.data.length >= 5 && (Date.now() - entry.timestamp < CACHE_TTL)) {
        return entry.data.slice(0, limit);
    }

    // Run Scan
    try {
        if (!dependencies) {
            // Try to use global if available (hack for easier calling)
            const YahooFinance = require('yahoo-finance2').default;
            const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });
            const screenerService = require('./screenerService');
            dependencies = { yahooFinance, screenerService };
        }

        let data = await scanUniverse(key, dependencies);

        // Return only stocks supported by the current data scan.
        // A short list is preferable to fabricated or stale BUY recommendations.
        if (data.length < 5) {
            console.warn(`[StrategyEngine] Only ${data.length} stocks passed the verified-data checks.`);
        }

        // Update Cache if valid key
        if (strategyCache[key]) {
            strategyCache[key] = {
                data: data,
                timestamp: Date.now()
            };
        }
        return data.slice(0, limit);
    } catch (e) {
        console.error(`GetTopPicks failed for ${key}:`, e.message);
        // Fail closed instead of returning hard-coded BUY picks.
        return [];
    }
}

/**
 * Returns a broad list of "good" stocks for the Investment Advisor
 * Unions the top picks from all strategies
 * Now includes 2-month forward projections
 */
async function getInvestmentUniverse(dependencies) {
    // Ensure caches are populated for all 5 strategies
    const strategies = ['buffett', 'jhunjhunwala', 'quant', 'blackrock', 'peterlynch'];

    await Promise.all(strategies.map(async (s) => {
        if (!strategyCache[s]?.data) {
            await getTopPicks(s, 30, dependencies);
        }
    }));

    const universe = [];
    const seen = new Set();

    const allPicks = strategies.flatMap(s => strategyCache[s]?.data || []);

    allPicks.forEach(pick => {
        if (!seen.has(pick.symbol)) {
            seen.add(pick.symbol);
            universe.push({
                symbol: pick.symbol,
                name: pick.name,
                price: pick.price,
                sector: pick.sector || 'Market Equity',
                signal: pick.recommendation,
                score: pick.score,
                expectedReturn: null,
                twoMonthCAGR: null,
                predictedPrice2M: null,
                cagrChangeReason: 'No validated forward-return model is available.',
                risk: pick.score > 80 ? 1 : 2
            });
        }
    });

    return universe;
}

/**
 * Master Analysis - Combines all 5 strategies for a single stock
 */
function masterAnalysis(stock, fundamentals, technicals, quote) {
    const ratios = fundamentals?.ratios || {};
    const metric = key => Number.isFinite(Number(ratios[key])) && ratios[key] !== null && ratios[key] !== undefined;
    const hasFundamentals = Object.values(ratios).some(value =>
        value !== null && value !== undefined && Number.isFinite(Number(value))
    );
    const hasBuffettInputs = metric('roe') && metric('debtToEquity') && metric('peRatio');
    const hasGrowthInputs =
        (metric('profitCAGR5Y') || metric('profitCAGR10Y')) &&
        metric('peRatio') && metric('opm');
    const hasFactorInputs =
        Number.isFinite(quote?.marketCap) && quote.marketCap > 0 &&
        Number.isFinite(quote?.fiftyTwoWeekHigh) && quote.fiftyTwoWeekHigh > 0 &&
        Number.isFinite(quote?.beta);
    const hasTechnicals = Number.isFinite(technicals?.rsi) && Number.isFinite(technicals?.ema200);
    const hasPrice = Number.isFinite(quote?.regularMarketPrice) && quote.regularMarketPrice > 0;

    const raw = {
        buffett: hasBuffettInputs ? buffettAnalysis(stock, fundamentals) : null,
        jhunjhunwala: hasGrowthInputs ? jhunjhunwalaAnalysis(stock, fundamentals) : null,
        quant: hasTechnicals && hasPrice ? quantAnalysis(stock, technicals, quote) : null,
        blackrock: hasFactorInputs ? blackrockAnalysis(stock, fundamentals, quote) : null,
        peterLynch: hasGrowthInputs ? peterLynchAnalysis(stock, fundamentals) : null
    };

    const toView = (result, philosophy) => result ? ({
        score: result.score,
        signal: result.recommendation,
        recommendation: result.recommendation,
        topReason: result.reasons?.[0] || result.signals?.[0] || 'No positive factor was identified.',
        icon: result.icon,
        philosophy: result.philosophy || philosophy,
        available: true
    }) : ({
        score: null,
        signal: 'UNAVAILABLE',
        recommendation: 'UNAVAILABLE',
        topReason: 'Required verified inputs are unavailable. This model was excluded from consensus.',
        philosophy,
        available: false
    });

    const strategies = {
        buffett: toView(raw.buffett, 'Value and quality heuristics'),
        jhunjhunwala: toView(raw.jhunjhunwala, 'Growth at a reasonable price'),
        quant: toView(raw.quant, 'Technical and momentum indicators'),
        blackrock: toView(raw.blackrock, 'Institutional factor proxy; not a BlackRock product'),
        peterLynch: {
            ...toView(raw.peterLynch, 'Growth at a reasonable price'),
            category: raw.peterLynch?.category || 'Unavailable'
        }
    };

    const available = Object.values(raw).filter(Boolean);
    const availableCount = available.length;
    const avgScore = availableCount
        ? Math.round(available.reduce((sum, model) => sum + model.score, 0) / availableCount)
        : null;
    const buyCount = available.filter(model =>
        model.recommendation === 'BUY' || model.recommendation === 'STRONG BUY'
    ).length;

    // A single surviving model cannot produce a buy/sell consensus.
    let consensusSignal = 'INSUFFICIENT DATA';
    if (availableCount >= 3) {
        consensusSignal = 'HOLD';
        if (buyCount >= 4 || (buyCount >= 3 && avgScore >= 65)) consensusSignal = 'STRONG BUY';
        else if (buyCount >= 3 || avgScore >= 65) consensusSignal = 'BUY';
        else if (avgScore !== null && avgScore <= 35) consensusSignal = 'SELL';
        else if (buyCount === 0 && avgScore !== null && avgScore <= 45) consensusSignal = 'AVOID';
    }

    const keyInsights = [];
    if (availableCount < 3) {
        keyInsights.push(`Only ${availableCount}/5 models have verified inputs. No buy/sell consensus is issued.`);
    } else {
        keyInsights.push(`${buyCount}/${availableCount} available models currently signal BUY. Scores are heuristic ranks, not win probabilities.`);
        if (raw.buffett?.score > 80) keyInsights.push('Value and quality factors are comparatively strong.');
        if (raw.quant?.score > 70) keyInsights.push('Technical momentum factors are comparatively strong.');
        if (raw.peterLynch?.category === 'Fast Grower') keyInsights.push(`Profit growth places this company in the model’s Fast Grower category.`);
    }

    const sorted = available.slice().sort((a, b) => b.score - a.score);
    const bestStrategy = sorted[0]?.strategy?.toLowerCase().replace(/[^a-z]/g, '') || 'unavailable';

    return {
        consensus: {
            masterScore: avgScore,
            recommendation: consensusSignal,
            buyCount,
            totalStrategies: 5,
            availableStrategies: availableCount,
            bestStrategy,
            confidence: availableCount >= 4 ? 'MODEL COVERAGE: HIGH' : availableCount >= 3 ? 'MODEL COVERAGE: PARTIAL' : 'MODEL COVERAGE: INSUFFICIENT',
            keyInsights
        },
        dataQuality: {
            fundamentalsAvailable: hasFundamentals,
            technicalsAvailable: hasTechnicals,
            priceAvailable: hasPrice,
            availableModels: availableCount,
            totalModels: 5
        },
        strategies,
        detailed: strategies
    };
}

module.exports = {
    buffettAnalysis,
    jhunjhunwalaAnalysis,
    quantAnalysis,
    blackrockAnalysis,
    peterLynchAnalysis,
    getTopPicks,
    getInvestmentUniverse,
    masterAnalysis
};

