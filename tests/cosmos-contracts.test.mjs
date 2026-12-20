import test from "node:test";
import assert from "node:assert/strict";
import {
  CosmosAuthorizationReceiptSchema,
  CosmosExecutionEnvelopeSchema,
  CosmosEvidenceRecordSchema,
} from "../lib/contracts/cosmos-contracts.ts";

const now = "2026-12-20T10:00:00.000Z";
const sha = `sha256:${"a".repeat(64)}`;

const validEnvelope = {
  schemaVersion: "1.0",
  identity: {
    actorId: "user-1",
    tenantId: "tenant-1",
    identityProvider: "trusted-idp",
    authenticatedAt: now,
    sessionReference: "session-1",
  },
  objective: {
    description: "Read service health",
    owner: "cosmos-core",
    acceptanceCriteria: ["Return verified health evidence"],
  },
  execution: {
    taskId: "task-1",
    workflowId: "workflow-1",
    stepId: "step-1",
    correlationId: "corr-1",
    idempotencyKey: "idem-1",
    capability: "service.health.read",
    action: "read",
    scope: ["service:health"],
    parametersDigest: sha,
  },
  classification: {
    taskRisk: "read_only",
    authorizationRisk: "low",
  },
  evidence: [],
  governance: { policyVersion: "warp-gate-policy-v1" },
  lifecycle: { state: "created", version: 1 },
};

test("accepts a structurally valid execution envelope", () => {
  assert.equal(CosmosExecutionEnvelopeSchema.safeParse(validEnvelope).success, true);
});

test("rejects an envelope without trusted identity context", () => {
  const invalid = structuredClone(validEnvelope);
  delete invalid.identity;
  assert.equal(CosmosExecutionEnvelopeSchema.safeParse(invalid).success, false);
});

test("rejects malformed parameter digests", () => {
  const invalid = structuredClone(validEnvelope);
  invalid.execution.parametersDigest = "not-a-digest";
  assert.equal(CosmosExecutionEnvelopeSchema.safeParse(invalid).success, false);
});

test("rejects unknown envelope fields", () => {
  const invalid = { ...validEnvelope, authorizationGranted: true };
  assert.equal(CosmosExecutionEnvelopeSchema.safeParse(invalid).success, false);
});

test("authorization receipt requires task, actor, tenant and action binding", () => {
  const receipt = {
    receiptId: "receipt-1",
    issuer: "warp-gate",
    subject: { actorId: "user-1", tenantId: "tenant-1" },
    binding: {
      taskId: "task-1",
      workflowId: "workflow-1",
      stepId: "step-1",
      capability: "service.health.read",
      action: "read",
      scopeDigest: sha,
      parametersDigest: sha,
      policyVersion: "policy-v1",
      authorizationRisk: "low",
    },
    issuedAt: now,
    expiresAt: "2026-12-20T10:05:00.000Z",
    nonce: "nonce-1",
    signature: "opaque-signature",
  };
  assert.equal(CosmosAuthorizationReceiptSchema.safeParse(receipt).success, true);
  const unbound = structuredClone(receipt);
  delete unbound.binding.tenantId;
  assert.equal(CosmosAuthorizationReceiptSchema.safeParse(unbound).success, false);
});

test("evidence records require a content digest and explicit trust state", () => {
  const record = {
    evidenceId: "evidence-1",
    tenantId: "tenant-1",
    source: "test-run",
    contentDigest: sha,
    capturedAt: now,
    trustState: "unverified",
    provenance: { method: "sha256-content-hash" },
    correlationId: "corr-1",
  };
  assert.equal(CosmosEvidenceRecordSchema.safeParse(record).success, true);
  const missingDigest = { ...record, contentDigest: "unknown" };
  assert.equal(CosmosEvidenceRecordSchema.safeParse(missingDigest).success, false);
});
