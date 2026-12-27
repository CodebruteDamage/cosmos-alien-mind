import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAttention, type AttentionSignal } from "../../lib/cosmos/attention-engine";
import { buildAttentionRecommendations } from "../../lib/cosmos/attention-cosmaxx-adapter";
import type { OptimizationRequest } from "../../lib/cosmaxx/contracts";

const request: OptimizationRequest = {
  schema_version: "1.0",
  request_id: "req-001",
  trace_id: "trace-001",
  domain_id: "THINK",
  operation: "triage",
  context: {},
  evidence_refs: [],
  requested_capabilities: [],
  created_at: "2026-12-26T00:00:00.000Z",
};

const signal = (overrides: Partial<AttentionSignal> = {}): AttentionSignal => ({
  id: "signal-1",
  title: "Service health warning",
  relevance: 90,
  urgency: 85,
  impact: 80,
  risk: "moderate",
  confidence: 0.95,
  sourceStatus: "healthy",
  observedAt: "2026-12-26T00:00:00.000Z",
  contextRefs: [],
  evidenceRefs: ["evidence://service/001"],
  ...overrides,
});

const now = "2026-12-26T00:01:00.000Z";

test("Phase 3 maps FOCUS into an approval-required COSMAXX recommendation", () => {
  const report = evaluateAttention({ signals: [signal()] }, { now });
  const result = buildAttentionRecommendations(request, report, { now });
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.recommendations[0].requires_approval, true);
  assert.equal(result.recommendations[0].domain_id, "THINK");
  assert.equal(result.governance.executionAuthorized, false);
});

test("ESCALATE is preserved and routed to GOVERN before ordinary focus", () => {
  const report = evaluateAttention({ signals: [
    signal({ id: "focus", dedupeKey: "focus", risk: "low", urgency: 90 }),
    signal({ id: "critical", dedupeKey: "critical", risk: "critical", urgency: 10, relevance: 10, impact: 10 }),
  ] }, { now });
  const result = buildAttentionRecommendations(request, report, { now });
  const escalation = result.recommendations.find((item) => item.id === "attention:critical");
  assert.ok(escalation);
  assert.equal(escalation.domain_id, "GOVERN");
  assert.equal(escalation.requires_approval, true);
  assert.equal(result.recommendations[0].id, "attention:critical");
});

test("SUPPRESS does not create a COSMAXX recommendation", () => {
  const report = evaluateAttention({ signals: [
    signal({ relevance: 1, urgency: 1, impact: 1, risk: "low", confidence: 0 }),
  ] }, { now });
  const result = buildAttentionRecommendations(request, report, { now });
  assert.equal(result.recommendations.length, 0);
  assert.equal(result.skipped[0].reason, "suppressed-signals-do-not-create-recommendations");
});

test("signals without evidence references are excluded", () => {
  const report = evaluateAttention({ signals: [signal({ evidenceRefs: [] })] }, { now });
  const result = buildAttentionRecommendations(request, report, { now });
  assert.equal(result.recommendations.length, 0);
  assert.equal(result.skipped[0].reason, "evidence-reference-required");
});

test("stale reports are rejected", () => {
  const report = evaluateAttention({ signals: [signal()] }, { now: "2026-12-26T00:00:00.000Z" });
  assert.throws(() => buildAttentionRecommendations(request, report, { now, maxReportAgeMs: 10_000 }), /stale/);
});

test("malformed or authorization-positive reports are rejected", () => {
  const report = evaluateAttention({ signals: [signal()] }, { now });
  assert.throws(() => buildAttentionRecommendations(request, {
    ...report,
    governance: { ...report.governance, executionAuthorized: true as unknown as false },
  }, { now }), /non-authorizing/);
});

test("unavailable sources remain MONITOR recommendations, never FOCUS", () => {
  const report = evaluateAttention({ signals: [signal({ sourceStatus: "unavailable" })] }, { now });
  const result = buildAttentionRecommendations(request, report, { now });
  assert.equal(result.recommendations[0].rationale.includes("Attention route: MONITOR"), true);
  assert.equal(result.recommendations[0].requires_approval, true);
});
