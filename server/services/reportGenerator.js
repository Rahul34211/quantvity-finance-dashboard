// Evidence-based company research summary.
// Missing metrics are displayed as unavailable and are excluded from scoring.
function scoreMetric(value, thresholds, inverse = false) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
    const n = Number(value);
    if (!inverse) {
        if (n >= thresholds[4]) return 10;
        if (n >= thresholds[3]) return 8;
        if (n >= thresholds[2]) return 6;
        if (n >= thresholds[1]) return 4;
        return 2;
    }
    if (n <= thresholds[4]) return 10;
    if (n <= thresholds[3]) return 8;
    if (n <= thresholds[2]) return 6;
    if (n <= thresholds[1]) return 4;
    return 2;
}

function generateDeepReport(metrics = {}, marketData = {}) {
    const r = metrics.ratios || {};
    const quarters = Array.isArray(metrics.quarters) ? metrics.quarters : [];
    const symbol = metrics.symbol || marketData.symbol || 'STOCK';

    const read = key => {
        const value = r[key];
        return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)) ? Number(value) : null;
    };
    const first = (...keys) => {
        for (const key of keys) {
            const value = read(key);
            if (value !== null) return value;
        }
        return null;
    };
    const metricRows = [
        { id: 1, key: 'profitGrowth', name: 'Profit Growth (5Y/10Y)', value: first('profitCAGR5Y', 'profitCAGR10Y'), unit: '%', threshold: '>15%', thresholds: [0, 5, 10, 15, 20] },
        { id: 2, key: 'opm', name: 'Operating Profit Margin', value: read('opm'), unit: '%', threshold: '>18%', thresholds: [5, 10, 15, 20, 25] },
        { id: 3, key: 'debtToEquity', name: 'Debt to Equity', value: read('debtToEquity'), unit: 'x', threshold: '<0.5x', thresholds: [2, 1.5, 1, 0.5, 0.1], inverse: true },
        { id: 4, key: 'interestCoverage', name: 'Interest Coverage', value: read('interestCoverage'), unit: 'x', threshold: '>4x', thresholds: [1, 2, 3, 5, 10] },
        { id: 5, key: 'roe', name: 'Return on Equity', value: read('roe'), unit: '%', threshold: '>20%', thresholds: [5, 10, 15, 20, 25] },
        { id: 6, key: 'currentRatio', name: 'Current Ratio', value: read('currentRatio'), unit: 'x', threshold: '>1.5x', thresholds: [0.5, 1, 1.2, 1.5, 2] },
        { id: 7, key: 'peVsIndustry', name: 'P/E vs Industry', value: read('peRatio') !== null && read('industryPE') !== null && read('industryPE') > 0 ? ((read('peRatio') - read('industryPE')) / read('industryPE')) * 100 : null, unit: '%', threshold: 'Below industry', rawValue: read('peRatio'), thresholds: [50, 20, 0, -20, -50], inverse: true },
        { id: 8, key: 'peg', name: 'PEG Ratio (approx.)', value: read('peRatio') !== null && first('profitCAGR5Y', 'profitCAGR10Y') > 0 ? read('peRatio') / first('profitCAGR5Y', 'profitCAGR10Y') : null, unit: 'x', threshold: '<1.2x', thresholds: [3, 2, 1.5, 1, 0.5], inverse: true },
        { id: 9, key: 'priceToBook', name: 'Price to Book', value: read('priceToBook'), unit: 'x', threshold: '<3x', thresholds: [10, 5, 3, 2, 1], inverse: true },
        { id: 10, key: 'marginOfSafety', name: 'DCF Intrinsic Value / Margin of Safety', value: null, unit: '', threshold: 'DCF not implemented' },
        { id: 11, key: 'dividendYield', name: 'Dividend Yield', value: read('dividendYield'), unit: '%', threshold: '>1%', thresholds: [0, 0.5, 1, 2, 4] },
        { id: 12, key: 'roce', name: 'Return on Capital Employed', value: read('roce'), unit: '%', threshold: '>22%', thresholds: [5, 10, 15, 20, 25] },
        { id: 13, key: 'promoterPledge', name: 'Promoter Pledging', value: read('pledgedPercent'), unit: '%', threshold: '0%', thresholds: [50, 20, 10, 5, 0], inverse: true },
        { id: 14, key: 'promoterHolding', name: 'Promoter Holding', value: read('promoterHolding'), unit: '%', threshold: '>50%', thresholds: [20, 35, 45, 50, 65] },
        { id: 15, key: 'week52Momentum', name: 'Distance from 52-Week High', value: read('week52High') !== null && Number(marketData.price) > 0 ? ((Number(marketData.price) - read('week52High')) / read('week52High')) * 100 : null, unit: '%', threshold: 'Near/above high', thresholds: [-40, -30, -20, -10, -5] }
    ];

    const parameters = [
        ...metricRows.map(row => ({
            id: row.id,
            name: row.name,
            score: row.thresholds && row.value !== null ? scoreMetric(row.value, row.thresholds, Boolean(row.inverse)) : null,
            value: row.value === null ? 'N/A' : `${row.value.toFixed(2)}${row.unit}`,
            threshold: row.threshold
        })),
        ...[
            'Cash Flow Consistency', 'Market Leadership', 'Competitive Moat', 'Asset Turnover',
            'Switching Costs', 'Capital Allocation', 'Governance Assessment', 'FII/DII Interest',
            'Relative Strength vs Benchmark', 'Volume Accumulation'
        ].map((name, index) => ({
            id: index + 16, name, score: null, value: 'N/A',
            threshold: 'Verified source not connected'
        }))
    ];

    const categories = {
        financialHealth: { ids: [1, 2, 3, 4, 5, 6], weight: '30%' },
        valuation: { ids: [7, 8, 9, 10, 11], weight: '20%' },
        businessQuality: { ids: [2, 12], weight: '25%' },
        management: { ids: [13, 14], weight: '15%' },
        technicals: { ids: [15], weight: '10%' }
    };

    const categoryScores = {};
    for (const [key, category] of Object.entries(categories)) {
        const available = parameters.filter(p => category.ids.includes(p.id) && p.score !== null);
        categoryScores[key] = {
            score: available.length ? (available.reduce((sum, p) => sum + p.score, 0) / available.length).toFixed(1) : 'N/A',
            weight: category.weight,
            availableMetrics: available.length,
            totalMetrics: category.ids.length
        };
    }

    const availableScores = parameters.filter(p => p.score !== null);
    const overallScore = availableScores.length >= 8
        ? (availableScores.reduce((sum, p) => sum + p.score, 0) / availableScores.length)
        : null;
    let verdict = 'INSUFFICIENT DATA';
    if (overallScore !== null) {
        if (overallScore >= 8) verdict = 'STRONG BUY';
        else if (overallScore >= 6.5) verdict = 'BUY';
        else if (overallScore <= 3.5) verdict = 'SELL';
        else verdict = 'HOLD';
    }

    const strengths = parameters.filter(p => p.score !== null && p.score >= 8).map(p => p.name).slice(0, 5);
    const weaknesses = parameters.filter(p => p.score !== null && p.score <= 4).map(p => p.name).slice(0, 5);
    const unavailable = parameters.filter(p => p.score === null).map(p => p.name);

    const validQuarterCount = quarters.filter(q =>
        q && Number.isFinite(Number(q.revenue)) && Number.isFinite(Number(q.netProfit))
    ).length;

    return {
        company: symbol,
        score: overallScore === null ? 'N/A' : overallScore.toFixed(1),
        verdict,
        targetPrice: 'N/A',
        dataStatus: overallScore === null ? 'INSUFFICIENT_DATA' : 'PARTIAL_SCREENING_METRICS',
        availableParameters: availableScores.length,
        totalParameters: parameters.length,
        source: metrics.source || 'UNKNOWN',
        fetchedAt: metrics.fetchedAt || null,
        warning: 'This is a rule-based screening summary, not a discounted-cash-flow valuation, price forecast, or probability of profit.',
        categories: categoryScores,
        swot: {
            strengths,
            weaknesses,
            opportunities: [],
            threats: []
        },
        parameters,
        redFlags: read('pledgedPercent') !== null && read('pledgedPercent') > 10
            ? ['Promoter pledging exceeds 10%; verify against the latest filing.']
            : [],
        quarterlyDataPoints: validQuarterCount,
        unavailableMetrics: unavailable
    };
}

module.exports = { generateDeepReport };
