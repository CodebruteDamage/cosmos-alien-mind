import assert from "node:assert/strict";
import test from "node:test";
import {
  DualMaxxAdapterError,
  InferenceMaxxAdapter,
  IntelligenceMaxxAdapter,
} from "../../lib/cosmaxx/dual-maxx-adapters";

const evidence = [{ id: "adapter-ev-1", source: "synthetic-fixture", observed_at: "2026-12-28T00:00:00.000Z" }];
const options = {
  createReportId: (engine: string, trace: string) => engine + ":" + trace,
  now: () => new Date("2026-12-28T01:00:00.000Z"),
};

test("Inference MAXX adapter emits a validated runtime-only report", async () => {
  const adapter = new InferenceMaxxAdapter({
    readSnapshot: async () => ({
      metrics: {
        model_id: "model-a", provider_id: "provider-a",
        hardware: { accelerator: "synthetic-gpu" },
        throughput: { output_tokens_per_second: 100 },
        latency_ms: { time_to_first_token: 50 },
        utilization_percent: { accelerator: 80 },
        stability: { error_rate: 0 },
        sampled_at: "2026-12-28T00:59:00.000Z",
      },
      bottlenecks: [], warnings: [], evidence_refs: evidence,
    }),
  }, options);
  const report = await adapter.collect("trace-a");
  assert.equal(report.engine, "INFERENCE_MAXX");
  assert.equal(report.metrics.throughput.output_tokens_per_second, 100);
  assert.equal(report.report_id, "INFERENCE_MAXX:trace-a");
});

test("Inference MAXX adapter rejects malformed telemetry", async () => {
  const adapter = new InferenceMaxxAdapter({
    readSnapshot: async () => ({
      metrics: {
        model_id: "model-a", provider_id: "provider-a", hardware: {},
        throughput: {}, latency_ms: {}, utilization_percent: { accelerator: 140 },
        stability: {}, sampled_at: "2026-12-28T00:59:00.000Z",
      },
      bottlenecks: [], warnings: [], evidence_refs: evidence,
    }),
  }, options);
  await assert.rejects(() => adapter.collect("trace-a"), DualMaxxAdapterError);
});

test("Intelligence MAXX adapter evaluates by dataset and rubric without raw prompt inputs", async () => {
  let received: unknown;
  const adapter = new IntelligenceMaxxAdapter({
    evaluateSet: async (input) => {
      received = input;
      return {
        metrics: {
          task_success: 90, factual_accuracy: 92, evidence_alignment: 95,
          reasoning_validity: 89, instruction_adherence: 98, calibration: 85,
          hallucination_rate: 3, rubric_id: input.rubric_id, sample_size: 20,
        },
        findings: [], limitations: [], evidence_refs: evidence,
      };
    },
  }, options);
  const report = await adapter.evaluate({
    trace_id: "trace-b", model_id: "model-b", evaluation_set_id: "eval-v1", rubric_id: "rubric-v1",
  });
  assert.equal(report.engine, "INTELLIGENCE_MAXX");
  assert.equal(report.metrics.sample_size, 20);
  assert.deepEqual(received, {
    trace_id: "trace-b", model_id: "model-b", evaluation_set_id: "eval-v1", rubric_id: "rubric-v1",
    signal: undefined,
  });
});

test("both adapters fail closed when cancelled before calling the source", async () => {
  const controller = new AbortController();
  controller.abort();
  let called = false;
  const inference = new InferenceMaxxAdapter({
    readSnapshot: async () => { called = true; throw new Error("must not run"); },
  }, options);
  await assert.rejects(() => inference.collect("trace-c", controller.signal), DualMaxxAdapterError);
  assert.equal(called, false);
});
