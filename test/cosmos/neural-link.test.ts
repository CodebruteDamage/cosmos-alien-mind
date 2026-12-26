import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateNeuralLinkRecordEligibility,
  validateNeuralLinkRetrieveRequestV1,
  validateNeuralMemoryRecordV1,
  type NeuralLinkAccessContextV1,
  type NeuralMemoryRecordV1,
} from "../../lib/neural-link/contracts";

const validRecord: NeuralMemoryRecordV1 = {
  recordId: "mem-001",
  logicalRecordKey: "m6-contract-implementation",
  schemaVersion: 1,
  tenantId: "tenant-a",
  subjectId: "subject-a",
  objectiveId: "m6",
  memoryClass: "TASK_CONTEXT",
  content: "NL1 contract implementation",
  provenance: {
    sourceType: "repository",
    sourceId: "CodebruteDamage/cosmos-alien-mind",
    sourceVersion: "abc123",
    capturedAt: "2026-11-29T00:00:00.000Z",
    contentDigest: "sha256:example",
  },
  trustState: "reviewed",
  observedAt: "2026-11-28T00:00:00.000Z",
  retentionClass: "task-retained",
  createdAt: "2026-11-29T00:00:00.000Z",
  createdBy: "system:test",
  recordVersion: 1,
  sensitivityLabel: "internal",
};

const context: NeuralLinkAccessContextV1 = {
  tenantId: "tenant-a",
  subjectId: "subject-a",
  objectiveIds: ["m6"],
  allowedMemoryClasses: ["TASK_CONTEXT", "APPROVED_KNOWLEDGE"],
  purpose: "planning",
  correlationId: "trace-001",
};

test("validates a complete versioned memory record", () => {
  assert.equal(validateNeuralMemoryRecordV1(validRecord).ok, true);
});

test("rejects missing provenance and malformed confidence", () => {
  const result = validateNeuralMemoryRecordV1({
    ...validRecord,
    provenance: undefined,
    confidence: { score: 1.2, method: "", version: "" },
  });
  assert.equal(result.ok, false);
});

test("rejects unsupported schema versions and invalid record versions", () => {
  assert.equal(validateNeuralMemoryRecordV1({ ...validRecord, schemaVersion: 2, recordVersion: 0 }).ok, false);
});

test("validates bounded, unique retrieval requests", () => {
  const request = {
    objectiveId: "m6",
    query: "memory contract",
    memoryClasses: ["TASK_CONTEXT"],
    limit: 10,
    purpose: "planning",
    correlationId: "trace-001",
  };
  assert.equal(validateNeuralLinkRetrieveRequestV1(request).ok, true);
  assert.equal(validateNeuralLinkRetrieveRequestV1({ ...request, limit: 51 }).ok, false);
  assert.equal(validateNeuralLinkRetrieveRequestV1({ ...request, memoryClasses: ["TASK_CONTEXT", "TASK_CONTEXT"] }).ok, false);
});

test("denies cross-tenant and cross-subject records", () => {
  assert.deepEqual(
    evaluateNeuralLinkRecordEligibility({ ...validRecord, tenantId: "tenant-b" }, context, "2026-11-29T00:00:00.000Z"),
    { eligible: false, reason: "INVALID_SCOPE" },
  );
  assert.deepEqual(
    evaluateNeuralLinkRecordEligibility({ ...validRecord, subjectId: "subject-b" }, context, "2026-11-29T00:00:00.000Z"),
    { eligible: false, reason: "INVALID_SCOPE" },
  );
});

test("denies objective-less task context and objective mismatch", () => {
  assert.deepEqual(
    evaluateNeuralLinkRecordEligibility({ ...validRecord, objectiveId: undefined }, context, "2026-11-29T00:00:00.000Z"),
    { eligible: false, reason: "INVALID_SCOPE" },
  );
  assert.deepEqual(
    evaluateNeuralLinkRecordEligibility({ ...validRecord, objectiveId: "other" }, context, "2026-11-29T00:00:00.000Z"),
    { eligible: false, reason: "INVALID_SCOPE" },
  );
});

test("denies untrusted, rejected, superseded, and disallowed memory", () => {
  const now = "2026-11-29T00:00:00.000Z";
  assert.equal(evaluateNeuralLinkRecordEligibility({ ...validRecord, memoryClass: "UNTRUSTED_INPUT" }, context, now).eligible, false);
  assert.equal(evaluateNeuralLinkRecordEligibility({ ...validRecord, trustState: "unverified" }, context, now).eligible, false);
  assert.equal(evaluateNeuralLinkRecordEligibility({ ...validRecord, trustState: "rejected" }, context, now).eligible, false);
  assert.equal(evaluateNeuralLinkRecordEligibility({ ...validRecord, trustState: "superseded" }, context, now).eligible, false);
  assert.deepEqual(
    evaluateNeuralLinkRecordEligibility({ ...validRecord, memoryClass: "EXTERNAL_EVIDENCE" }, context, now),
    { eligible: false, reason: "CLASS_NOT_ALLOWED" },
  );
});

test("marks expired records ineligible and stale records explicitly", () => {
  const now = "2026-11-29T00:00:00.000Z";
  assert.deepEqual(
    evaluateNeuralLinkRecordEligibility({ ...validRecord, expiresAt: "2026-11-28T00:00:00.000Z" }, context, now),
    { eligible: false, reason: "EXPIRED" },
  );
  assert.deepEqual(
    evaluateNeuralLinkRecordEligibility({ ...validRecord, observedAt: "2026-09-01T00:00:00.000Z" }, context, now),
    { eligible: true, freshness: "stale" },
  );
});

test("does not let policy results create authorization or execution authority", () => {
  const result = evaluateNeuralLinkRecordEligibility(validRecord, context, "2026-11-29T00:00:00.000Z");
  assert.deepEqual(Object.keys(result).sort(), ["eligible", "freshness"]);
  assert.equal("allow" in result, false);
  assert.equal("dispatchReady" in result, false);
});
