import test from "node:test";
import assert from "node:assert/strict";
import { authorizeWithWarpGateV12 } from "../lib/canonical-warp-gate-v12-adapter.ts";

const now = Date.parse("2026-12-20T10:00:00.000Z");
const sha = `sha256:${"a".repeat(64)}`;
const envelope = {
  schemaVersion: "1.0",
  identity: { actorId: "actor-1", tenantId: "tenant-1", identityProvider: "idp-1", authenticatedAt: "2026-12-20T09:00:00.000Z", sessionReference: "session-1" },
  objective: { description: "Read inventory", owner: "cosmos", acceptanceCriteria: ["verified result"] },
  execution: { taskId: "task-1", workflowId: "workflow-1", stepId: "step-1", correlationId: "corr-1", idempotencyKey: "idem-1", capability: "inventory", action: "read", scope: ["asset-A", "asset-B"], parametersDigest: sha },
  classification: { taskRisk: "read_only", authorizationRisk: "low" },
  evidence: [],
  governance: { policyVersion: "policy-1" },
  lifecycle: { state: "created", version: 1 },
};
const context = {
  executionId: "exec-1", requestId: "request-1", requestNonce: "nonce-1",
  traceId: "trace-1", deadline: "2026-12-20T10:01:00.000Z",
  actionId: "inventory.read", excludedScope: ["asset-B"],
  issuer: "cosmos-warp-gate", audience: "cosmos-executor",
};
const grant = {
  schemaVersion: "1.2",
  issuer: context.issuer,
  audience: context.audience,
  grantId: "grant-1",
  subject: { actorId: "actor-1", tenantId: "tenant-1", sessionReference: "session-1" },
  request: { requestId: "request-1", requestNonce: "nonce-1" },
  execution: { executionId: "exec-1", taskId: "task-1", workflowId: "workflow-1", stepId: "step-1", correlationId: "corr-1", traceId: "trace-1", idempotencyKey: "idem-1" },
  operation: { capability: "inventory", actionId: "inventory.read", actionVerb: "read", targetScope: ["asset-A", "asset-B"], excludedScope: ["asset-B"], parametersDigest: sha },
  governance: { policyVersion: "policy-1", risk: "low" },
  validity: { issuedAt: "2026-12-20T09:59:00.000Z", expiresAt: "2026-12-20T10:05:00.000Z", singleUse: true },
  signedGrant: "opaque.signed.grant",
};
function host(overrides = {}) {
  const calls = { requests: [], verifications: [] };
  return {
    calls,
    authorize: async ({ request }) => {
      calls.requests.push(request);
      return overrides.rawGrant ?? grant;
    },
    verifyAndConsume: async (input) => {
      calls.verifications.push(input);
      return overrides.verification ?? { valid: true };
    },
  };
}

test("maps canonical envelope into the WARP GATE v1.2 request and verifies/consumes grant", async () => {
  const h = host();
  const result = await authorizeWithWarpGateV12({ envelope, context }, h, () => now);
  assert.equal(result.allowed, true);
  assert.equal(result.grantId, "grant-1");
  assert.equal(h.calls.requests.length, 1);
  assert.equal(h.calls.requests[0].actionId, "inventory.read");
  assert.equal(h.calls.requests[0].actionVerb, "read");
  assert.equal(h.calls.requests[0].parametersDigest, sha);
  assert.equal(h.calls.verifications.length, 1);
  assert.equal(h.calls.verifications[0].expected.grantId, "grant-1");
  assert.equal(h.calls.verifications[0].signedGrant, "opaque.signed.grant");
});

test("blocks parameter substitution before verifier consumption", async () => {
  const changed = structuredClone(grant);
  changed.operation.parametersDigest = `sha256:${"b".repeat(64)}`;
  const h = host({ rawGrant: changed });
  const result = await authorizeWithWarpGateV12({ envelope, context }, h, () => now);
  assert.equal(result.allowed, false);
  assert.equal(h.calls.verifications.length, 0);
});

test("blocks action ID or verb confusion before verifier consumption", async () => {
  const changed = structuredClone(grant);
  changed.operation.actionId = "inventory.delete";
  changed.operation.actionVerb = "delete";
  const h = host({ rawGrant: changed });
  const result = await authorizeWithWarpGateV12({ envelope, context }, h, () => now);
  assert.equal(result.allowed, false);
  assert.equal(h.calls.verifications.length, 0);
});

test("blocks tenant, workflow-step and excluded-scope drift", async () => {
  for (const mutate of [
    (g) => { g.subject.tenantId = "tenant-other"; },
    (g) => { g.execution.stepId = "step-other"; },
    (g) => { g.operation.excludedScope = []; },
  ]) {
    const changed = structuredClone(grant);
    mutate(changed);
    const h = host({ rawGrant: changed });
    assert.equal((await authorizeWithWarpGateV12({ envelope, context }, h, () => now)).allowed, false);
    assert.equal(h.calls.verifications.length, 0);
  }
});

test("blocks expired grants before verifier consumption", async () => {
  const changed = structuredClone(grant);
  changed.validity.expiresAt = "2026-12-20T09:59:59.000Z";
  const h = host({ rawGrant: changed });
  const result = await authorizeWithWarpGateV12({ envelope, context }, h, () => now);
  assert.equal(result.allowed, false);
  assert.equal(h.calls.verifications.length, 0);
});

test("blocks replay or signature failure reported by trusted host", async () => {
  const h = host({ verification: { valid: false, reason: "grant already consumed" } });
  const result = await authorizeWithWarpGateV12({ envelope, context }, h, () => now);
  assert.equal(result.allowed, false);
  assert.match(result.reason, /already consumed/);
});

test("fails closed for malformed envelope, grant or incomplete host context", async () => {
  const h = host();
  assert.equal((await authorizeWithWarpGateV12({ envelope: {}, context }, h, () => now)).allowed, false);
  assert.equal((await authorizeWithWarpGateV12({ envelope, context: { ...context, requestNonce: "" } }, h, () => now)).allowed, false);
  const bad = host({ rawGrant: { ...grant, signedGrant: "" } });
  assert.equal((await authorizeWithWarpGateV12({ envelope, context }, bad, () => now)).allowed, false);
});
