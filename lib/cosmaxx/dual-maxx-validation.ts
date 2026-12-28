import {
  COSMAXX_DUAL_CONTRACT_VERSION,
  type DualMaxxCorrelation,
  type InferenceMaxxReport,
  type IntelligenceMaxxReport,
  type MaxxEvidenceReference,
} from "./dual-maxx-contracts";

export type ReportValidation = { valid: boolean; errors: string[] };
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const finiteNonNegative = (v: unknown): boolean => typeof v === "number" && Number.isFinite(v) && v >= 0;
const validTimestamp = (v: unknown): boolean => nonEmpty(v) && Number.isFinite(Date.parse(v));

function validateEvidence(refs: unknown): string[] {
  if (!Array.isArray(refs) || refs.length === 0) return ["At least one evidence reference is required."];
  const errors: string[] = [];
  refs.forEach((ref: MaxxEvidenceReference, i: number) => {
    if (!ref || !nonEmpty(ref.id) || !nonEmpty(ref.source) || !validTimestamp(ref.observed_at)) {
      errors.push("evidence_refs[" + i + "] requires id, source, and a valid observed_at timestamp.");
    }
    if (ref?.digest !== undefined && !nonEmpty(ref.digest)) errors.push("evidence_refs[" + i + "].digest must be non-empty.");
  });
  return errors;
}
function validatePercent(value: unknown, field: string, errors: string[]): void {
  if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100)) errors.push(field + " must be between 0 and 100.");
}
function validateNonNegative(value: unknown, field: string, errors: string[]): void {
  if (value !== undefined && !finiteNonNegative(value)) errors.push(field + " must be finite and non-negative.");
}

export function validateInferenceReport(report: InferenceMaxxReport): ReportValidation {
  const errors: string[] = [];
  if (!report || report.engine !== "INFERENCE_MAXX") errors.push("engine must be INFERENCE_MAXX.");
  if (report?.contract_version !== COSMAXX_DUAL_CONTRACT_VERSION) errors.push("Unsupported contract version.");
  if (!nonEmpty(report?.report_id) || !nonEmpty(report?.trace_id)) errors.push("report_id and trace_id are required.");
  if (!["completed", "rejected", "failed"].includes(report?.status)) errors.push("Invalid inference status.");
  const m = report?.metrics;
  if (!m || !nonEmpty(m.model_id) || !nonEmpty(m.provider_id)) errors.push("Inference metrics require model_id and provider_id.");
  else {
    if (!validTimestamp(m.sampled_at)) errors.push("metrics.sampled_at must be a valid timestamp.");
    for (const [k, v] of Object.entries(m.throughput ?? {})) validateNonNegative(v, "throughput." + k, errors);
    for (const [k, v] of Object.entries(m.latency_ms ?? {})) validateNonNegative(v, "latency_ms." + k, errors);
    for (const [k, v] of Object.entries(m.utilization_percent ?? {})) validatePercent(v, "utilization_percent." + k, errors);
    for (const [k, v] of Object.entries(m.stability ?? {})) validatePercent(v, "stability." + k, errors);
    for (const [k, v] of Object.entries(m.hardware ?? {})) if (k.endsWith("_bytes")) validateNonNegative(v, "hardware." + k, errors);
  }
  if (!Array.isArray(report?.bottlenecks) || !Array.isArray(report?.warnings)) errors.push("bottlenecks and warnings must be arrays.");
  if (!validTimestamp(report?.generated_at)) errors.push("generated_at must be a valid timestamp.");
  errors.push(...validateEvidence(report?.evidence_refs));
  return { valid: errors.length === 0, errors };
}

export function validateIntelligenceReport(report: IntelligenceMaxxReport): ReportValidation {
  const errors: string[] = [];
  if (!report || report.engine !== "INTELLIGENCE_MAXX") errors.push("engine must be INTELLIGENCE_MAXX.");
  if (report?.contract_version !== COSMAXX_DUAL_CONTRACT_VERSION) errors.push("Unsupported contract version.");
  if (!nonEmpty(report?.report_id) || !nonEmpty(report?.trace_id)) errors.push("report_id and trace_id are required.");
  if (!["completed", "rejected", "failed"].includes(report?.status)) errors.push("Invalid intelligence status.");
  if (!nonEmpty(report?.model_id) || !nonEmpty(report?.evaluation_set_id)) errors.push("model_id and evaluation_set_id are required.");
  const m = report?.metrics;
  if (!m || !nonEmpty(m.rubric_id) || !Number.isInteger(m.sample_size) || m.sample_size < 1) {
    errors.push("Intelligence metrics require rubric_id and positive sample_size.");
  } else {
    const keys = ["task_success", "factual_accuracy", "evidence_alignment", "reasoning_validity", "instruction_adherence", "calibration", "hallucination_rate"] as const;
    for (const key of keys) validatePercent(m[key], "metrics." + key, errors);
  }
  if (!Array.isArray(report?.findings) || !Array.isArray(report?.limitations)) errors.push("findings and limitations must be arrays.");
  if (!validTimestamp(report?.evaluated_at)) errors.push("evaluated_at must be a valid timestamp.");
  errors.push(...validateEvidence(report?.evidence_refs));
  return { valid: errors.length === 0, errors };
}

export function correlateDualMaxxReports(
  inference: InferenceMaxxReport,
  intelligence: IntelligenceMaxxReport,
  correlatedAt = new Date().toISOString(),
): DualMaxxCorrelation {
  const iv = validateInferenceReport(inference);
  const qv = validateIntelligenceReport(intelligence);
  const sameTrace = nonEmpty(inference?.trace_id) && inference.trace_id === intelligence?.trace_id;
  const completed = inference?.status === "completed" && intelligence?.status === "completed";
  const matched = sameTrace ? "matched" : (inference?.trace_id || intelligence?.trace_id ? "partial" : "unmatched");
  const reasons = [
    ...iv.errors.map((e) => "Inference: " + e),
    ...qv.errors.map((e) => "Intelligence: " + e),
  ];
  if (!sameTrace) reasons.push("Trace identifiers do not match.");
  if (!completed) reasons.push("Both reports must have completed status.");
  const eligible = sameTrace && completed && iv.valid && qv.valid;
  if (eligible) reasons.push("Independent reports are valid and correlated; policy review may begin.");
  return {
    contract_version: COSMAXX_DUAL_CONTRACT_VERSION,
    trace_id: sameTrace ? inference.trace_id : inference?.trace_id || intelligence?.trace_id || "unmatched",
    inference_report_id: inference?.report_id || "invalid-inference-report",
    intelligence_report_id: intelligence?.report_id || "invalid-intelligence-report",
    correlation_status: matched,
    governance_disposition: eligible ? "eligible_for_policy_review" : "blocked",
    reasons,
    correlated_at: validTimestamp(correlatedAt) ? correlatedAt : new Date().toISOString(),
  };
}
