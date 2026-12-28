import {
  COSMAXX_DUAL_CONTRACT_VERSION,
  type InferenceMaxxReport,
  type IntelligenceMaxxReport,
  type InferenceRuntimeMetrics,
  type IntelligenceQualityMetrics,
  type MaxxEvidenceReference,
} from "./dual-maxx-contracts";
import { validateInferenceReport, validateIntelligenceReport } from "./dual-maxx-validation";

export type InferenceTelemetrySource = {
  readSnapshot(input: { trace_id: string; signal?: AbortSignal }): Promise<{
    metrics: InferenceRuntimeMetrics;
    bottlenecks: string[];
    warnings: string[];
    evidence_refs: MaxxEvidenceReference[];
  }>;
};

export type IntelligenceEvaluationSource = {
  evaluateSet(input: {
    trace_id: string;
    model_id: string;
    evaluation_set_id: string;
    rubric_id: string;
    signal?: AbortSignal;
  }): Promise<{
    metrics: IntelligenceQualityMetrics;
    findings: string[];
    limitations: string[];
    evidence_refs: MaxxEvidenceReference[];
  }>;
};

export type DualMaxxAdapterOptions = {
  createReportId: (engine: "INFERENCE_MAXX" | "INTELLIGENCE_MAXX", traceId: string) => string;
  now?: () => Date;
};

export class DualMaxxAdapterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DualMaxxAdapterError";
  }
}

function requireText(value: string, field: string): void {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new DualMaxxAdapterError(field + " is required.");
  }
}

/**
 * Inference-only adapter. The injected source owns telemetry collection;
 * this boundary only shapes and validates the returned runtime report.
 */
export class InferenceMaxxAdapter {
  private readonly now: () => Date;
  constructor(
    private readonly source: InferenceTelemetrySource,
    private readonly options: DualMaxxAdapterOptions,
  ) {
    this.now = options.now ?? (() => new Date());
  }

  async collect(traceId: string, signal?: AbortSignal): Promise<InferenceMaxxReport> {
    requireText(traceId, "traceId");
    if (signal?.aborted) throw new DualMaxxAdapterError("Inference collection was cancelled.");
    const snapshot = await this.source.readSnapshot({ trace_id: traceId, signal });
    if (signal?.aborted) throw new DualMaxxAdapterError("Inference collection was cancelled.");
    const generatedAt = this.now().toISOString();
    const report: InferenceMaxxReport = {
      contract_version: COSMAXX_DUAL_CONTRACT_VERSION,
      report_id: this.options.createReportId("INFERENCE_MAXX", traceId),
      trace_id: traceId,
      engine: "INFERENCE_MAXX",
      status: "completed",
      metrics: snapshot.metrics,
      bottlenecks: snapshot.bottlenecks,
      warnings: snapshot.warnings,
      evidence_refs: snapshot.evidence_refs,
      generated_at: generatedAt,
    };
    const validation = validateInferenceReport(report);
    if (!validation.valid) throw new DualMaxxAdapterError("Inference source returned an invalid report: " + validation.errors.join(" "));
    return report;
  }
}

/**
 * Intelligence-only adapter. Evaluation data stays behind the injected evaluator;
 * prompts, completions, credentials, and raw user content are not accepted by this API.
 */
export class IntelligenceMaxxAdapter {
  private readonly now: () => Date;
  constructor(
    private readonly source: IntelligenceEvaluationSource,
    private readonly options: DualMaxxAdapterOptions,
  ) {
    this.now = options.now ?? (() => new Date());
  }

  async evaluate(input: {
    trace_id: string;
    model_id: string;
    evaluation_set_id: string;
    rubric_id: string;
    signal?: AbortSignal;
  }): Promise<IntelligenceMaxxReport> {
    requireText(input.trace_id, "trace_id");
    requireText(input.model_id, "model_id");
    requireText(input.evaluation_set_id, "evaluation_set_id");
    requireText(input.rubric_id, "rubric_id");
    if (input.signal?.aborted) throw new DualMaxxAdapterError("Intelligence evaluation was cancelled.");
    const result = await this.source.evaluateSet({
      trace_id: input.trace_id,
      model_id: input.model_id,
      evaluation_set_id: input.evaluation_set_id,
      rubric_id: input.rubric_id,
      signal: input.signal,
    });
    if (input.signal?.aborted) throw new DualMaxxAdapterError("Intelligence evaluation was cancelled.");
    const report: IntelligenceMaxxReport = {
      contract_version: COSMAXX_DUAL_CONTRACT_VERSION,
      report_id: this.options.createReportId("INTELLIGENCE_MAXX", input.trace_id),
      trace_id: input.trace_id,
      engine: "INTELLIGENCE_MAXX",
      status: "completed",
      model_id: input.model_id,
      evaluation_set_id: input.evaluation_set_id,
      metrics: result.metrics,
      findings: result.findings,
      limitations: result.limitations,
      evidence_refs: result.evidence_refs,
      evaluated_at: this.now().toISOString(),
    };
    const validation = validateIntelligenceReport(report);
    if (!validation.valid) throw new DualMaxxAdapterError("Intelligence evaluator returned an invalid report: " + validation.errors.join(" "));
    return report;
  }
}
