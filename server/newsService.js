// News Aggregation and Sentiment Service
// Fetches financial news and performs basic sentiment analysis

const https = require('https');

// Simple sentiment keywords
const POSITIVE_WORDS = [
    'surge', 'jump', 'rally', 'gain', 'profit', 'growth', 'bullish', 'outperform',
    'upgrade', 'beat', 'exceed', 'strong', 'positive', 'record', 'high', 'up',
    'expansion', 'acquisition', 'partnership', 'dividend', 'buyback'
];

const NEGATIVE_WORDS = [
    'fall', 'drop', 'crash', 'loss', 'decline', 'bearish', 'underperform',
    'downgrade', 'miss', 'weak', 'negative', 'low', 'down', 'sell-off',
    'layoff', 'debt', 'investigation', 'fraud', 'lawsuit', 'warning'
];

// Calculate sentiment score (-1 to 1)
function calculateSentiment(text) {
    const words = text.toLowerCase().split(/\s+/);
    let score = 0;

    words.forEach(word => {
        if (POSITIVE_WORDS.some(p => word.includes(p))) score += 1;
        if (NEGATIVE_WORDS.some(n => word.includes(n))) score -= 1;
    });

    // Normalize to -1 to 1
    const normalizedScore = Math.max(-1, Math.min(1, score / 5));

    return {
        score: normalizedScore,
        label: normalizedScore > 0.2 ? 'POSITIVE' : normalizedScore < -0.2 ? 'NEGATIVE' : 'NEUTRAL',
        confidence: Math.abs(normalizedScore)
    };
}

// RSS Feed URLs for financial news
const RSS_FEEDS = {
    moneycontrol_top: 'https://www.moneycontrol.com/rss/latestnews.xml',
    moneycontrol_market: 'https://www.moneycontrol.com/rss/business.xml',
    times_business: 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms',
    et_markets: 'https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms'
};

// Robust XML Parsing Helper (Regex based to avoid dependencies)
function parseRSS(xml, source) {
    const items = [];
    // Match each <item> tag
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;

    while ((match = itemRegex.exec(xml)) !== null) {
        if (items.length >= 10) break; // Limit per feed

        const itemContent = match[1];

        // Extract fields
        const titleMatch = itemContent.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) || itemContent.match(/<title>(.*?)<\/title>/);
        const linkMatch = itemContent.match(/<link>(.*?)<\/link>/);
        const pubDateMatch = itemContent.match(/<pubDate>(.*?)<\/pubDate>/);
        const descMatch = itemContent.match(/<description>(.*?)<\/description>/);

        if (titleMatch && linkMatch) {
            let title = titleMatch[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'");
            // Clean CDATA if regex missed it
            title = title.replace('<![CDATA[', '').replace(']]>', '');

            // Extract image from description if possible
            let description = descMatch ? descMatch[1] : '';
            const imgMatch = description.match(/src="(.*?)"/);
            const imageUrl = imgMatch ? imgMatch[1] : null;

            // Clean description text
            description = description.replace(/<[^>]*>/g, '').replace('<![CDATA[', '').replace(']]>', '').trim();
            if (description.length > 150) description = description.substring(0, 150) + '...';

            items.push({
                title,
                link: linkMatch[1],
                pubDate: pubDateMatch ? new Date(pubDateMatch[1]) : new Date(),
                source,
                description,
                imageUrl
            });
        }
    }
    return items;
}

// Fetch single RSS feed
function fetchRSS(url, sourceName) {
    return new Promise((resolve) => {
        https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    const parsed = parseRSS(data, sourceName);
                    resolve(parsed);
                } catch (e) {
                    console.error(`Error parsing RSS from ${sourceName}:`, e.message);
                    resolve([]);
                }
            });
        }).on('error', (e) => {
            console.error(`Error fetching RSS from ${sourceName}:`, e.message);
            resolve([]);
        });
    });
}

// Cache for news
let newsCache = {
    timestamp: 0,
    data: []
};
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

