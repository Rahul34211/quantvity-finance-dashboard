const { randomUUID } = require('crypto');

// Template database of economic events
const EVENT_TEMPLATES = [
    { event: 'Fed Interest Rate Decision', country: 'United States', countryCode: 'US', impact: 'high', category: 'monetary', forecastDiff: 0, frequency: 'monthly' },
    { event: 'Non-Farm Payrolls', country: 'United States', countryCode: 'US', impact: 'high', category: 'employment', forecastDiff: 15, frequency: 'monthly' },
    { event: 'CPI (YoY)', country: 'United States', countryCode: 'US', impact: 'high', category: 'inflation', forecastDiff: 0.1, frequency: 'monthly' },
    { event: 'GDP Growth Rate (QoQ)', country: 'United States', countryCode: 'US', impact: 'high', category: 'gdp', forecastDiff: 0.2, frequency: 'quarterly' },
    { event: 'RBI Repo Rate Decision', country: 'India', countryCode: 'IN', impact: 'high', category: 'monetary', forecastDiff: 0, frequency: 'monthly' },
    { event: 'WPI Inflation (YoY)', country: 'India', countryCode: 'IN', impact: 'medium', category: 'inflation', forecastDiff: 0.15, frequency: 'monthly' },
    { event: 'Balance of Trade', country: 'India', countryCode: 'IN', impact: 'medium', category: 'trade', forecastDiff: 2, frequency: 'monthly' },
    { event: 'ECB Interest Rate Decision', country: 'European Union', countryCode: 'EU', impact: 'high', category: 'monetary', forecastDiff: 0, frequency: 'monthly' },
    { event: 'Industrial Production', country: 'Germany', countryCode: 'DE', impact: 'medium', category: 'gdp', forecastDiff: 0.5, frequency: 'monthly' },
    { event: 'Unemployment Rate', country: 'United Kingdom', countryCode: 'UK', impact: 'high', category: 'employment', forecastDiff: 0.1, frequency: 'monthly' },
    { event: 'BoJ Interest Rate Decision', country: 'Japan', countryCode: 'JP', impact: 'high', category: 'monetary', forecastDiff: 0, frequency: 'monthly' },
    { event: 'Initial Jobless Claims', country: 'United States', countryCode: 'US', impact: 'medium', category: 'employment', forecastDiff: 5, frequency: 'weekly' },
    { event: 'Crude Oil Inventories', country: 'United States', countryCode: 'US', impact: 'medium', category: 'trade', forecastDiff: 1.5, frequency: 'weekly' },
    { event: 'Manufacturing PMI', country: 'India', countryCode: 'IN', impact: 'medium', category: 'sentiment', forecastDiff: 0.8, frequency: 'monthly' },
    { event: 'Retail Sales (MoM)', country: 'United States', countryCode: 'US', impact: 'high', category: 'trade', forecastDiff: 0.2, frequency: 'monthly' }
];

// Helper to generate a random time between 08:00 and 20:00
const getRandomTime = () => {
    const hour = Math.floor(Math.random() * 12) + 8;
    const minute = Math.floor(Math.random() * 4) * 15; // 0, 15, 30, 45
    return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
};

// Helper to generate realistic values
const generateValues = (template) => {
    let base = 0;
    let suffix = '';

    switch (template.category) {
        case 'monetary': base = 5.0; suffix = '%'; break;
        case 'inflation': base = 3.0; suffix = '%'; break;
        case 'gdp': base = 2.0; suffix = '%'; break;
        case 'employment':
            if (template.event.includes('Rate')) { base = 4.0; suffix = '%'; }
            else { base = 200; suffix = 'K'; }
            break;
        case 'trade': base = -50; suffix = 'B'; break;
        case 'sentiment': base = 50.0; suffix = ''; break;
        default: base = 10.0; suffix = '';
    }

    // Add some variance
    const forecast = base + (Math.random() * 2 - 1);
    const actual = forecast + (Math.random() * template.forecastDiff * 2 - template.forecastDiff);
    const previous = forecast - (Math.random() * 0.5);

    return {
        forecast: `${forecast.toFixed(1)}${suffix}`,
        actual: `${actual.toFixed(1)}${suffix}`,
        previous: `${previous.toFixed(1)}${suffix}`
    };
};

// Generate calendar for a given date
const generateCalendarForDate = (date) => {
    const dayEvents = [];
    // Randomly select 3-6 events for this day
    const numEvents = Math.floor(Math.random() * 4) + 3;
    const shuffled = [...EVENT_TEMPLATES].sort(() => 0.5 - Math.random());
    const selected = shuffled.slice(0, numEvents);

    const dateStr = date.toISOString().split('T')[0];

    selected.forEach(template => {
        const values = generateValues(template);
        const time = getRandomTime();

        // Determine isUpcoming based on current time vs event time
        // Since we are running on server, we simplify:
        // If date is today, check time. If date is future, all upcoming.
        // If date is past, all completed.

        // For simplicity in this demo, we can randomise completion status unless it's strictly future

        dayEvents.push({
            id: randomUUID(),
            time,
            date: dateStr,
            country: template.country,
            countryCode: template.countryCode,
            event: template.event,
            impact: template.impact,
            category: template.category,
            actual: values.actual,
            forecast: values.forecast,
            previous: values.previous,
            // We'll let the frontend determine isUpcoming based on local time comparison
            // or we send a flag here
            isUpcoming: true,
            simulated: true,
            dataSource: 'GENERATED_TEMPLATE'
        });
    });

    return dayEvents;
};

const getEconomicCalendar = async () => {
    const events = [];
    const today = new Date();

    // Generate for yesterday, today, and tomorrow
    for (let i = -1; i <= 2; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        events.push(...generateCalendarForDate(d));
    }

    // Adjust 'isUpcoming' and 'actual' based on simulated time
    const now = new Date();
    const currentHour = now.getHours();

    return events.map(e => {
        const eventDate = new Date(e.date);
        const [h, m] = e.time.split(':').map(Number);

        let isPast = false;
        if (eventDate < new Date(today.setHours(0, 0, 0, 0))) {
            isPast = true;
        } else if (eventDate.getDate() === now.getDate()) {
            if (h < currentHour) isPast = true;
        }

        if (isPast) {
            return { ...e, isUpcoming: false };
        } else {
            // Future events shouldn't have 'actual' yet
            const { actual, ...rest } = e;
            return { ...rest, isUpcoming: true };
        }
    });
};

module.exports = { getEconomicCalendar };
