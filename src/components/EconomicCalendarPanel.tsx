import { useState, useEffect, memo } from 'react';
import {
    Calendar, Globe, TrendingUp, TrendingDown, Clock,
    AlertTriangle, Landmark, BadgeDollarSign,
    Factory, BarChart3, Filter, RefreshCw
} from 'lucide-react';
import { clsx } from 'clsx';

// Types
interface EconomicEvent {
    id: string;
    time: string;
    date: string;
    country: string;
    countryCode: string;
    event: string;
    impact: 'high' | 'medium' | 'low';
    category: 'monetary' | 'employment' | 'inflation' | 'gdp' | 'trade' | 'sentiment' | 'other';
    actual?: string;
    forecast?: string;
    previous?: string;
    isUpcoming: boolean;
    simulated?: boolean;
}

interface EconomicIndicator {
    name: string;
    value: string;
    change: number;
    country: string;
    lastUpdate: string;
}

// Country flag emoji mapping
const COUNTRY_FLAGS: Record<string, string> = {
    'US': '🇺🇸',
    'IN': '🇮🇳',
    'EU': '🇪🇺',
    'UK': '🇬🇧',
    'JP': '🇯🇵',
    'CN': '🇨🇳',
    'DE': '🇩🇪',
    'FR': '🇫🇷',
    'AU': '🇦🇺',
    'CA': '🇨🇦',
};

// Category icons
const CATEGORY_ICONS: Record<string, any> = {
    monetary: Landmark,
    employment: Factory,
    inflation: BadgeDollarSign,
    gdp: BarChart3,
    trade: Globe,
    sentiment: TrendingUp,
    other: Calendar,
};

// Generate mock economic events (in production, fetch from API)
function generateMockEvents(): EconomicEvent[] {
    const now = new Date();
    const events: EconomicEvent[] = [
        {
            id: '1',
            time: '09:00',
            date: now.toISOString().split('T')[0],
            country: 'India',
            countryCode: 'IN',
            event: 'RBI Interest Rate Decision',
            impact: 'high',
            category: 'monetary',
            forecast: '6.50%',
            previous: '6.50%',
            isUpcoming: true,
        },
        {
            id: '2',
            time: '14:30',
            date: now.toISOString().split('T')[0],
            country: 'United States',
            countryCode: 'US',
            event: 'Core CPI (MoM)',
            impact: 'high',
            category: 'inflation',
            forecast: '0.3%',
            previous: '0.3%',
            isUpcoming: true,
        },
        {
            id: '3',
            time: '08:30',
            date: now.toISOString().split('T')[0],
            country: 'United States',
            countryCode: 'US',
            event: 'Initial Jobless Claims',
            impact: 'medium',
            category: 'employment',
            forecast: '218K',
            previous: '211K',
            isUpcoming: true,
        },
        {
            id: '4',
            time: '10:00',
            date: now.toISOString().split('T')[0],
            country: 'European Union',
            countryCode: 'EU',
            event: 'ECB President Lagarde Speaks',
            impact: 'high',
            category: 'monetary',
            isUpcoming: true,
        },
        {
            id: '5',
            time: '06:30',
            date: now.toISOString().split('T')[0],
            country: 'Japan',
            countryCode: 'JP',
            event: 'GDP Growth Rate (QoQ)',
            impact: 'high',
            category: 'gdp',
            actual: '0.3%',
            forecast: '0.5%',
            previous: '0.4%',
            isUpcoming: false,
        },
        {
            id: '6',
            time: '12:00',
            date: now.toISOString().split('T')[0],
            country: 'India',
            countryCode: 'IN',
            event: 'Manufacturing PMI',
            impact: 'medium',
            category: 'sentiment',
            forecast: '56.5',
            previous: '56.0',
            isUpcoming: true,
        },
        {
            id: '7',
            time: '15:30',
            date: now.toISOString().split('T')[0],
            country: 'United States',
            countryCode: 'US',
            event: 'Retail Sales (MoM)',
            impact: 'high',
            category: 'trade',
            forecast: '0.4%',
            previous: '0.7%',
            isUpcoming: true,
        },
        {
            id: '8',
            time: '11:00',
            date: now.toISOString().split('T')[0],
            country: 'China',
            countryCode: 'CN',
            event: 'Industrial Production (YoY)',
            impact: 'medium',
            category: 'gdp',
            actual: '5.8%',
            forecast: '5.5%',
            previous: '5.3%',
            isUpcoming: false,
        },
    ];

    // Add tomorrow's events
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];

    events.push(
        {
            id: '9',
            time: '14:00',
            date: tomorrowStr,
            country: 'United States',
            countryCode: 'US',
            event: 'FOMC Meeting Minutes',
            impact: 'high',
            category: 'monetary',
            isUpcoming: true,
        },
        {
            id: '10',
            time: '09:30',
            date: tomorrowStr,
            country: 'India',
            countryCode: 'IN',
            event: 'WPI Inflation (YoY)',
            impact: 'medium',
            category: 'inflation',
            forecast: '1.8%',
            previous: '1.3%',
            isUpcoming: true,
        }
    );

    return events;
}