// Main function to get real news
async function getRealNews() {
    // Return cached if valid
    if (Date.now() - newsCache.timestamp < CACHE_DURATION && newsCache.data.length > 0) {
        return newsCache.data;
    }

    console.log('Fetching fresh news from RSS feeds...');
    try {
        const results = await Promise.all([
            fetchRSS(RSS_FEEDS.moneycontrol_top, 'MoneyControl'),
            fetchRSS(RSS_FEEDS.et_markets, 'Economic Times'),
            fetchRSS(RSS_FEEDS.times_business, 'Times of India')
        ]);

        // Flatten and sort by date
        let allNews = results.flat();
        allNews.sort((a, b) => b.pubDate - a.pubDate);

        // Convert to application format
        const formattedNews = allNews.map((item, index) => {
            const sentiment = calculateSentiment(item.title);
            let category = 'MARKET';
            if (item.title.toLowerCase().includes('sensex') || item.title.toLowerCase().includes('nifty')) category = 'MARKET';
            else if (item.title.toLowerCase().includes('gold') || item.title.toLowerCase().includes('crude')) category = 'COMMODITY';
            else category = 'CORPORATE';

            // Find symbols in title
            const symbols = [];
            if (item.title.includes('Reliance')) symbols.push('RELIANCE');
            if (item.title.includes('TCS')) symbols.push('TCS');
            if (item.title.includes('HDFC')) symbols.push('HDFCBANK');
            if (item.title.includes('Infosys')) symbols.push('INFY');
            if (item.title.includes('Tata')) symbols.push('TATAMOTORS');

            return {
                id: `rss-${Date.now()}-${index}`,
                title: item.title,
                source: item.source,
                timestamp: item.pubDate.toISOString(),
                url: item.link,
                symbols,
                sentiment,
                category,
                summary: item.description,
                imageUrl: item.imageUrl,
                simulated: false,
                dataSource: 'RSS_FEED'
            };
        });

        // Update cache
        if (formattedNews.length > 0) {
            newsCache = {
                timestamp: Date.now(),
                data: formattedNews
            };
        } else {
            // Fallback to mock if fetch failed entirely
            return getMarketNewsMock();
        }

        return newsCache.data;
    } catch (e) {
        console.error('Error in getRealNews:', e);
        return getMarketNewsMock();
    }
}

// Renamed original mock function
function getMarketNewsMock() {
    return [
        {
            id: 1,
            title: 'Sensex surges 500 points as FIIs return to buying',
            source: 'Economic Times',
            timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
            url: 'https://economictimes.com',
            symbols: ['NIFTY50', 'SENSEX'],
            sentiment: calculateSentiment('Sensex surges 500 points as FIIs return to buying'),
            category: 'MARKET',
            simulated: true,
            dataSource: 'STATIC_FALLBACK'
        },
        // ... include simpler subset of mocks for fallback
        {
            id: 2,
            title: 'Reliance Industries announces major green energy investment',
            source: 'Moneycontrol',
            timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
            url: 'https://moneycontrol.com',
            symbols: ['RELIANCE'],
            sentiment: calculateSentiment('Reliance Industries announces major green energy investment'),
            category: 'CORPORATE',
            simulated: true,
            dataSource: 'STATIC_FALLBACK'
        }
    ];
}

module.exports = {
    getMarketNews: async () => {
        const news = await getRealNews();
        return news;
    },
    getNewsForSymbol: async (symbol) => {
        const allNews = await getRealNews();
        const cleanSymbol = symbol.replace('.NS', '').replace('.BO', '').toUpperCase();
        return allNews.filter(news =>
            news.symbols.some(s => s.toUpperCase().includes(cleanSymbol)) ||
            news.title.toUpperCase().includes(cleanSymbol)
        );
    },
    getAggregateSentiment: async (symbol) => {
        const news = await module.exports.getNewsForSymbol(symbol);
        const verifiedNews = news.filter(item => !item.simulated && item.dataSource === 'RSS_FEED');
        if (verifiedNews.length === 0) {
            return {
                symbol,
                sentiment: 'UNKNOWN',
                score: null,
                newsCount: 0,
                dataStatus: 'INSUFFICIENT_VERIFIED_NEWS',
                message: 'No verified recent news available for sentiment analysis.'
            };
        }

        const avgScore = verifiedNews.reduce((sum, n) => sum + n.sentiment.score, 0) / verifiedNews.length;
        return {
            symbol,
            sentiment: avgScore > 0.2 ? 'POSITIVE' : avgScore < -0.2 ? 'NEGATIVE' : 'NEUTRAL',
            score: avgScore,
            newsCount: verifiedNews.length,
            topNews: verifiedNews.slice(0, 3),
            dataStatus: 'RSS_FEED',
            message: avgScore > 0.2 ? 'Positive news sentiment' : avgScore < -0.2 ? 'Negative news sentiment' : 'Mixed news sentiment'
        };
    },
    calculateSentiment,
    RSS_FEEDS
};
