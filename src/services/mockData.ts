export interface Fundamentals {
    peRatio: number;
    pbRatio: number;
    dividendYield: number;
    roe: number;
    roce: number;
    marketCap: string;
    debtToEquity: number;
    profitCagr: number;
    revenueGrowth: number;
    eps: number;
}

export interface Technicals {
    rsi: number;
    macd: number;
    ema50: number;
    ema200: number;
    pivot: number;
    rating: 'BUY' | 'SELL' | 'NEUTRAL';
}

export interface Stock {
    symbol: string;
    name: string;
    exchange: string;
    sector: string;
    price: number;
    change: number;
    changePercent: number;
    fundamentals: Fundamentals;
    technicals: Technicals;
    type: 'EQUITY' | 'CRYPTO' | 'COMMODITY';
    prediction?: {
        target: number;
        percent: number;
    };
}

export interface Candle {
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
}

export const STOCKS: Stock[] = [
    // Equities
    {
        symbol: 'RELIANCE',
        name: 'Reliance Industries Ltd',
        exchange: 'NSE',
        sector: 'Energy',
        price: 1388.50,
        change: -12.20,
        changePercent: -0.87,
        fundamentals: { peRatio: 24.5, pbRatio: 2.1, dividendYield: 0.3, roe: 12.8, roce: 15.2, marketCap: '16.5T', debtToEquity: 0.45, profitCagr: 18.5, revenueGrowth: 12.3, eps: 98.5 },
        technicals: { rsi: 58, macd: 12.5, ema50: 1300, ema200: 1320, pivot: 1290, rating: 'BUY' },
        type: 'EQUITY'
    },
    {
        symbol: 'TCS',
        name: 'Tata Consultancy Services',
        exchange: 'NSE',
        sector: 'IT',
        price: 4180.75,
        change: 22.50,
        changePercent: 0.54,
        fundamentals: { peRatio: 30.2, pbRatio: 12.5, dividendYield: 1.2, roe: 35.4, roce: 42.1, marketCap: '12.8T', debtToEquity: 0.12, profitCagr: 12.8, revenueGrowth: 8.5, eps: 114.5 },
        technicals: { rsi: 42, macd: -5.2, ema50: 4150, ema200: 4100, pivot: 4170, rating: 'NEUTRAL' },
        type: 'EQUITY'
    },
    {
        symbol: 'INFY',
        name: 'Infosys Ltd',
        exchange: 'NSE',
        sector: 'IT',
        price: 1920.30,
        change: 12.45,
        changePercent: 0.65,
        fundamentals: { peRatio: 25.8, pbRatio: 8.2, dividendYield: 2.1, roe: 28.5, roce: 32.4, marketCap: '6.2T', debtToEquity: 0.08, profitCagr: 10.2, revenueGrowth: 7.8, eps: 56.2 },
        technicals: { rsi: 62, macd: 8.4, ema50: 1900, ema200: 1880, pivot: 1910, rating: 'BUY' },
        type: 'EQUITY'
    },
    {
        symbol: 'HDFCBANK',
        name: 'HDFC Bank Ltd',
        exchange: 'NSE',
        sector: 'Finance',
        price: 1825.00,
        change: 15.75,
        changePercent: 0.87,
        fundamentals: { peRatio: 18.5, pbRatio: 3.2, dividendYield: 0.8, roe: 16.5, roce: 14.2, marketCap: '9.5T', debtToEquity: 0.85, profitCagr: 22.5, revenueGrowth: 18.4, eps: 89.2 },
        technicals: { rsi: 51, macd: 2.1, ema50: 1810, ema200: 1780, pivot: 1820, rating: 'BUY' },
        type: 'EQUITY'
    },
    {
        symbol: 'TATAMOTORS',
        name: 'Tata Motors Ltd',
        exchange: 'NSE',
        sector: 'Auto',
        price: 790.25,
        change: 8.45,
        changePercent: 1.08,
        fundamentals: { peRatio: 45.2, pbRatio: 4.5, dividendYield: 0.0, roe: 5.2, roce: 8.4, marketCap: '2.4T', debtToEquity: 1.2, profitCagr: -5.2, revenueGrowth: 25.8, eps: 14.4 },
        technicals: { rsi: 72, macd: 15.2, ema50: 780, ema200: 750, pivot: 785, rating: 'BUY' },
        type: 'EQUITY'
    },
    // Crypto
    {
        symbol: 'BTCUSD',
        name: 'Bitcoin',
        exchange: 'CRYPTO',
        sector: 'Digital Asset',
        price: 99500.00,
        change: 1850.00,
        changePercent: 1.89,
        fundamentals: { peRatio: 0, pbRatio: 0, dividendYield: 0, roe: 0, roce: 0, marketCap: '1.9T', debtToEquity: 0, profitCagr: 0, revenueGrowth: 0, eps: 0 },
        technicals: { rsi: 75, macd: 150.5, ema50: 95000, ema200: 85000, pivot: 98000, rating: 'BUY' },
        type: 'CRYPTO'
    },
    {
        symbol: 'ETHUSD',
        name: 'Ethereum',
        exchange: 'CRYPTO',
        sector: 'Digital Asset',
        price: 3850.00,
        change: 75.00,
        changePercent: 1.99,
        fundamentals: { peRatio: 0, pbRatio: 0, dividendYield: 0, roe: 0, roce: 0, marketCap: '460B', debtToEquity: 0, profitCagr: 0, revenueGrowth: 0, eps: 0 },
        technicals: { rsi: 68, macd: 12.5, ema50: 3700, ema200: 3400, pivot: 3800, rating: 'BUY' },
        type: 'CRYPTO'
    },
    // Commodities
    {
        symbol: 'XAUUSD',
        name: 'Gold',
        exchange: 'COMEX',
        sector: 'Metal',
        price: 2645.50,
        change: 18.20,
        changePercent: 0.69,
        fundamentals: { peRatio: 0, pbRatio: 0, dividendYield: 0, roe: 0, roce: 0, marketCap: '15T', debtToEquity: 0, profitCagr: 0, revenueGrowth: 0, eps: 0 },
        technicals: { rsi: 65, macd: 5.5, ema50: 2600, ema200: 2500, pivot: 2630, rating: 'BUY' },
        type: 'COMMODITY'
    },
    {
        symbol: 'XAGUSD',
        name: 'Silver',
        exchange: 'COMEX',
        sector: 'Metal',
        price: 31.25,
        change: 0.42,
        changePercent: 1.36,
        fundamentals: { peRatio: 0, pbRatio: 0, dividendYield: 0, roe: 0, roce: 0, marketCap: '1.6T', debtToEquity: 0, profitCagr: 0, revenueGrowth: 0, eps: 0 },
        technicals: { rsi: 55, macd: 0.2, ema50: 30.5, ema200: 29.0, pivot: 31.0, rating: 'NEUTRAL' },
        type: 'COMMODITY'
    }
];

export function generateHistoricalData(days: number = 100, startPrice: number = 100): Candle[] {
    const data: Candle[] = [];
    let currentPrice = startPrice;
    const now = new Date();

    for (let i = days; i > 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        const timeString = date.toISOString().split('T')[0];

        const volatility = currentPrice * 0.02;
        const change = (Math.random() - 0.5) * volatility;
        const open = currentPrice;
        const close = currentPrice + change;
        const high = Math.max(open, close) + Math.random() * volatility * 0.5;
        const low = Math.min(open, close) - Math.random() * volatility * 0.5;

        data.push({
            time: timeString,
            open: Number(open.toFixed(2)),
            high: Number(high.toFixed(2)),
            low: Number(low.toFixed(2)),
            close: Number(close.toFixed(2)),
        });

        currentPrice = close;
    }

    return data;
}
