export const COSMAXX_DUAL_CONTRACT_VERSION = "1.0" as const;

export type MaxxEvidenceReference = {
  id: string;
  source: string;
  digest?: string;
  observed_at: string;
};

export type InferenceRuntimeMetrics = {
  model_id: string;
  provider_id: string;
  hardware: {
    accelerator?: string;
    cpu_model?: string;
    memory_total_bytes?: number;
    memory_used_bytes?: number;
    accelerator_memory_total_bytes?: number;
    accelerator_memory_used_bytes?: number;
  };
  throughput: {
    input_tokens_per_second?: number;
    output_tokens_per_second?: number;
    requests_per_minute?: number;
    tokens_per_second?: number;
  };
  latency_ms: {
    time_to_first_token?: number;
    inter_token_median?: number;
    request_total?: number;
  };
  utilization_percent: {
    cpu?: number;
    accelerator?: number;
    memory?: number;
  };
  stability: {
    error_rate?: number;
    timeout_rate?: number;
    cancellation_rate?: number;
  };
  sampled_at: string;
};

export type InferenceMaxxReport = {
  contract_version: typeof COSMAXX_DUAL_CONTRACT_VERSION;
  report_id: string;
  trace_id: string;
  engine: "INFERENCE_MAXX";
  status: "completed" | "rejected" | "failed";
  metrics: InferenceRuntimeMetrics;
  bottlenecks: string[];
  warnings: string[];
  evidence_refs: MaxxEvidenceReference[];
  generated_at: string;
};

export type IntelligenceQualityMetrics = {
  task_success?: number;
  factual_accuracy?: number;
  evidence_alignment?: number;
  reasoning_validity?: number;
  instruction_adherence?: number;
  calibration?: number;
  hallucination_rate?: number;
  rubric_id: string;
  sample_size: number;
};

export type IntelligenceMaxxReport = {
  contract_version: typeof COSMAXX_DUAL_CONTRACT_VERSION;
  report_id: string;
  trace_id: string;
  engine: "INTELLIGENCE_MAXX";
  status: "completed" | "rejected" | "failed";
  model_id: string;
  evaluation_set_id: string;
  metrics: IntelligenceQualityMetrics;
  findings: string[];
  limitations: string[];
  evidence_refs: MaxxEvidenceReference[];
  evaluated_at: string;
};

export type DualMaxxCorrelation = {
  contract_version: typeof COSMAXX_DUAL_CONTRACT_VERSION;
  trace_id: string;
  inference_report_id: string;
  intelligence_report_id: string;
  correlation_status: "matched" | "partial" | "unmatched";
  governance_disposition: "review" | "eligible_for_policy_review" | "blocked";
  reasons: string[];
  correlated_at: string;
};

/**
 * These contracts deliberately keep runtime efficiency and answer quality separate.
 * A correlation record links reports by trace; it must never average their scores.
 */
