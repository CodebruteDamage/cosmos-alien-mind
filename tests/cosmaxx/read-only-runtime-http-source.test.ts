import assert from "node:assert/strict";
import test from "node:test";
import {
  ReadOnlyRuntimeHttpSource,
  RuntimeTelemetrySourceError,
} from "../../lib/cosmaxx/read-only-runtime-http-source";

const now = new Date("2026-12-28T10:00:00.000Z");
const snapshot = {
  metrics: {
    model_id: "fixture-model",
    provider_id: "fixture-runtime",
    hardware: {},
    throughput: { output_tokens_per_second: 12 },
    latency_ms: {},
    utilization_percent: {},
    stability: {},
    sampled_at: "2026-12-28T09:59:30.000Z",
  },
  bottlenecks: [],
  warnings: [],
  evidence_refs: [{
    id: "fixture-1",
    source: "redacted-runtime-fixture",
    observed_at: "2026-12-28T09:59:30.000Z",
  }],
};

function makeSource(fetchImpl: typeof fetch, overrides: Record<string, unknown> = {}) {
  return new ReadOnlyRuntimeHttpSource({
    endpoint: "http://127.0.0.1:1234/metrics",
    allowedOrigins: ["http://127.0.0.1:1234"],
    fetchImpl,
    now: () => now,
    mapResponse: () => snapshot,
    ...overrides,
  });
}

test("read-only source issues exactly one GET to the explicit allowlisted endpoint", async () => {
  let requestedUrl = "";
  let method = "";
  const source = makeSource(async (input, init) => {
    requestedUrl = String(input);
    method = String(init?.method);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  });
  const result = await source.readSnapshot({ trace_id: "trace-1" });
  assert.equal(requestedUrl, "http://127.0.0.1:1234/metrics");
  assert.equal(method, "GET");
  assert.equal(result.metrics.model_id, "fixture-model");
});

test("rejects an endpoint whose origin is not explicitly allowlisted", () => {
  assert.throws(() => new ReadOnlyRuntimeHttpSource({
    endpoint: "http://127.0.0.1:9999/metrics",
    allowedOrigins: ["http://127.0.0.1:1234"],
    mapResponse: () => snapshot,
  }), RuntimeTelemetrySourceError);
});

test("rejects non-loopback HTTP and URL-embedded credentials", () => {
  assert.throws(() => new ReadOnlyRuntimeHttpSource({
    endpoint: "http://runtime.example/metrics",
    allowedOrigins: ["http://runtime.example"],
    mapResponse: () => snapshot,
  }), RuntimeTelemetrySourceError);
  assert.throws(() => new ReadOnlyRuntimeHttpSource({
    endpoint: "http://user:secret@127.0.0.1:1234/metrics",
    allowedOrigins: ["http://127.0.0.1:1234"],
    mapResponse: () => snapshot,
  }), RuntimeTelemetrySourceError);
});

test("rejects failed HTTP responses", async () => {
  const source = makeSource(async () => new Response("unavailable", { status: 503 }));
  await assert.rejects(() => source.readSnapshot({ trace_id: "trace-2" }), RuntimeTelemetrySourceError);
});

test("rejects stale telemetry rather than fabricating freshness", async () => {
  const source = makeSource(async () => new Response("{}", { status: 200 }), {
    maxSnapshotAgeMs: 1_000,
    mapResponse: () => ({
      ...snapshot,
      metrics: { ...snapshot.metrics, sampled_at: "2026-12-28T09:00:00.000Z" },
    }),
  });
  await assert.rejects(() => source.readSnapshot({ trace_id: "trace-3" }), /stale/);
});

test("rejects redirects through fetch redirect policy", async () => {
  let redirectPolicy = "";
  const source = makeSource(async (_input, init) => {
    redirectPolicy = String(init?.redirect);
    throw new TypeError("redirect rejected");
  });
  await assert.rejects(() => source.readSnapshot({ trace_id: "trace-4" }), RuntimeTelemetrySourceError);
  assert.equal(redirectPolicy, "error");
});

test("does not call the source when already cancelled", async () => {
  let called = false;
  const source = makeSource(async () => {
    called = true;
    return new Response("{}", { status: 200 });
  });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(() => source.readSnapshot({ trace_id: "trace-5", signal: controller.signal }), /cancelled/);
  assert.equal(called, false);
});


test("aborts a request when the configured timeout elapses", async () => {
  let observedAbort = false;
  const source = makeSource((_input, init) => new Promise((_resolve, reject) => {
    const signal = init?.signal as AbortSignal;
    signal.addEventListener("abort", () => {
      observedAbort = true;
      reject(new DOMException("Aborted", "AbortError"));
    }, { once: true });
  }), { timeoutMs: 10 });
  await assert.rejects(() => source.readSnapshot({ trace_id: "trace-timeout" }), /timed out or was cancelled/);
  assert.equal(observedAbort, true);
});

test("rejects future-dated telemetry", async () => {
  const source = makeSource(async () => new Response("{}", { status: 200 }), {
    mapResponse: () => ({
      ...snapshot,
      metrics: { ...snapshot.metrics, sampled_at: "2026-12-28T10:00:01.000Z" },
    }),
  });
  await assert.rejects(() => source.readSnapshot({ trace_id: "trace-future" }), /stale or has an invalid timestamp/);
});

test("rejects malformed mapper output", async () => {
  const source = makeSource(async () => new Response("{}", { status: 200 }), {
    mapResponse: () => ({ metrics: null } as never),
  });
  await assert.rejects(() => source.readSnapshot({ trace_id: "trace-malformed" }), /incomplete telemetry snapshot/);
});
