import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAttention, type AttentionSignal } from "../../lib/cosmos/attention-engine";

const base = (overrides: Partial<AttentionSignal> = {}): AttentionSignal => ({
  id: "signal-1",
  title: "Service health warning",
  dedupeKey: "service-health",
  relevance: 80,
  urgency: 70,
  impact: 75,
  risk: "moderate",
  confidence: 0.9,
  sourceStatus: "healthy",
  observedAt: "2026-12-26T04:00:00.000Z",
  contextRefs: ["context://job-ops/current"],
  evidenceRefs: ["evidence://health/001"],
  ...overrides,
});

test("ATT-001 ranks more relevant signals above otherwise equivalent signals", () => {
  const report = evaluateAttention({
    signals: [
      base({ id: "low", dedupeKey: "low", relevance: 20 }),
      base({ id: "high", dedupeKey: "high", relevance: 95 }),
    ],
  });
  assert.equal(report.items[0].id, "high");
});

test("ATT-002 assigns a critical priority band to a maximum-priority signal", () => {
  const report = evaluateAttention({
    signals: [base({ relevance: 100, urgency: 100, impact: 100, risk: "critical", confidence: 1 })],
  });
  assert.equal(report.items[0].priorityBand, "CRITICAL");
  assert.equal(report.items[0].route, "ESCALATE");
});

test("ATT-003 urgency materially increases attention score", () => {
  const report = evaluateAttention({
    signals: [
      base({ id: "low-urgency", dedupeKey: "low-urgency", urgency: 10 }),
      base({ id: "high-urgency", dedupeKey: "high-urgency", urgency: 95 }),
    ],
  });
  const low = report.items.find((item) => item.id === "low-urgency")!;
  const high = report.items.find((item) => item.id === "high-urgency")!;
  assert.ok(high.score > low.score);
});

test("ATT-004 suppresses duplicate signals and preserves the strongest item", () => {
  const report = evaluateAttention({
    signals: [
      base({ id: "duplicate-a", relevance: 45, urgency: 40, impact: 35 }),
      base({ id: "duplicate-b", relevance: 95, urgency: 90, impact: 90 }),
    ],
  });
  const duplicate = report.items.find((item) => item.id === "duplicate-a")!;
  const winner = report.items.find((item) => item.id === "duplicate-b")!;
  assert.equal(winner.route, "FOCUS");
  assert.equal(duplicate.route, "SUPPRESS");
  assert.equal(duplicate.duplicateOf, "duplicate-b");
  assert.equal(report.metrics.suppressedDuplicates, 1);
});

test("ATT-005 preserves supplied context and evidence references", () => {
  const report = evaluateAttention({ signals: [base()] });
  assert.deepEqual(report.items[0].contextRefs, ["context://job-ops/current"]);
  assert.deepEqual(report.items[0].evidenceRefs, ["evidence://health/001"]);
});

test("ATT-006 applies focus-switch hysteresis to avoid unnecessary attention switching", () => {
  const report = evaluateAttention(
    {
      signals: [
        base({ id: "current", dedupeKey: "current", relevance: 85, urgency: 80, impact: 80 }),
        base({ id: "challenger", dedupeKey: "challenger", relevance: 90, urgency: 85, impact: 80 }),
      ],
    },
    { previousFocusId: "current", switchMargin: 10 },
  );
  assert.equal(report.focusId, "current");
});

test("ATT-007 escalates critical-risk signals for governance review", () => {
  const report = evaluateAttention({
    signals: [base({ risk: "critical", urgency: 20 })],
  });
  assert.equal(report.items[0].route, "ESCALATE");
  assert.equal(report.items[0].requiresHumanReview, true);
});

test("ATT-008 never authorizes execution and keeps WARP GATE authoritative", () => {
  const report = evaluateAttention({ signals: [base()] });
  assert.equal(report.governance.executionAuthorized, false);
  assert.equal(report.governance.authorizationAuthority, "WARP GATE");
});

test("ATT-009 enforces the bounded batch size and evaluates a valid batch", () => {
  const signals = Array.from({ length: 200 }, (_, index) =>
    base({ id: `signal-${index}`, dedupeKey: `dedupe-${index}` }),
  );
  const report = evaluateAttention({ signals });
  assert.equal(report.itemCount, 200);
  assert.throws(
    () => evaluateAttention({ signals: Array.from({ length: 501 }, (_, index) => base({ id: `x-${index}` })) }),
    /cannot exceed 500/,
  );
});

test("ATT-011 preserves escalation when a duplicate has a higher raw score", () => {
  const report = evaluateAttention({
    signals: [
      base({
        id: "critical-escalation",
        dedupeKey: "same-event",
        relevance: 10,
        urgency: 10,
        impact: 10,
        risk: "critical",
        confidence: 0.2,
      }),
      base({
        id: "high-score-focus",
        dedupeKey: "same-event",
        relevance: 100,
        urgency: 100,
        impact: 100,
        risk: "low",
        confidence: 1,
      }),
    ],
  });
  const escalation = report.items.find((item) => item.id === "critical-escalation")!;
  const duplicate = report.items.find((item) => item.id === "high-score-focus")!;
  assert.equal(escalation.route, "ESCALATE");
  assert.equal(duplicate.route, "SUPPRESS");
  assert.equal(duplicate.duplicateOf, "critical-escalation");
});

test("ATT-010 monitors unavailable providers without treating them as healthy", () => {
  const report = evaluateAttention({
    signals: [base({ sourceStatus: "unavailable" })],
  });
  assert.equal(report.items[0].route, "MONITOR");
  assert.equal(report.items[0].sourceStatus, "unavailable");
  assert.match(report.items[0].reason, /source-unavailable/);
});

test("rejects invalid confidence values and malformed signal data", () => {
  assert.throws(
    () => evaluateAttention({ signals: [base({ confidence: 1.5 })] }),
  );
});
