#!/usr/bin/env npx tsx
/**
 * load-test.ts
 * Teste de carga básico para validar performance antes de produção.
 */

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:20128";
const CONCURRENT = parseInt(process.argv[2] ?? "10");
const ITERATIONS = parseInt(process.argv[3] ?? "50");

interface TestResult {
  endpoint: string;
  totalRequests: number;
  successRate: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  maxLatencyMs: number;
  requestsPerSecond: number;
}

async function timedFetch(url: string): Promise<{ ok: boolean; ms: number }> {
  const start = performance.now();
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return { ok: r.ok || r.status === 401 || r.status === 302, ms: performance.now() - start };
  } catch {
    return { ok: false, ms: performance.now() - start };
  }
}

async function runTest(endpoint: string, label: string): Promise<TestResult> {
  const latencies: number[] = [];
  let successes = 0;

  const startTime = performance.now();

  for (let i = 0; i < ITERATIONS; i += CONCURRENT) {
    const batch = Math.min(CONCURRENT, ITERATIONS - i);
    const results = await Promise.all(
      Array.from({ length: batch }, () => timedFetch(`${BASE_URL}${endpoint}`))
    );

    for (const r of results) {
      latencies.push(r.ms);
      if (r.ok) successes++;
    }
  }

  const totalTime = (performance.now() - startTime) / 1000;
  const sorted = [...latencies].sort((a, b) => a - b);
  const p95idx = Math.floor(sorted.length * 0.95);

  return {
    endpoint: label,
    totalRequests: ITERATIONS,
    successRate: (successes / ITERATIONS) * 100,
    avgLatencyMs: latencies.reduce((a, b) => a + b, 0) / latencies.length,
    p95LatencyMs: sorted[p95idx],
    maxLatencyMs: sorted[sorted.length - 1],
    requestsPerSecond: ITERATIONS / totalTime,
  };
}

async function main() {
  console.log(`\n🔥 OmniRoute Load Test`);
  console.log(`   Base URL: ${BASE_URL}`);
  console.log(`   Concurrent: ${CONCURRENT} | Iterations: ${ITERATIONS}\n`);

  const endpoints = [
    ["/api/health", "Health Check"],
    ["/api/auth/status", "Auth Status"],
    ["/login", "Login Page"],
    ["/api/metrics", "Prometheus Metrics"],
  ];

  const results: TestResult[] = [];
  for (const [endpoint, label] of endpoints) {
    process.stdout.write(`  Testing ${label}...`);
    const result = await runTest(endpoint, label);
    results.push(result);
    console.log(` ✓ ${result.avgLatencyMs.toFixed(0)}ms avg | P95 ${result.p95LatencyMs.toFixed(0)}ms`);
  }

  console.log("\n📊 Resultados:\n");
  console.log("  Endpoint              | Req/s   | Avg ms | P95 ms | Max ms | Success%");
  console.log("  ─────────────────────|─────────|────────|────────|────────|─────────");
  for (const r of results) {
    const name = r.endpoint.padEnd(21);
    console.log(
      `  ${name}| ${r.requestsPerSecond.toFixed(1).padStart(7)} | ${r.avgLatencyMs.toFixed(0).padStart(6)} | ${r.p95LatencyMs.toFixed(0).padStart(6)} | ${r.maxLatencyMs.toFixed(0).padStart(6)} | ${r.successRate.toFixed(1).padStart(7)}%`
    );
  }

  const avgSuccess = results.reduce((a, r) => a + r.successRate, 0) / results.length;
  console.log(`\n  Taxa de sucesso média: ${avgSuccess.toFixed(1)}%`);

  if (avgSuccess < 99) {
    console.log("\n  ⚠️  Taxa de sucesso abaixo de 99% — verificar logs antes de produção\n");
    process.exit(1);
  } else {
    console.log("\n  ✅ Performance dentro dos parâmetros para produção\n");
  }
}

main();