import assert from "node:assert/strict";
import test from "node:test";
import {
  TaskLifecycleAttentionSource,
  type TaskLifecycleAttentionEvent,
} from "../../lib/cosmos/task-lifecycle-attention-source";
import { AttentionCosmaxxOptimizer } from "../../lib/cosmos/attention-cosmaxx-optimizer";
import { CosmaxxRuntimeAdapter } from "../../lib/cosmaxx";
import type { OptimizationRequest } from "../../lib/cosmaxx/contracts";

const request: OptimizationRequest = {
  schema_version: "1.0",
  request_id: "task-source-request",
  trace_id: "task-source-trace",
  domain_id: "THINK",
  operation: "attention-read",
  context: {},
  evidence_refs: [],
  requested_capabilities: [],
  created_at: "2026-12-26T00:00:00.000Z",
};

const fixedNow = new Date("2026-12-26T00:05:00.000Z");
const sourceOptions = { now: () => fixedNow };

const event: TaskLifecycleAttentionEvent = {
  taskId: "task-sensitive-id",
  version: 7,
  from: "EXECUTING",
  to: "NEEDS_REAPPROVAL",
  risk: "consequential",
  occurredAt: "2026-12-26T00:04:00.000Z",
  evidenceRefs: ["evidence://task/transition/7"],
  sourceStatus: "healthy",
};

test("ATT-TASK-001 maps a consequential reapproval transition to an evidence-backed escalation", async () => {
  let calls = 0;
  const source = new TaskLifecycleAttentionSource({
    async listRecentTransitions(receivedRequest) {
      calls++;
      assert.equal(receivedRequest.request_id, request.request_id);
      return [event];
    },
  }, sourceOptions);

  const signals = await source.loadSignals(request, new AbortController().signal);

  assert.equal(calls, 1);
  assert.equal(signals.length, 1);
  assert.equal(signals[0].risk, "critical");
  assert.equal(signals[0].sourceStatus, "healthy");
  assert.equal(signals[0].urgency, 90);
  assert.deepEqual(signals[0].evidenceRefs, event.evidenceRefs);
  assert.equal(signals[0].id.includes(event.taskId), false);
});

test("ATT-TASK-002 does not invent evidence for a transition without evidence references", async () => {
  const source = new TaskLifecycleAttentionSource({
    async listRecentTransitions() { return [{ ...event, evidenceRefs: [] }]; },
  }, sourceOptions);

  const signals = await source.loadSignals(request, new AbortController().signal);

  assert.deepEqual(signals[0].evidenceRefs, []);
});

test("ATT-TASK-003 reflects degraded source quality without promoting confidence", async () => {
  const source = new TaskLifecycleAttentionSource({
    async listRecentTransitions() {
      return [{ ...event, risk: "read_only", sourceStatus: "degraded" }];
    },
  }, sourceOptions);

  const signals = await source.loadSignals(request, new AbortController().signal);

  assert.equal(signals[0].risk, "low");
  assert.equal(signals[0].sourceStatus, "degraded");
  assert.equal(signals[0].confidence, 0.65);
});

test("ATT-TASK-004 rejects malformed lifecycle events", async () => {
  const source = new TaskLifecycleAttentionSource({
    async listRecentTransitions() {
      return [{ ...event, version: 0 }] as TaskLifecycleAttentionEvent[];
    },
  }, sourceOptions);

  await assert.rejects(
    source.loadSignals(request, new AbortController().signal),
    /invalid transition event/,
  );
});

test("ATT-TASK-005 respects cancellation before and after reading", async () => {
  const before = new AbortController();
  before.abort();
  const source = new TaskLifecycleAttentionSource({
    async listRecentTransitions() { return [event]; },
  }, sourceOptions);
  await assert.rejects(source.loadSignals(request, before.signal), /aborted/);

  const during = new AbortController();
  const delayed = new TaskLifecycleAttentionSource({
    async listRecentTransitions() {
      during.abort();
      return [event];
    },
  }, sourceOptions);
  await assert.rejects(delayed.loadSignals(request, during.signal), /aborted/);
});

test("ATT-TASK-007 rejects stale task lifecycle events", async () => {
  const staleSource = new TaskLifecycleAttentionSource({
    async listRecentTransitions() {
      return [{ ...event, occurredAt: "2026-12-25T23:00:00.000Z" }];
    },
  }, { ...sourceOptions, maxEventAgeMs: 60_000 });

  await assert.rejects(
    staleSource.loadSignals(request, new AbortController().signal),
    /stale transition event/,
  );
});

test("ATT-TASK-008 rejects future-dated task lifecycle events beyond clock-skew tolerance", async () => {
  const futureSource = new TaskLifecycleAttentionSource({
    async listRecentTransitions() {
      return [{ ...event, occurredAt: "2026-12-26T00:07:00.000Z" }];
    },
  }, { ...sourceOptions, maxFutureSkewMs: 30_000 });

  await assert.rejects(
    futureSource.loadSignals(request, new AbortController().signal),
    /future-dated transition event/,
  );
});

test("ATT-TASK-006 connects the read-only task source through authorized COSMAXX into GOVERN", async () => {
  const source = new TaskLifecycleAttentionSource({
    async listRecentTransitions() { return [event]; },
  }, sourceOptions);
  const optimizer = new AttentionCosmaxxOptimizer({
    source,
    now: () => fixedNow,
  });
  const runtime = new CosmaxxRuntimeAdapter({
    authorization: { async authorize() { return { allowed: true }; } },
    optimizer,
    trustedAttentionOptimizer: optimizer,
    now: () => fixedNow,
  });

  const result = await runtime.evaluate(request);

  assert.equal(result.status, "completed");
  assert.equal(result.recommendations.length, 1);
  assert.equal(result.recommendations[0].domain_id, "GOVERN");
  assert.equal(result.recommendations[0].origin?.route, "ESCALATE");
  assert.equal(result.recommendations[0].requires_approval, true);
});
