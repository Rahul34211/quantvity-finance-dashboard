const axios = require('axios');
const { performance } = require('perf_hooks');

const BASE_URL = 'http://localhost:3001';
const CONCURRENCY = 50; // Simultaneous "users"
const DURATION_MS = 10000; // 10 seconds test
const ENDPOINTS = [
    '/api/stock/RELIANCE'
];

async function runWorker(id, stats) {
    const start = performance.now();
    while (performance.now() - start < DURATION_MS) {
        const endpoint = ENDPOINTS[Math.floor(Math.random() * ENDPOINTS.length)];
        const reqStart = performance.now();
        try {
            await axios.get(`${BASE_URL}${endpoint}`);
            const latency = performance.now() - reqStart;
            stats.requests++;
            stats.latencies.push(latency);
        } catch (e) {
            stats.errors++;
            // console.error(`[Worker ${id}] Error: ${e.message}`);
        }
    }
}

async function startStressTest() {
    console.log(`🔥 Starting Stress Test: ${CONCURRENCY} concurrent users for ${DURATION_MS / 1000}s`);

    const stats = {
        requests: 0,
        errors: 0,
        latencies: []
    };

    const workers = [];
    for (let i = 0; i < CONCURRENCY; i++) {
        workers.push(runWorker(i, stats));
    }

    await Promise.all(workers);

    const totalSeconds = DURATION_MS / 1000;
    const rps = stats.requests / totalSeconds;
    const avgLatency = stats.latencies.reduce((a, b) => a + b, 0) / stats.latencies.length || 0;
    const sortedLatencies = stats.latencies.sort((a, b) => a - b);
    const p95 = sortedLatencies[Math.floor(sortedLatencies.length * 0.95)] || 0;
    const p99 = sortedLatencies[Math.floor(sortedLatencies.length * 0.99)] || 0;

    console.log('\n📊 STRESS TEST RESULTS');
    console.log('-----------------------');
    console.log(`Total Requests:  ${stats.requests}`);
    console.log(`Total Errors:    ${stats.errors} (${((stats.errors / stats.requests) * 100).toFixed(2)}%)`);
    console.log(`Throughput:      ${rps.toFixed(2)} req/sec`);
    console.log(`Avg Latency:     ${avgLatency.toFixed(2)} ms`);
    console.log(`P95 Latency:     ${p95.toFixed(2)} ms`);
    console.log(`P99 Latency:     ${p99.toFixed(2)} ms`);

    if (stats.errors > 0 || p95 > 2000) {
        console.log('\n⚠️  PERFORMANCE ISSUE DETECTED');
    } else {
        console.log('\n✅  PERFORMANCE ACCEPTABLE');
    }
}

startStressTest();