// Key indicators
const KEY_INDICATORS: EconomicIndicator[] = [
    { name: 'US 10Y Yield', value: '4.25%', change: 0.03, country: 'US', lastUpdate: '5m ago' },
    { name: 'India 10Y G-Sec', value: '7.18%', change: -0.02, country: 'IN', lastUpdate: '10m ago' },
    { name: 'US Dollar Index', value: '103.45', change: 0.15, country: 'US', lastUpdate: '2m ago' },
    { name: 'VIX', value: '13.25', change: -0.82, country: 'US', lastUpdate: '1m ago' },
    { name: 'Gold Spot', value: '$2,045', change: 0.45, country: 'US', lastUpdate: '1m ago' },
    { name: 'Crude Oil WTI', value: '$71.85', change: -1.20, country: 'US', lastUpdate: '3m ago' },
];

// Event Row Component
const EventRow = memo(function EventRow({ event }: { event: EconomicEvent }) {
    const CategoryIcon = CATEGORY_ICONS[event.category] || Calendar;
    const flag = COUNTRY_FLAGS[event.countryCode] || '🌐';

    const impactColor =
        event.impact === 'high' ? 'text-red-400 bg-red-500/20' :
            event.impact === 'medium' ? 'text-yellow-400 bg-yellow-500/20' :
                'text-slate-400 bg-slate-500/20';

    // Determine if actual beat/missed forecast
    let resultIndicator = null;
    if (event.actual && event.forecast) {
        const actualNum = parseFloat(event.actual.replace(/[^0-9.-]/g, ''));
        const forecastNum = parseFloat(event.forecast.replace(/[^0-9.-]/g, ''));
        if (!isNaN(actualNum) && !isNaN(forecastNum)) {
            if (actualNum > forecastNum) {
                resultIndicator = <TrendingUp className="w-3 h-3 text-green-400" />;
            } else if (actualNum < forecastNum) {
                resultIndicator = <TrendingDown className="w-3 h-3 text-red-400" />;
            }
        }
    }

    return (
        <div className={clsx(
            "p-3 border-b border-slate-800 hover:bg-slate-800/30 transition-colors",
            !event.isUpcoming && "opacity-60"
        )}>
            <div className="flex items-start gap-3">
                {/* Time */}
                <div className="w-14 shrink-0">
                    <div className="text-xs font-mono text-slate-400">{event.time}</div>
                    {event.isUpcoming && (
                        <div className="flex items-center gap-1 mt-0.5">
                            <Clock className="w-2.5 h-2.5 text-primary" />
                            <span className="text-[9px] text-primary">Upcoming</span>
                        </div>
                    )}
                </div>

                {/* Country & Event */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm">{flag}</span>
                        <span className="text-[10px] text-slate-500 uppercase">{event.countryCode}</span>
                        <span className={clsx(
                            "text-[9px] uppercase font-bold px-1.5 py-0.5 rounded",
                            impactColor
                        )}>
                            {event.impact}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <CategoryIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="text-sm font-medium text-white truncate">{event.event}</span>
                    </div>
                </div>

                {/* Values */}
                <div className="shrink-0 text-right min-w-[120px]">
                    <div className="grid grid-cols-3 gap-2 text-[10px]">
                        <div>
                            <div className="text-slate-500">Actual</div>
                            <div className={clsx(
                                "font-semibold flex items-center gap-1 justify-end",
                                event.actual ? "text-white" : "text-slate-600"
                            )}>
                                {event.actual || '—'}
                                {resultIndicator}
                            </div>
                        </div>
                        <div>
                            <div className="text-slate-500">Forecast</div>
                            <div className="font-semibold text-slate-300">{event.forecast || '—'}</div>
                        </div>
                        <div>
                            <div className="text-slate-500">Previous</div>
                            <div className="font-semibold text-slate-400">{event.previous || '—'}</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
});

// Indicator Card
const IndicatorCard = memo(function IndicatorCard({ indicator }: { indicator: EconomicIndicator }) {
    const isPositive = indicator.change >= 0;

    return (
        <div className="p-3 bg-slate-800/30 rounded-lg border border-slate-700/50 hover:border-slate-600 transition-colors">
            <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-slate-500">{COUNTRY_FLAGS[indicator.country]} {indicator.name}</span>
                <span className="text-[9px] text-slate-600">{indicator.lastUpdate}</span>
            </div>
            <div className="flex items-baseline gap-2">
                <span className="text-lg font-bold text-white">{indicator.value}</span>
                <span className={clsx(
                    "text-xs font-semibold",
                    isPositive ? "text-green-400" : "text-red-400"
                )}>
                    {isPositive ? '+' : ''}{indicator.change.toFixed(2)}%
                </span>
            </div>
        </div>
    );
});

export function EconomicCalendarPanel() {
    const [events, setEvents] = useState<EconomicEvent[]>([]);
    const [dataStatus, setDataStatus] = useState<'SIMULATED' | 'UNAVAILABLE'>('SIMULATED');
    const [filter, setFilter] = useState<'all' | 'high' | 'today'>('all');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadEvents = async () => {
            setLoading(true);
            try {
                const response = await fetch('/api/macro/calendar');
                if (!response.ok) throw new Error('Network response was not ok');
                const data = await response.json();
                setEvents(data);
                setDataStatus(Array.isArray(data) && data.every((event: EconomicEvent) => event.simulated) ? 'SIMULATED' : 'UNAVAILABLE');
            } catch (error) {
                console.error("Failed to load economic events:", error);
                setEvents(generateMockEvents().map(event => ({ ...event, simulated: true })));
                setDataStatus('SIMULATED');
            } finally {
                setLoading(false);
            }
        };
        loadEvents();
    }, []);

    // Filter events
    const filteredEvents = events.filter(event => {
        if (filter === 'high') return event.impact === 'high';
        if (filter === 'today') {
            const today = new Date().toISOString().split('T')[0];
            return event.date === today;
        }
        return true;
    });

    // Group by date
    const groupedEvents = filteredEvents.reduce((acc, event) => {
        if (!acc[event.date]) acc[event.date] = [];
        acc[event.date].push(event);
        return acc;
    }, {} as Record<string, EconomicEvent[]>);

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        if (dateStr === today.toISOString().split('T')[0]) return 'Today';
        if (dateStr === tomorrow.toISOString().split('T')[0]) return 'Tomorrow';
        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    };

    return (
        <div className="h-full flex flex-col bg-[#0a0c14]">
            {/* Header */}
            <div className="p-4 border-b border-slate-800">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/20 rounded-xl flex items-center justify-center">
                            <Globe className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-white">Economic Calendar</h2>
                            <span className="ml-2 text-[9px] font-bold text-amber-300 border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 rounded">
                                {dataStatus === 'SIMULATED' ? 'DEMO DATA' : 'UNVERIFIED SOURCE'}
                            </span>
                            <p className="text-xs text-slate-500">Global macro events & indicators</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => {
                                setLoading(true);
                                setTimeout(() => {
                                    setEvents(generateMockEvents().map(event => ({ ...event, simulated: true })));
                                    setDataStatus('SIMULATED');
                                    setLoading(false);
                                }, 500);
                            }}
                            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                        >
                            <RefreshCw className={clsx("w-4 h-4", loading && "animate-spin")} />
                        </button>
                    </div>
                </div>

                {/* Key Indicators */}
                <div className="grid grid-cols-6 gap-2 mb-4">
                    {KEY_INDICATORS.map((indicator, i) => (
                        <IndicatorCard key={i} indicator={indicator} />
                    ))}
                </div>

                {/* Filters */}
                <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-slate-500" />
                    {(['all', 'today', 'high'] as const).map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={clsx(
                                "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                                filter === f
                                    ? "bg-primary text-white"
                                    : "bg-slate-800 text-slate-400 hover:text-white"
                            )}
                        >
                            {f === 'all' ? 'All Events' : f === 'today' ? 'Today Only' : 'High Impact'}
                        </button>
                    ))}
                    <span className="text-[10px] text-slate-600 ml-auto">
                        {filteredEvents.length} events
                    </span>
                </div>
            </div>

            {/* Events List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {loading ? (
                    <div className="flex items-center justify-center h-48">
                        <div className="text-center">
                            <RefreshCw className="w-6 h-6 text-primary animate-spin mx-auto mb-2" />
                            <p className="text-xs text-slate-500">Loading economic data...</p>
                        </div>
                    </div>
                ) : (
                    Object.entries(groupedEvents).map(([date, dateEvents]) => (
                        <div key={date}>
                            <div className="sticky top-0 px-4 py-2 bg-slate-900/90 backdrop-blur border-b border-slate-800">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-3.5 h-3.5 text-primary" />
                                    <span className="text-xs font-bold text-white">{formatDate(date)}</span>
                                    <span className="text-[10px] text-slate-500">
                                        {dateEvents.length} events
                                    </span>
                                    {dateEvents.some(e => e.impact === 'high' && e.isUpcoming) && (
                                        <span className="flex items-center gap-1 text-[9px] text-red-400 bg-red-500/20 px-1.5 py-0.5 rounded">
                                            <AlertTriangle className="w-2.5 h-2.5" />
                                            High Impact Upcoming
                                        </span>
                                    )}
                                </div>
                            </div>
                            {dateEvents
                                .sort((a, b) => a.time.localeCompare(b.time))
                                .map(event => (
                                    <EventRow key={event.id} event={event} />
                                ))
                            }
                        </div>
                    ))
                )}
            </div>

            {/* Footer */}
            <div className="p-2 border-t border-slate-800 text-center">
                <span className="text-[9px] text-slate-600">
                    Data sourced from global economic calendars • Times shown in IST
                </span>
            </div>
        </div>
    );
}

export default EconomicCalendarPanel;
