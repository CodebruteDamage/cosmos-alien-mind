import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, arch, platform, release } from "node:os";
import { performance } from "node:perf_hooks";
import { evaluateAttention, type AttentionSignal } from "../lib/cosmos/attention-engine";

const BATCH_SIZES = [1, 50, 100, 200, 500] as const;
const SAMPLE_COUNT = 31;
const WARMUP_ITERATIONS = 100;

type BenchmarkResult = {
  batchSize: number;
  sampleCount: number;
  iterationsPerSample: number;
  latencyMs: { min: number; p50: number; p95: number; p99: number; max: number; mean: number };
  throughput: { signalsPerSecond: number; evaluationsPerSecond: number };
  heapUsedDeltaBytes: number;
};

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const interpolated = sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
  return Number(interpolated.toFixed(4));
}

function createSignals(count: number): AttentionSignal[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `bench-${count}-${index}`,
    title: `Synthetic benchmark signal ${index}`,
    dedupeKey: `bench-${count}-${index}`,
    relevance: (index * 17) % 101,
    urgency: (index * 29) % 101,
    impact: (index * 37) % 101,
    risk: (["low", "moderate", "high", "critical"] as const)[index % 4],
    confidence: ((index * 13) % 100) / 100,
    sourceStatus: (["healthy", "degraded", "unavailable"] as const)[index % 3],
    observedAt: "2026-12-26T00:00:00.000Z",
    contextRefs: [`benchmark://context/${index}`],
    evidenceRefs: [`benchmark://evidence/${index}`],
  }));
}

function iterationsFor(batchSize: number): number {
  if (batchSize <= 1) return 2000;
  if (batchSize <= 50) return 800;
  if (batchSize <= 100) return 500;
  if (batchSize <= 200) return 300;
  return 150;
}

function runBatch(batchSize: number): BenchmarkResult {
  const signals = createSignals(batchSize);
  const iterations = iterationsFor(batchSize);
  const input = { signals };

  for (let i = 0; i < WARMUP_ITERATIONS; i++) {
    evaluateAttention(input, { now: "2026-12-26T00:00:00.000Z" });
  }

  const samples: number[] = [];
  const heapBefore = process.memoryUsage().heapUsed;
  let totalEvaluations = 0;

  for (let sample = 0; sample < SAMPLE_COUNT; sample++) {
    const start = performance.now();
    for (let iteration = 0; iteration < iterations; iteration++) {
      evaluateAttention(input, { now: "2026-12-26T00:00:00.000Z" });
    }
    const elapsed = performance.now() - start;
    samples.push(elapsed / iterations);
    totalEvaluations += iterations;
  }

  const heapAfter = process.memoryUsage().heapUsed;
  const sorted = [...samples].sort((a, b) => a - b);
  const totalElapsedMs = samples.reduce((sum, value) => sum + value, 0) * iterations;
  const totalSignals = totalEvaluations * batchSize;
  const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;

  return {
    batchSize,
    sampleCount: SAMPLE_COUNT,
    iterationsPerSample: iterations,
    latencyMs: {
      min: Number(sorted[0].toFixed(4)),
      p50: percentile(sorted, 0.50),
      p95: percentile(sorted, 0.95),
      p99: percentile(sorted, 0.99),
      max: Number(sorted[sorted.length - 1].toFixed(4)),
      mean: Number(mean.toFixed(4)),
    },
    throughput: {
      signalsPerSecond: Number((totalSignals / (totalElapsedMs / 1000)).toFixed(2)),
      evaluationsPerSecond: Number((totalEvaluations / (totalElapsedMs / 1000)).toFixed(2)),
    },
    // Informational only: this delta is affected by GC and includes process-level allocations.
    heapUsedDeltaBytes: heapAfter - heapBefore,
  };
}

const results = BATCH_SIZES.map(runBatch);
const report = {
  schema: "cosmos.attention-benchmark.v1",
  generatedAt: new Date().toISOString(),
  commit: process.env.GITHUB_SHA ?? "local-uncommitted",
  environment: {
    node: process.version,
    platform: platform(),
    release: release(),
    architecture: arch(),
    cpu: cpus()[0]?.model ?? "unknown",
    logicalCpuCount: cpus().length,
  },
  methodology: {
    batchSizes: BATCH_SIZES,
    sampleCount: SAMPLE_COUNT,
    warmupIterations: WARMUP_ITERATIONS,
    latencyUnit: "milliseconds per evaluation",
    throughputUnit: "signals or evaluations per second",
    note: "Synthetic deterministic inputs; single-process sequential microbenchmark. Heap delta is informational and GC-sensitive. Not a production load test.",
  },
  results,
};

const outputArg = process.argv.find((arg) => arg.startsWith("--output="));
if (outputArg) {
  const outputPath = outputArg.slice("--output=".length);
  mkdirSync(outputPath.slice(0, Math.max(0, outputPath.lastIndexOf("/"))) || ".", { recursive: true });
  writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n", "utf8");
}

console.log(JSON.stringify(report, null, 2));
