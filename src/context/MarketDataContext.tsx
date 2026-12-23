import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import * as api from '../services/apiService';
import * as alertsService from '../services/alertsService';

// Re-exporting interfaces to prevent import crashes in consumers
export interface Alert {
    id: string;
    symbol: string;
    condition: 'above' | 'below';
    targetPrice: number;
    triggered: boolean;
}

export interface StockWithSource {
    symbol: string;
    name: string;
    price: number;
    priceSource: 'LIVE' | 'SYNTHETIC';
    lastUpdated: Date;
    [key: string]: any;
}

const MarketDataContext = createContext<any>(null);

export const useMarketData = () => {
    const context = useContext(MarketDataContext);
    if (!context) {
        throw new Error('useMarketData must be used within a MarketDataProvider');
    }
    return context;
};

export const MarketDataProvider = ({ children }: { children: React.ReactNode }) => {
    const [watchlist, setWatchlist] = useState<any[]>([]);
    const [selectedSymbol, setSelectedSymbol] = useState('RELIANCE');
    const [isLiveMode, setIsLiveMode] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState<'CONNECTED' | 'DISCONNECTED'>('DISCONNECTED');
    const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

    // Alerts state
    const [alerts, setAlerts] = useState<Alert[]>([]);
    const [notificationsEnabled, setNotificationsEnabled] = useState(false);
    const [comparisonStocks, setComparisonStocks] = useState<string[]>([]);

    const pollingRef = useRef<any>(null);

    const fetchWatchlistData = useCallback(async () => {
        try {
            // In a real app, we might fetch a saved watchlist. For now, we use a default set.
            const symbols = ['RELIANCE', 'TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'BTC-USD', 'ETH-USD', 'GC=F', 'SI=F'];
            const data = await api.getStockQuotes(symbols.join(','));

            const formattedData = data.map((q: any) => ({
                symbol: q.symbol ? q.symbol.replace('.NS', '').replace('-USD', '') : 'UNKNOWN',
                name: q.shortName || q.symbol || 'Unknown Stock',
                price: q.regularMarketPrice || 0,
                change: q.regularMarketChange || 0,
                changePercent: q.regularMarketChangePercent || 0,
                type: q.symbol && q.symbol.includes('-USD') ? 'CRYPTO' : q.symbol && q.symbol.includes('=F') ? 'COMMODITY' : 'EQUITY'
            }));

            setWatchlist(formattedData);
            setConnectionStatus(formattedData.length > 0 ? 'CONNECTED' : 'DISCONNECTED');
            setLastUpdated(new Date());

            // Check alerts against current prices/volume/change
            formattedData.forEach((stock: any) => {
                if (stock.price) {
                    alertsService.checkAlerts(stock.symbol, {
                        price: stock.price,
                        volume: stock.volume || 0,
                        changePercent: stock.changePercent || 0
                    });
                }
            });
            // Refresh alerts state from service
            setAlerts(alertsService.getAlerts().map(a => ({
                id: a.id,
                symbol: a.symbol,
                condition: a.condition,
                targetPrice: a.targetPrice,
                triggered: a.triggered
            })));
        } catch (error) {
            console.error('Failed to fetch watchlist data:', error);
            setConnectionStatus('DISCONNECTED');
        }
    }, []);

    useEffect(() => {
        fetchWatchlistData();

        const interval = isLiveMode ? 10000 : 30000;
        pollingRef.current = setInterval(fetchWatchlistData, interval);

        return () => {
            if (pollingRef.current) clearInterval(pollingRef.current);
        };
    }, [fetchWatchlistData, isLiveMode]);

    const selectStock = useCallback((symbol: string) => {
        setSelectedSymbol(symbol);
    }, []);

    const getSelectedStock = () => {
        const found = watchlist.find(s => s.symbol === selectedSymbol);
        if (found) return found;

        // Dynamic fallback for symbols not in the primary watchlist (Crypto/Commodities)
        const type = selectedSymbol.includes('-USD') || selectedSymbol === 'DOGE' ? 'CRYPTO' :
            selectedSymbol.includes('=F') || selectedSymbol.includes('XAU') || selectedSymbol.includes('XAG') ? 'COMMODITY' : 'EQUITY';

        return {
            symbol: selectedSymbol,
            name: selectedSymbol,
            type,
            price: 0,
            change: 0,
            changePercent: 0
        };
    };

    // Alert management functions
    const addAlert = async (alertData: { symbol: string; condition: 'above' | 'below'; targetPrice: number; type?: 'price' | 'percent_change' | 'volume' }) => {
        const newAlert = alertsService.addAlert({
            ...alertData,
            type: alertData.type || 'price'
        });
        setAlerts(alertsService.getAlerts().map(a => ({
            id: a.id,
            symbol: a.symbol,
            condition: a.condition,
            targetPrice: a.targetPrice,
            triggered: a.triggered
        })));
        return newAlert;
    };

    const removeAlert = async (id: string) => {
        alertsService.removeAlert(id);
        setAlerts(alertsService.getAlerts().map(a => ({
            id: a.id,
            symbol: a.symbol,
            condition: a.condition,
            targetPrice: a.targetPrice,
            triggered: a.triggered
        })));
    };

    const enableNotifications = async () => {
        const enabled = await alertsService.requestNotificationPermission();
        setNotificationsEnabled(enabled);
    };

    const clearComparisons = () => setComparisonStocks([]);
    const addComparisonStock = (symbol: string) => {
        const s = symbol.toUpperCase();
        if (s !== selectedSymbol && !comparisonStocks.includes(s)) {
            setComparisonStocks(prev => [...prev, s].slice(0, 3));
        }
    };
    const removeComparisonStock = (symbol: string) => {
        setComparisonStocks(prev => prev.filter(s => s !== symbol.toUpperCase()));
    };

    const value = {
        watchlist,
        stocks: watchlist, // Backward compatibility alias
        selectedSymbol,
        getSelectedStock,
        selectStock,
        isLiveMode,
        setLiveMode: setIsLiveMode,
        connectionStatus,
        lastUpdated,
        // Alerts functionality
        alerts,
        addAlert,
        removeAlert,
        notificationsEnabled,
        enableNotifications,
        // Comparison mode
        comparisonStocks,
        addComparisonStock,
        removeComparisonStock,
        clearComparisons
    };

    return (
        <MarketDataContext.Provider value={value}>
            {children}
        </MarketDataContext.Provider>
    );
};
