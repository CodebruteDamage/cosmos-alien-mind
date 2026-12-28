import assert from "node:assert/strict";
import test from "node:test";
import { correlateDualMaxxReports, validateInferenceReport, validateIntelligenceReport } from "../../lib/cosmaxx/dual-maxx-validation";
import { COSMAXX_DUAL_CONTRACT_VERSION, type InferenceMaxxReport, type IntelligenceMaxxReport } from "../../lib/cosmaxx/dual-maxx-contracts";

const evidence = [{ id: "ev-1", source: "synthetic-test", observed_at: "2026-12-28T00:00:00.000Z" }];
function inferenceReport(): InferenceMaxxReport {
  return {
    contract_version: COSMAXX_DUAL_CONTRACT_VERSION, report_id: "inf-1", trace_id: "trace-1",
    engine: "INFERENCE_MAXX", status: "completed",
    metrics: {
      model_id: "model-test", provider_id: "provider-test",
      hardware: { accelerator: "test-gpu", accelerator_memory_used_bytes: 1024 },
      throughput: { output_tokens_per_second: 120 },
      latency_ms: { time_to_first_token: 80, inter_token_median: 10 },
      utilization_percent: { cpu: 20, accelerator: 90, memory: 60 },
      stability: { error_rate: 0, timeout_rate: 0 }, sampled_at: "2026-12-28T00:00:00.000Z",
    },
    bottlenecks: [], warnings: [], evidence_refs: evidence, generated_at: "2026-12-28T00:00:01.000Z",
  };
}
function intelligenceReport(): IntelligenceMaxxReport {
  return {
    contract_version: COSMAXX_DUAL_CONTRACT_VERSION, report_id: "intel-1", trace_id: "trace-1",
    engine: "INTELLIGENCE_MAXX", status: "completed", model_id: "model-test", evaluation_set_id: "eval-1",
    metrics: {
      task_success: 96, factual_accuracy: 94, evidence_alignment: 98, reasoning_validity: 91,
      instruction_adherence: 99, calibration: 88, hallucination_rate: 2, rubric_id: "rubric-v1", sample_size: 100,
    },
    findings: [], limitations: [], evidence_refs: evidence, evaluated_at: "2026-12-28T00:00:02.000Z",
  };
}
test("validates inference runtime report independently", () => assert.equal(validateInferenceReport(inferenceReport()).valid, true));
test("rejects out-of-range utilization without invalidating intelligence report", () => {
  const report = inferenceReport(); report.metrics.utilization_percent.accelerator = 101;
  assert.equal(validateInferenceReport(report).valid, false);
  assert.equal(validateIntelligenceReport(intelligenceReport()).valid, true);
});
test("validates intelligence quality report independently", () => assert.equal(validateIntelligenceReport(intelligenceReport()).valid, true));
test("blocks correlation when trace identifiers differ", () => {
  const quality = intelligenceReport(); quality.trace_id = "trace-other";
  const result = correlateDualMaxxReports(inferenceReport(), quality);
  assert.equal(result.correlation_status, "partial"); assert.equal(result.governance_disposition, "blocked");
});
test("allows policy review only for valid completed matched reports", () => {
  const result = correlateDualMaxxReports(inferenceReport(), intelligenceReport());
  assert.equal(result.correlation_status, "matched");
  assert.equal(result.governance_disposition, "eligible_for_policy_review");
  assert.equal("combined_score" in result, false);
});
test("blocks failed reports even when trace identifiers match", () => {
  const runtime = inferenceReport(); runtime.status = "failed";
  assert.equal(correlateDualMaxxReports(runtime, intelligenceReport()).governance_disposition, "blocked");
});
test("blocks malformed or missing evidence", () => {
  const quality = intelligenceReport(); quality.evidence_refs = [];
  assert.equal(validateIntelligenceReport(quality).valid, false);
  assert.equal(correlateDualMaxxReports(inferenceReport(), quality).governance_disposition, "blocked");
});
