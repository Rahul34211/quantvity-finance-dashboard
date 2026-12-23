
export type IntentType =
    | 'NAVIGATE'
    | 'ANALYZE_STOCK'
    | 'SHOW_RISK'
    | 'PREDICTION'
    | 'SECTOR_FILTER'
    | 'COMPARE'
    | 'UNKNOWN';

export interface NLPIntent {
    type: IntentType;
    confidence: number;
    entities: {
        symbol?: string;
        sector?: string;
        view?: string;
        target?: string;
    };
    originalQuery: string;
}

// Keywords mapping
const KEYWORDS = {
    RISK: ['risk', 'stress', 'var', 'cvar', 'drawdown', 'safe', 'danger'],
    PREDICTION: ['predict', 'forecast', 'future', 'target', 'price', 'expected'],
    ANALYZE: ['analyze', 'check', 'view', 'show', 'research', 'fundamentals'],
    COMPARE: ['compare', 'vs', 'versus', 'diff'],
    SECTOR: ['sector', 'industry', 'group']
};

export class NLPService {

    static parse(query: string, availableStocks: { symbol: string, name: string }[]): NLPIntent {
        const q = query.toLowerCase().trim();

        // 1. Identify Entities (Stocks)
        // Find the longest matching stock symbol or name in the query
        let bestMatchStock = null;
        let maxLen = 0;

        for (const stock of availableStocks) {
            const sym = stock.symbol.toLowerCase();
            const name = stock.name.toLowerCase();

            // Check for exact symbol match or if query contains symbol
            if (q.includes(sym) && sym.length > maxLen) {
                // Ensure word boundary if possible, but basic inclusion is usually fine for symbols like 'TCS'
                // Refinement: "TCS" in "TCS" is good. "IT" in "WIPRO" is bad.
                // Symbols are unique enough usually.
                bestMatchStock = stock;
                maxLen = sym.length;
            } else if (q.includes(name) && name.length > maxLen) {
                bestMatchStock = stock;
                maxLen = name.length;
            }
        }

        // 2. Identify Intent based on keywords
        let intent: IntentType = 'UNKNOWN';
        let confidence = 0;

        // Check Risk
        if (KEYWORDS.RISK.some(k => q.includes(k))) {
            intent = 'SHOW_RISK';
            confidence = 0.8;
        }
        // Check Prediction
        else if (KEYWORDS.PREDICTION.some(k => q.includes(k))) {
            intent = 'PREDICTION';
            confidence = 0.8;
        }
        // Check Comparison
        else if (KEYWORDS.COMPARE.some(k => q.includes(k))) {
            intent = 'COMPARE';
            confidence = 0.8;
        }
        // Check Analysis (Default if stock found but no other keyword?)
        else if (KEYWORDS.ANALYZE.some(k => q.includes(k))) {
            intent = 'ANALYZE_STOCK';
            confidence = 0.7;
        }

        // Default to ANALYSIS if stock found but intent is weak, provided query length isn't just the stock
        if (intent === 'UNKNOWN' && bestMatchStock) {
            intent = 'ANALYZE_STOCK';
            confidence = 0.5;
        }

        return {
            type: intent,
            confidence,
            entities: {
                symbol: bestMatchStock?.symbol,
                target: bestMatchStock?.name
            },
            originalQuery: query
        };
    }
}
