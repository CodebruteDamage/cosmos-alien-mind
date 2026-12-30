import { assessBlocker, type CraftBlockerInput } from "../../engines/craft/index.mjs";
import type { EvidenceReference, OptimizationRecommendation } from "./contracts";

export type CraftAssessmentRequest = {
  blocker: CraftBlockerInput;
  domain_id: OptimizationRecommendation["domain_id"];
  evidence_refs: EvidenceReference[];
};

export type CraftAssessmentResponse = {
  assessment: ReturnType<typeof assessBlocker>;
  recommendation: OptimizationRecommendation;
};

/**
 * Reuses the canonical CRAFT engine through COSMAXX.
 * This boundary translates results only; it does not authorize or execute remediation.
 */
export function assessWithCraft(input: CraftAssessmentRequest): CraftAssessmentResponse {
  if (!Array.isArray(input.evidence_refs) || input.evidence_refs.length === 0) {
    throw new TypeError("At least one provenance-backed evidence reference is required.");
  }
  const assessment = assessBlocker(input.blocker);
  const recommendation: OptimizationRecommendation = {
    id: `craft:${assessment.id}`,
    title: `CRAFT blocker assessment: ${assessment.priority}`,
    rationale: assessment.recommendedNextStep,
    domain_id: input.domain_id,
    evidence_refs: input.evidence_refs,
    confidence: Math.max(0, Math.min(1, assessment.confidence / 5)),
    impact: assessment.priority,
    requires_approval: true,
  };
  return { assessment, recommendation };
}
