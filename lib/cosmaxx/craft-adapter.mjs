import { assessBlocker } from "../../engines/craft/index.mjs";

/**
 * Canonical CRAFT-to-COSMAXX boundary.
 * Uses CRAFT directly and translates its output into the existing recommendation contract.
 */
export function assessWithCraft({ blocker, domain_id, evidence_refs }) {
  if (!Array.isArray(evidence_refs) || evidence_refs.length === 0) {
    throw new TypeError("At least one provenance-backed evidence reference is required.");
  }
  const assessment = assessBlocker(blocker);
  return {
    assessment,
    recommendation: {
      id: `craft:${assessment.id}`,
      title: `CRAFT blocker assessment: ${assessment.priority}`,
      rationale: assessment.recommendedNextStep,
      domain_id,
      evidence_refs,
      confidence: Math.max(0, Math.min(1, assessment.confidence / 5)),
      impact: assessment.priority,
      requires_approval: true,
    },
  };
}
