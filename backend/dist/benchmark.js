"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const uuid_1 = require("uuid");
const ARGS = process.argv.slice(2);
const MODE_HTTP = ARGS.includes('--http');
const N = parseInt(ARGS[ARGS.indexOf('--n') + 1] || '10000');
const CONCURRENCY = parseInt(ARGS[ARGS.indexOf('--concurrency') + 1] || '200');
const SYMBOL = 'BTC-USD';
const API = 'http://localhost:3001';
const PRICES = Array.from({ length: 20 }, (_, i) => 49000 + i * 100);
async function runInMemory() {
    const { NestFactory } = await Promise.resolve().then(() => require('@nestjs/core'));
    const { AppModule } = await Promise.resolve().then(() => require('./app.module'));
    const { MatchingEngineService } = await Promise.resolve().then(() => require('./engine/matching-engine.service'));
    const { OrderSide, OrderType, OrderStatus } = await Promise.resolve().then(() => require('./engine/types'));
    const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
    const engine = app.get(MatchingEngineService);
    console.log(`\nIn-memory benchmark: ${N} orders on ${SYMBOL}\n`);
    const latencies = [];
    const start = Date.now();
    for (let i = 0; i < N; i++) {
        const side = i % 2 === 0 ? OrderSide.BUY : OrderSide.SELL;
        const price = PRICES[Math.floor(Math.random() * PRICES.length)];
        const t0 = Date.now();
        await engine.submitOrder({
            id: (0, uuid_1.v4)(),
            clientOrderId: (0, uuid_1.v4)(),
            symbol: SYMBOL,
            side,
            type: OrderType.LIMIT,
            price,
            quantity: Math.floor(Math.random() * 10) + 1,
            filledQuantity: 0,
            remainingQuantity: Math.floor(Math.random() * 10) + 1,
            status: OrderStatus.PENDING,
            timestamp: Date.now(),
            sequence: i + 1,
        });
        latencies.push(Date.now() - t0);
    }
    printResults('In-Memory (no I/O)', N, latencies, Date.now() - start, 0);
    await app.close();
}
async function runHttp() {
    console.log(`\nHTTP concurrent benchmark: ${N} orders, concurrency=${CONCURRENCY}\n`);
    const latencies = [];
    let errors = 0;
    const start = Date.now();
    for (let i = 0; i < N; i += CONCURRENCY) {
        const batchSize = Math.min(CONCURRENCY, N - i);
        const batch = Array.from({ length: batchSize }, (_, j) => {
            const side = (i + j) % 2 === 0 ? 'BUY' : 'SELL';
            const price = PRICES[Math.floor(Math.random() * PRICES.length)];
            return sendOrder(side, price, Math.floor(Math.random() * 10) + 1);
        });
        const results = await Promise.allSettled(batch);
        for (const r of results) {
            if (r.status === 'fulfilled' && r.value !== null) {
                latencies.push(r.value);
            }
            else {
                errors++;
            }
        }
    }
    printResults('HTTP Concurrent', N, latencies, Date.now() - start, errors);
}
async function sendOrder(side, price, qty) {
    const t0 = Date.now();
    try {
        const res = await fetch(`${API}/api/v1/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                clientOrderId: (0, uuid_1.v4)(),
                symbol: SYMBOL,
                side,
                type: 'LIMIT',
                price,
                quantity: qty,
            }),
        });
        if (!res.ok)
            return null;
        return Date.now() - t0;
    }
    catch {
        return null;
    }
}
function printResults(label, total, latencies, elapsedMs, errors) {
    latencies.sort((a, b) => a - b);
    const elapsed = elapsedMs / 1000;
    const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
    const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
    const p99 = latencies[Math.floor(latencies.length * 0.99)] ?? 0;
    const avg = latencies.length ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0;
    const throughput = total / elapsed;
    console.log(`╔══════════════════════════════════════╗`);
    console.log(`║  BENCHMARK: ${label.padEnd(23)} ║`);
    console.log(`╠══════════════════════════════════════╣`);
    console.log(`║  Total orders : ${String(total).padEnd(20)} ║`);
    console.log(`║  Errors       : ${String(errors).padEnd(20)} ║`);
    console.log(`║  Elapsed      : ${(elapsed.toFixed(2) + 's').padEnd(20)} ║`);
    console.log(`║  Throughput   : ${(throughput.toFixed(0) + ' orders/sec').padEnd(20)} ║`);
    console.log(`║  Avg latency  : ${(avg.toFixed(2) + 'ms').padEnd(20)} ║`);
    console.log(`║  P50 latency  : ${(p50 + 'ms').padEnd(20)} ║`);
    console.log(`║  P95 latency  : ${(p95 + 'ms').padEnd(20)} ║`);
    console.log(`║  P99 latency  : ${(p99 + 'ms').padEnd(20)} ║`);
    console.log(`╠══════════════════════════════════════╣`);
    console.log(`║  [Latency <50ms]  ${p99 <= 50 ? 'PASS ✓' : 'FAIL ✗'} P99=${p99}ms       ║`);
    console.log(`║  [10k orders/sec] ${throughput >= 10000 ? 'PASS ✓' : `${throughput.toFixed(0).padEnd(6)}`} ops/sec      ║`);
    console.log(`╚══════════════════════════════════════╝`);
}
if (MODE_HTTP) {
    runHttp().catch(console.error);
}
else {
    runInMemory().catch(console.error);
}
//# sourceMappingURL=benchmark.js.map