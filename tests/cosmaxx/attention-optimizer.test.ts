import assert from "node:assert/strict";
import test from "node:test";
import { AttentionCosmaxxOptimizer } from "../../lib/cosmos/attention-cosmaxx-optimizer";
import type { AttentionSignal } from "../../lib/cosmos/attention-engine";
import {
  CosmaxxRuntimeAdapter,
  type CosmaxxAuthorization,
  type CosmaxxOptimizer,
  type OptimizationRecommendation,
  type OptimizationRequest,
} from "../../lib/cosmaxx";

const request: OptimizationRequest = {
  schema_version: "1.0",
  request_id: "attention-runtime-001",
  trace_id: "attention-trace-001",
  domain_id: "THINK",
  operation: "attention-triage",
  context: { source: "test-fixture" },
  evidence_refs: [{ id: "request-evidence", source: "fixture://request" }],
  requested_capabilities: [],
  created_at: "2026-12-26T00:00:00.000Z",
};

const now = new Date("2026-12-26T00:05:00.000Z");
const criticalSignal: AttentionSignal = {
  id: "critical-001",
  title: "Critical synthetic governance alert",
  relevance: 5,
  urgency: 5,
  impact: 5,
  risk: "critical",
  confidence: 0.9,
  sourceStatus: "healthy",
  observedAt: "2026-12-26T00:04:00.000Z",
  contextRefs: ["context://critical/001"],
  evidenceRefs: ["evidence://critical/001"],
};

function runtime(
  optimizer: CosmaxxOptimizer,
  authorize: CosmaxxAuthorization["authorize"] = async () => ({ allowed: true }),
  trustedAttentionOptimizer?: CosmaxxOptimizer,
) {
  return new CosmaxxRuntimeAdapter({
    optimizer,
    authorization: { authorize },
    now: () => now,
    trustedAttentionOptimizer,
  });
}

test("ATT-CX-001 runs Attention through the existing authorized COSMAXX optimizer boundary", async () => {
  const order: string[] = [];
  const optimizer = new AttentionCosmaxxOptimizer({
    now: () => now,
    source: {
      async loadSignals(receivedRequest, signal) {
        order.push("signals");
        assert.equal(receivedRequest.request_id, request.request_id);
        assert.equal(signal.aborted, false);
        return [criticalSignal];
      },
    },
  });
  const adapter = runtime(optimizer, async () => {
    order.push("authorization");
    return { allowed: true };
  }, optimizer);

  const result = await adapter.evaluate(request);

  assert.equal(result.status, "completed");
  assert.deepEqual(order, ["authorization", "signals"]);
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.recommendations[0].domain_id, "GOVERN");
  assert.equal(result.recommendations[0].origin?.engine, "COSMOS ATTENTION ENGINE");
  assert.equal(result.recommendations[0].origin?.route, "ESCALATE");
  assert.equal(result.recommendations[0].origin?.signal_id, "critical-001");
  assert.equal(result.recommendations[0].requires_approval, true);
});

test("ATT-CX-002 does not load signals when COSMAXX authorization is denied", async () => {
  let sourceCalls = 0;
  const optimizer = new AttentionCosmaxxOptimizer({
    source: { async loadSignals() { sourceCalls++; return [criticalSignal]; } },
    now: () => now,
  });
  const result = await runtime(optimizer, async () => ({ allowed: false, reason: "scope denied" })).evaluate(request);

  assert.equal(result.status, "rejected");
  assert.equal(sourceCalls, 0);
});

test("ATT-CX-003 converts trusted source failures into a failed COSMAXX result", async () => {
  const optimizer = new AttentionCosmaxxOptimizer({
    source: { async loadSignals() { throw new Error("private provider detail"); } },
    now: () => now,
  });
  const result = await runtime(optimizer).evaluate(request);

  assert.equal(result.status, "failed");
  assert.deepEqual(result.recommendations, []);
  assert.equal(result.errors[0], "Optimizer failed.");
  assert.equal(result.errors.some((error) => error.includes("private provider detail")), false);
});

test("ATT-CX-004 permits GOVERN only for a provenance-marked Attention escalation", async () => {
  const escalation: OptimizationRecommendation = {
    id: "attention:critical-001",
    title: "Critical alert",
    rationale: "Escalate for governance review.",
    domain_id: "GOVERN",
    evidence_refs: [{ id: "evidence-1", source: "fixture://evidence/1" }],
    impact: "critical",
    requires_approval: true,
    origin: { engine: "COSMOS ATTENTION ENGINE", route: "ESCALATE", signal_id: "critical-001" },
  };
  const trustedOptimizer: CosmaxxOptimizer = { async optimize() { return [escalation]; } };
  const result = await runtime(trustedOptimizer, async () => ({ allowed: true }), trustedOptimizer).evaluate(request);

  assert.equal(result.status, "completed");
  assert.equal(result.recommendations[0].domain_id, "GOVERN");
});

test("ATT-CX-004B rejects self-asserted Attention provenance without a host trust anchor", async () => {
  const forged: OptimizationRecommendation = {
    id: "forged-attention-govern",
    title: "Forged provenance",
    rationale: "Optimizer supplied an unverified origin claim.",
    domain_id: "GOVERN",
    evidence_refs: [{ id: "evidence-1", source: "fixture://evidence/1" }],
    impact: "critical",
    requires_approval: true,
    origin: { engine: "COSMOS ATTENTION ENGINE", route: "ESCALATE", signal_id: "forged-1" },
  };
  const result = await runtime({ async optimize() { return [forged]; } }).evaluate(request);

  assert.equal(result.status, "failed");
  assert.ok(result.errors.some((error) => error.includes("host-configured trusted Attention optimizer")));
});

test("ATT-CX-005 rejects cross-domain routing without valid Attention escalation provenance", async () => {
  const invalid: OptimizationRecommendation = {
    id: "foreign-govern",
    title: "Unproven governance route",
    rationale: "This should be rejected.",
    domain_id: "GOVERN",
    evidence_refs: [{ id: "evidence-1", source: "fixture://evidence/1" }],
    impact: "high",
    requires_approval: true,
  };
  const result = await runtime({ async optimize() { return [invalid]; } }).evaluate(request);

  assert.equal(result.status, "failed");
  assert.ok(result.errors.some((error) => error.includes("domain_id")));
});

test("ATT-CX-006 rejects malformed Attention origin metadata", async () => {
  const invalid = {
    id: "attention:bad",
    title: "Malformed origin",
    rationale: "Invalid origin route.",
    domain_id: "GOVERN",
    evidence_refs: [{ id: "evidence-1", source: "fixture://evidence/1" }],
    impact: "critical",
    requires_approval: true,
    origin: { engine: "COSMOS ATTENTION ENGINE", route: "SUPPRESS", signal_id: "signal-1" },
  } as unknown as OptimizationRecommendation;
  const result = await runtime({ async optimize() { return [invalid]; } }).evaluate(request);

  assert.equal(result.status, "failed");
  assert.ok(result.errors.some((error) => error.includes("origin metadata")));
});
