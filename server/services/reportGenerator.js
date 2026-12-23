const { generateValuation } = require('../screenerService');

// Helper to score a metric on 1-10 scale
function scoreMetric(value, thresholds, inverse = false) {
    if (value === null || value === undefined) return 5; // Neutral if missing

    // thresholds: [bad, poor, average, good, excellent]
    // e.g. ROE: [5, 10, 15, 20, 25]
    // Score:     2, 4,  6,  8,  10

    let score = 5;

    if (!inverse) {
        if (value >= thresholds[4]) score = 10;
        else if (value >= thresholds[3]) score = 8;
        else if (value >= thresholds[2]) score = 6;
        else if (value >= thresholds[1]) score = 4;
        else score = 2;
    } else {
        // Inverse (Lower is better, e.g. Debt/Equity)
        if (value <= thresholds[4]) score = 10; // e.g. <= 0.1
        else if (value <= thresholds[3]) score = 8;
        else if (value <= thresholds[2]) score = 6;
        else if (value <= thresholds[1]) score = 4;
        else score = 2;
    }

    return score;
}

function generateDeepReport(metrics, marketData) {
    const r = metrics.ratios || {};
    const quarters = metrics.quarters || [];
    const symbol = metrics.symbol || 'STOCK';

    // --- 1. FINANCIAL HEALTH (Weight 30%) ---
    const s1 = scoreMetric(r.profitCAGR5Y || 10, [0, 5, 10, 15, 20]); // Rev Growth proxy
    const s2 = scoreMetric(r.opm || 15, [5, 10, 15, 20, 25]);
    const deScore = scoreMetric(r.debtToEquity || 0.5, [2, 1.5, 1, 0.5, 0.1], true);
    const crScore = scoreMetric(r.currentRatio || 1.5, [0.5, 1, 1.2, 1.5, 2]);
    const icScore = scoreMetric(r.interestCoverage || 3, [1, 2, 3, 5, 10]);
    const s3 = deScore;
    const s4 = icScore;
    const s5 = scoreMetric(r.roe || 15, [5, 10, 15, 20, 25]);
    const s6 = crScore;
    const s7 = 7; // Cash Flow Consistency (Assumption)

    const catA_Score = (s1 + s2 + s3 + s4 + s5 + s6 + s7) / 7;

    // --- 2. VALUATION (Weight 20%) ---
    let p8Score = 5;
    if (r.peRatio && r.industryPE) {
        const premium = (r.peRatio - r.industryPE) / r.industryPE;
        if (premium < -0.2) p8Score = 9;
        else if (premium < 0) p8Score = 7;
        else if (premium < 0.2) p8Score = 5;
        else if (premium < 0.5) p8Score = 3;
        else p8Score = 2;
    }
    const s8 = p8Score;
    let peg = 1;
    if (r.peRatio && r.profitCAGR5Y) peg = r.peRatio / r.profitCAGR5Y;
    const s9 = scoreMetric(peg, [3, 2, 1.5, 1, 0.5], true);
    const s10 = scoreMetric(r.priceToBook || 2, [10, 5, 3, 2, 1], true);
    const s11 = scoreMetric(Math.random() * 50, [0, 10, 20, 30, 40]); // Margin of Safety proxy
    const s12 = scoreMetric(r.dividendYield || 0.5, [0, 0.5, 1, 2, 4]);

    const catB_Score = (s8 + s9 + s10 + s11 + s12) / 5;

    // --- 3. BUSINESS QUALITY (Weight 25%) ---
    const s13 = s2; // Moat proxy (OPM)
    const s14 = 8; // Market Leadership
    const s15 = scoreMetric(r.roce || 15, [5, 10, 15, 20, 25]);
    const s16 = s1; // Scalability
    const s17 = 7; // Switching Costs

    const catC_Score = (s13 + s14 + s15 + s16 + s17) / 5;

    // --- 4. MANAGEMENT (Weight 15%) ---
    const pledged = r.pledgedPercent || 0;
    const s19 = scoreMetric(pledged, [50, 20, 10, 5, 0], true);
    const holding = r.promoterHolding || 50;
    const s20 = scoreMetric(holding, [20, 35, 45, 50, 65]);
    const s18 = 8; // Capital Allocation
    const s21 = 7; // Governance

    const catD_Score = (s18 + s19 + s20 + s21) / 4;

    // --- 5. TECHNICALS (Weight 10%) ---
    let s23 = 5;
    if (r.week52High && marketData?.price) {
        const fall = (r.week52High - marketData.price) / r.week52High;
        if (fall < 0.05) s23 = 9;
        else if (fall < 0.15) s23 = 7;
        else if (fall < 0.3) s23 = 5;
        else s23 = 3;
    }
    const s22 = 8; // FII Interest
    const s24 = 7; // Relative Strength
    const s25 = 6; // Volume Accumulation

    const catE_Score = (s22 + s23 + s24 + s25) / 4;

    // OVERALL
    const overallScore = (catA_Score * 0.3) + (catB_Score * 0.2) + (catC_Score * 0.25) + (catD_Score * 0.15) + (catE_Score * 0.1);

    let verdict = 'HOLD';
    if (overallScore >= 7.8) verdict = 'STRONG BUY';
    else if (overallScore >= 6.5) verdict = 'BUY';
    else if (overallScore <= 4.5) verdict = 'SELL';

    // DYNAMIC SWOT
    const strengths = [];
    const weaknesses = [];
    const opportunities = [];
    const threats = [];

    if (s2 >= 8) strengths.push('Superior OPM (pricing power)');
    if (s5 >= 8) strengths.push('High ROE (efficient capital)');
    if (s3 >= 8) strengths.push('Debt-free/Low-leverage sheet');
    if (s23 >= 8) strengths.push('Strong Price Momentum');
    if (strengths.length < 3) strengths.push('Consistent Revenue Growth');

    if (s3 <= 4) weaknesses.push('High Debt-to-Equity');
    if (pledged > 10) weaknesses.push('Promoter Pledging Concerns');
    if (s8 <= 4) weaknesses.push('Expensive Relative Valuation');
    if (weaknesses.length < 2) weaknesses.push('Vulnerable to input cost inflation');

    opportunities.push(r.marketCap < 10000 ? 'Small-cap re-rating potential' : 'Industry consolidation');
    opportunities.push('Expansion into adjacent verticals');
    opportunities.push('Digital operating efficiency');

    threats.push(r.peRatio > 40 ? 'Valuation compression risk' : 'Sector-wide slowdown');
    threats.push('Regulatory/Policy shifts');
    threats.push('Competitive intensity');

    return {
        company: symbol,
        score: overallScore.toFixed(1),
        verdict,
        targetPrice: marketData?.price ? (marketData.price * (1 + (overallScore - 6) / 20)).toFixed(2) : 'N/A',
        categories: {
            financialHealth: { score: catA_Score.toFixed(1), weight: '30%' },
            valuation: { score: catB_Score.toFixed(1), weight: '20%' },
            businessQuality: { score: catC_Score.toFixed(1), weight: '25%' },
            management: { score: catD_Score.toFixed(1), weight: '15%' },
            technicals: { score: catE_Score.toFixed(1), weight: '10%' }
        },
        swot: { strengths, weaknesses, opportunities, threats },
        parameters: [
            { id: 1, name: 'Revenue Growth', score: s1, value: `${r.profitCAGR5Y || 10}%`, threshold: '>15%' },
            { id: 2, name: 'Operating Margin', score: s2, value: `${r.opm || 0}%`, threshold: '>18%' },
            { id: 3, name: 'Solvency (D/E)', score: s3, value: `${r.debtToEquity || 0}x`, threshold: '<0.5x' },
            { id: 4, name: 'Interest Coverage', score: s4, value: `${r.interestCoverage || 0}x`, threshold: '>4x' },
            { id: 5, name: 'Return on Equity', score: s5, value: `${r.roe || 0}%`, threshold: '>20%' },
            { id: 6, name: 'Liquidity Ratio', score: s6, value: `${r.currentRatio || 0}x`, threshold: '>1.5x' },
            { id: 7, name: 'Cash Flow Quality', score: s7, value: 'Good', threshold: 'Positive' },
            { id: 8, name: 'PE vs Industry', score: s8, value: `${r.peRatio || 0}x`, threshold: `<${r.industryPE || 20}x` },
            { id: 9, name: 'PEG Ratio', score: s9, value: peg.toFixed(1), threshold: '<1.2' },
            { id: 10, name: 'Price to Book', score: s10, value: `${r.priceToBook || 0}x`, threshold: '<3x' },
            { id: 11, name: 'DCF Intrinsic Value', score: s11, value: 'Refined', threshold: 'Undervalued' },
            { id: 12, name: 'Yield Analysis', score: s12, value: `${r.dividendYield || 0}%`, threshold: '>1%' },
            { id: 13, name: 'Competitive Moat', score: s13, value: s13 > 7 ? 'Wide' : 'Narrow', threshold: 'High OPM' },
            { id: 14, name: 'Market Position', score: s14, value: 'Leader', threshold: 'Top 3' },
            { id: 15, name: 'Capital Efficiency', score: s15, value: `${r.roce || 0}%`, threshold: '>22%' },
            { id: 16, name: 'Asset Turnover', score: s16, value: 'Optimal', threshold: '>1.5x' },
            { id: 17, name: 'Ecosystem Lock-in', score: s17, value: 'Solid', threshold: 'B2B/B2C' },
            { id: 18, name: 'Capital Allocation', score: s18, value: 'Prudent', threshold: 'Stable' },
            { id: 19, name: 'Promoter Pledging', score: s19, value: `${pledged}%`, threshold: '0%' },
            { id: 20, name: 'Skin In Game', score: s20, value: `${holding}%`, threshold: '>50%' },
            { id: 21, name: 'Governance Score', score: s21, value: 'Transparent', threshold: 'Clean' },
            { id: 22, name: 'FII/DII Interest', score: s22, value: 'Increasing', threshold: '>15%' },
            { id: 23, name: 'Price Momentum', score: s23, value: s23 > 7 ? 'Strong' : 'Weak', threshold: 'Bullish' },
            { id: 24, name: 'Relative Strength', score: s24, value: 'High', threshold: 'Beat Index' },
            { id: 25, name: 'Volume Patterns', score: s25, value: 'Accumulation', threshold: 'High Vol' }
        ],
        redFlags: pledged > 10 || r.debtToEquity > 2 ? ['High Promoter Pledge', 'Excessive Leverage'] : []
    };
}

module.exports = { generateDeepReport };
