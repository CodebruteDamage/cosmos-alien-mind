import test from "node:test";
import assert from "node:assert/strict";
import { assessWithCraft } from "../../lib/cosmaxx/craft-adapter.mjs";

const evidence = [{ id: "ev-craft-1", source: "test-fixture", digest: "sha256:fixture" }];
const blocker = {
  id: "BLOCK-CRAFT-01", summary: "Adapter integration is blocked by missing evidence",
  complexity: 3, risk: 4, urgency: 4, dependency: 2, confidence: 2,
};

test("routes blocker assessment through the existing CRAFT engine", () => {
  const result = assessWithCraft({ blocker, domain_id: "GOVERN", evidence_refs: evidence });
  assert.equal(result.assessment.priority, "high");
  assert.equal(result.assessment.evidenceRequired, true);
  assert.equal(result.recommendation.impact, "high");
  assert.equal(result.recommendation.domain_id, "GOVERN");
  assert.equal(result.recommendation.requires_approval, true);
  assert.equal(result.recommendation.confidence, 0.4);
});

test("rejects assessments without evidence provenance", () => {
  assert.throws(() => assessWithCraft({ blocker, domain_id: "GOVERN", evidence_refs: [] }), /evidence reference/);
});

test("preserves recommendation-only boundary", () => {
  const result = assessWithCraft({ blocker, domain_id: "GOVERN", evidence_refs: evidence });
  assert.equal(result.assessment.decision, "recommendation_only");
  assert.equal(result.assessment.requiresHumanApproval, true);
  assert.equal("execute" in result, false);
});
