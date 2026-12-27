import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAttention, type AttentionSignal } from "../../lib/cosmos/attention-engine";
import { buildAttentionRecommendations } from "../../lib/cosmos/attention-cosmaxx-adapter";
import type { OptimizationRequest } from "../../lib/cosmaxx/contracts";

const request: OptimizationRequest = {
  schema_version: "1.0",
  request_id: "pilot-request-001",
  trace_id: "pilot-trace-001",
  domain_id: "ADAPT",
  operation: "synthetic-attention-pilot",
  context: { environment: "non-production", dataset: "synthetic" },
  evidence_refs: [],
  requested_capabilities: [],
  created_at: "2026-12-26T00:00:00.000Z",
};

const now = "2026-12-26T00:10:00.000Z";
const signal = (id: string, overrides: Partial<AttentionSignal> = {}): AttentionSignal => ({
  id,
  title: `Synthetic signal ${id}`,
  dedupeKey: id,
  relevance: 75,
  urgency: 65,
  impact: 60,
  risk: "moderate",
  confidence: 0.9,
  sourceStatus: "healthy",
  observedAt: "2026-12-26T00:09:00.000Z",
  contextRefs: [`synthetic://context/${id}`],
  evidenceRefs: [`synthetic://evidence/${id}`],
  ...overrides,
});

test("Phase 6 synthetic pilot preserves route, evidence and governance invariants", () => {
  const signals = [
    signal("routine"),
    signal("degraded", { sourceStatus: "degraded", relevance: 100, urgency: 100, impact: 100 }),
    signal("offline", { sourceStatus: "unavailable", relevance: 100, urgency: 100, impact: 100 }),
    signal("critical-low-score", { dedupeKey: "critical-duplicate", risk: "critical", relevance: 5, urgency: 5, impact: 5, confidence: 0.2 }),
    signal("critical-high-score-duplicate", { dedupeKey: "critical-duplicate", risk: "low", relevance: 100, urgency: 100, impact: 100, confidence: 1 }),
    signal("no-evidence", { evidenceRefs: [] }),
  ];
  const report = evaluateAttention({ signals }, { now });
  const bridge = buildAttentionRecommendations(request, report, { now });

  assert.equal(report.itemCount, 6);
  assert.equal(report.governance.executionAuthorized, false);
  assert.equal(report.items.find((item) => item.id === "degraded")?.route, "MONITOR");
  assert.equal(report.items.find((item) => item.id === "offline")?.route, "MONITOR");
  assert.equal(report.items.find((item) => item.id === "critical-low-score")?.route, "ESCALATE");
  assert.equal(report.items.find((item) => item.id === "critical-high-score-duplicate")?.duplicateOf, "critical-low-score");
  assert.ok(bridge.recommendations.every((item) => item.requires_approval === true));
  assert.equal(bridge.governance.executionAuthorized, false);
  assert.ok(bridge.skipped.some((item) => item.itemId === "no-evidence"));
  assert.ok(bridge.recommendations.some((item) => item.domain_id === "GOVERN"));
});
