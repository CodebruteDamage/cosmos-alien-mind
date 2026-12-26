import test from "node:test";
import assert from "node:assert/strict";
import { prepareAttentionCycle } from "../../lib/cosmos/attention-runtime";
import type { AttentionSignal } from "../../lib/cosmos/attention-engine";
import type { OptimizationRequest } from "../../lib/cosmaxx/contracts";

const request: OptimizationRequest = {
  schema_version: "1.0",
  request_id: "cycle-request-001",
  trace_id: "cycle-trace-001",
  domain_id: "THINK",
  operation: "attention-cycle",
  context: { environment: "test" },
  evidence_refs: [],
  requested_capabilities: [],
  created_at: "2026-12-26T00:00:00.000Z",
};

const now = "2026-12-26T00:05:00.000Z";
const signal = (overrides: Partial<AttentionSignal> = {}): AttentionSignal => ({
  id: "cycle-signal-001",
  title: "Validated service alert",
  relevance: 95,
  urgency: 90,
  impact: 80,
  risk: "moderate",
  confidence: 0.95,
  sourceStatus: "healthy",
  observedAt: "2026-12-26T00:04:00.000Z",
  contextRefs: ["context://cycle/001"],
  evidenceRefs: ["evidence://cycle/001"],
  ...overrides,
});

test("ATT-RUN-001 composes deterministic evaluation and COSMAXX recommendation preparation", () => {
  const result = prepareAttentionCycle(request, { signals: [signal()] }, { now });

  assert.equal(result.schema, "cosmos.attention-cycle.v1");
  assert.equal(result.report.itemCount, 1);
  assert.equal(result.report.items[0].route, "FOCUS");
  assert.equal(result.bridge.recommendations.length, 1);
  assert.equal(result.bridge.recommendations[0].requires_approval, true);
  assert.equal(result.bridge.requestId, request.request_id);
  assert.equal(result.bridge.traceId, request.trace_id);
});

test("ATT-RUN-002 preserves escalation routing and governance approval", () => {
  const result = prepareAttentionCycle(
    request,
    { signals: [signal({ risk: "critical", relevance: 5, urgency: 5, impact: 5, confidence: 0.2 })] },
    { now },
  );

  assert.equal(result.report.items[0].route, "ESCALATE");
  assert.equal(result.bridge.recommendations[0].domain_id, "GOVERN");
  assert.equal(result.bridge.recommendations[0].requires_approval, true);
  assert.equal(result.governance.authorizationAuthority, "WARP GATE");
  assert.equal(result.governance.executionAuthorized, false);
});

test("ATT-RUN-003 excludes signals without evidence and never executes", () => {
  const result = prepareAttentionCycle(request, { signals: [signal({ evidenceRefs: [] })] }, { now });

  assert.equal(result.bridge.recommendations.length, 0);
  assert.equal(result.bridge.skipped[0].reason, "evidence-reference-required");
  assert.equal(result.governance.executionPerformed, false);
  assert.equal(result.governance.executionAuthorized, false);
});

test("ATT-RUN-004 rejects invalid COSMAXX request identity", () => {
  assert.throws(
    () => prepareAttentionCycle({ ...request, request_id: " " }, { signals: [signal()] }, { now }),
    /valid COSMAXX request identity/,
  );
});

test("ATT-RUN-005 forwards focus continuity options", () => {
  const result = prepareAttentionCycle(
    request,
    {
      signals: [
        signal({ id: "existing-focus", relevance: 85, urgency: 80, impact: 80 }),
        signal({ id: "new-candidate", relevance: 87, urgency: 82, impact: 80 }),
      ],
    },
    { now, previousFocusId: "existing-focus", switchMargin: 10 },
  );

  assert.equal(result.report.focusId, "existing-focus");
});
