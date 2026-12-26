import test from "node:test";
import assert from "node:assert/strict";
import {
  isNextContinuitySequence,
  validateContinuityCheckpoint,
  validateContinuityEvent,
} from "../../lib/continuity/contracts";

const checkpoint = {
  checkpointId: "cp-1",
  tenantId: "tenant-1",
  subjectId: "subject-1",
  sessionId: "session-1",
  sequence: 1,
  status: "ACTIVE",
  objective: "Complete the approved work package",
  completedStepIds: ["intake"],
  pendingStepIds: ["validation"],
  evidenceRefs: ["ev-1"],
  sourceEventIds: ["evt-1"],
  createdAt: "2026-12-26T00:00:00.000Z",
  schemaVersion: 1,
};

test("accepts a valid checkpoint", () => {
  assert.deepEqual(validateContinuityCheckpoint(checkpoint), { ok: true });
});

test("rejects completed/pending step overlap", () => {
  const result = validateContinuityCheckpoint({ ...checkpoint, pendingStepIds: ["intake"] });
  assert.equal(result.ok, false);
});

test("rejects invalid sequence and missing tenant scope", () => {
  assert.equal(validateContinuityCheckpoint({ ...checkpoint, sequence: 0 }).ok, false);
  assert.equal(validateContinuityCheckpoint({ ...checkpoint, tenantId: "" }).ok, false);
});

test("enforces contiguous monotonic event sequence", () => {
  assert.equal(isNextContinuitySequence(null, 1), true);
  assert.equal(isNextContinuitySequence(1, 2), true);
  assert.equal(isNextContinuitySequence(1, 3), false);
  assert.equal(isNextContinuitySequence(1, 1), false);
});

test("validates append-only lifecycle event shape", () => {
  const event = {
    eventId: "evt-1",
    tenantId: "tenant-1",
    subjectId: "subject-1",
    sessionId: "session-1",
    sequence: 1,
    eventType: "SESSION_STARTED",
    occurredAt: "2026-12-26T00:00:00.000Z",
    correlationId: "trace-1",
    evidenceRefs: [],
    schemaVersion: 1,
  };
  assert.deepEqual(validateContinuityEvent(event), { ok: true });
  assert.equal(validateContinuityEvent({ ...event, eventType: "EXECUTE" }).ok, false);
});
