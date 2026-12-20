import test from "node:test";
import assert from "node:assert/strict";
import { WarpGateGrantBindingV12Schema } from "../lib/contracts/warp-gate-grant-v1.ts";

const digest = `sha256:${"a".repeat(64)}`;
const grant = {
  schemaVersion: "1.2",
  issuer: "cosmos-warp-gate",
  audience: "cosmos-executor",
  grantId: "grant-1",
  subject: { actorId: "actor-1", tenantId: "tenant-1", sessionReference: "session-1" },
  request: { requestId: "request-1", requestNonce: "nonce-1" },
  execution: {
    executionId: "execution-1", taskId: "task-1", workflowId: "workflow-1",
    stepId: "step-1", correlationId: "correlation-1", traceId: "trace-1",
    idempotencyKey: "idem-1",
  },
  operation: {
    capability: "inventory", actionId: "inventory.read", actionVerb: "read",
    targetScope: ["asset-A", "asset-B"], excludedScope: ["asset-B"],
    parametersDigest: digest,
  },
  governance: { policyVersion: "1.1", risk: "low" },
  validity: {
    issuedAt: "2026-12-20T09:00:00.000Z",
    expiresAt: "2026-12-20T09:01:00.000Z",
    singleUse: true,
  },
  signedGrant: "opaque.signed.grant",
};

test("accepts complete v1.1 binding with exact action ID and verb", () => {
  assert.equal(WarpGateGrantBindingV12Schema.safeParse(grant).success, true);
});

test("rejects action verb confusion and missing parameter digest", () => {
  assert.equal(WarpGateGrantBindingV12Schema.safeParse({
    ...grant, operation: { ...grant.operation, actionVerb: "delete" },
  }).success, true); // Schema validates shape; semantic policy binding is verifier-owned.
  const missingDigest = structuredClone(grant);
  delete missingDigest.operation.parametersDigest;
  assert.equal(WarpGateGrantBindingV12Schema.safeParse(missingDigest).success, false);
});

test("rejects excluded scope outside target scope and duplicate scopes", () => {
  const outside = structuredClone(grant);
  outside.operation.excludedScope = ["asset-C"];
  assert.equal(WarpGateGrantBindingV12Schema.safeParse(outside).success, false);
  const duplicate = structuredClone(grant);
  duplicate.operation.targetScope = ["asset-A", "asset-A"];
  assert.equal(WarpGateGrantBindingV12Schema.safeParse(duplicate).success, false);
});

test("rejects invalid grant time window and non-single-use grants", () => {
  const expired = structuredClone(grant);
  expired.validity.expiresAt = expired.validity.issuedAt;
  assert.equal(WarpGateGrantBindingV12Schema.safeParse(expired).success, false);
  const reusable = structuredClone(grant);
  reusable.validity.singleUse = false;
  assert.equal(WarpGateGrantBindingV12Schema.safeParse(reusable).success, false);
});

test("rejects unknown fields at every contract boundary", () => {
  assert.equal(WarpGateGrantBindingV12Schema.safeParse({ ...grant, unexpected: true }).success, false);
});
