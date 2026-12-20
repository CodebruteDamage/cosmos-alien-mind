import test from "node:test";
import assert from "node:assert/strict";
import { authorizeCanonicalEnvelope, digestScope } from "../lib/canonical-warp-gate-adapter.ts";

const now = Date.parse("2026-12-20T10:00:00.000Z");
const sha = `sha256:${"a".repeat(64)}`;
const envelope = {
  schemaVersion: "1.0",
  identity: { actorId: "actor-1", tenantId: "tenant-1", identityProvider: "idp-1", authenticatedAt: "2026-12-20T09:00:00.000Z", sessionReference: "session-1" },
  objective: { description: "Read health", owner: "cosmos", acceptanceCriteria: ["verified result"] },
  execution: { taskId: "task-1", workflowId: "workflow-1", stepId: "step-1", correlationId: "corr-1", idempotencyKey: "idem-1", capability: "health.read", action: "read", scope: ["service:health", "tenant:1"], parametersDigest: sha },
  classification: { taskRisk: "read_only", authorizationRisk: "low" },
  evidence: [],
  governance: { policyVersion: "policy-1" },
  lifecycle: { state: "created", version: 1 },
};
const receipt = {
  receiptId: "receipt-1", issuer: "warp-gate",
  subject: { actorId: "actor-1", tenantId: "tenant-1" },
  binding: {
    taskId: "task-1", workflowId: "workflow-1", stepId: "step-1",
    capability: "health.read", action: "read",
    scopeDigest: digestScope(envelope.execution.scope), parametersDigest: sha,
    policyVersion: "policy-1", authorizationRisk: "low",
  },
  issuedAt: "2026-12-20T09:59:00.000Z", expiresAt: "2026-12-20T10:05:00.000Z",
  nonce: "nonce-1", signature: "opaque-test-signature",
};
function gate(overrides = {}) {
  let consumed = 0;
  return {
    get consumed() { return consumed; },
    authorize: async () => overrides.rawReceipt ?? receipt,
    verifyAndConsume: async () => {
      consumed += 1;
      return overrides.verification ?? { valid: true, reason: "mock host verification" };
    },
  };
}

test("allows only a fully matching receipt after host verification and nonce consumption", async () => {
  const g = gate();
  const result = await authorizeCanonicalEnvelope(envelope, g, () => now);
  assert.equal(result.allowed, true);
  assert.equal(result.receiptId, "receipt-1");
  assert.equal(g.consumed, 1);
});

test("blocks an actor or tenant mismatch before host verification", async () => {
  const changed = structuredClone(receipt);
  changed.subject.tenantId = "tenant-other";
  const g = gate({ rawReceipt: changed });
  const result = await authorizeCanonicalEnvelope(envelope, g, () => now);
  assert.equal(result.allowed, false);
  assert.equal(g.consumed, 0);
});

test("blocks scope and parameter digest mismatches", async () => {
  const changed = structuredClone(receipt);
  changed.binding.scopeDigest = sha;
  const g = gate({ rawReceipt: changed });
  const result = await authorizeCanonicalEnvelope(envelope, g, () => now);
  assert.equal(result.allowed, false);
  assert.equal(g.consumed, 0);
});


test("blocks a parameter digest mismatch", async () => {
  const changed = structuredClone(receipt);
  changed.binding.parametersDigest = `sha256:${"b".repeat(64)}`;
  const g = gate({ rawReceipt: changed });
  const result = await authorizeCanonicalEnvelope(envelope, g, () => now);
  assert.equal(result.allowed, false);
  assert.equal(g.consumed, 0);
});

test("blocks expired receipts without consuming a nonce", async () => {
  const changed = structuredClone(receipt);
  changed.expiresAt = "2026-12-20T09:59:59.000Z";
  const g = gate({ rawReceipt: changed });
  const result = await authorizeCanonicalEnvelope(envelope, g, () => now);
  assert.equal(result.allowed, false);
  assert.equal(g.consumed, 0);
});

test("blocks host verification failure, including replay rejection", async () => {
  const g = gate({ verification: { valid: false, reason: "nonce already consumed" } });
  const result = await authorizeCanonicalEnvelope(envelope, g, () => now);
  assert.equal(result.allowed, false);
  assert.match(result.reason, /nonce already consumed/);
  assert.equal(g.consumed, 1);
});

test("blocks malformed envelopes and malformed receipts", async () => {
  const malformedEnvelope = { ...envelope, identity: undefined };
  const g1 = gate();
  assert.equal((await authorizeCanonicalEnvelope(malformedEnvelope, g1, () => now)).allowed, false);
  assert.equal(g1.consumed, 0);
  const g2 = gate({ rawReceipt: { ...receipt, signature: "" } });
  assert.equal((await authorizeCanonicalEnvelope(envelope, g2, () => now)).allowed, false);
  assert.equal(g2.consumed, 0);
});

test("scope digest is stable regardless of input ordering", () => {
  assert.equal(digestScope(["b", "a"]), digestScope(["a", "b"]));
});
