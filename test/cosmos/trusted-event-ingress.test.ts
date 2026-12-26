import test from "node:test";
import assert from "node:assert/strict";
import { ingestTrustedEvent, type TrustedEventIngressPorts } from "../../lib/cosmos/trusted-event-ingress";
import type { AuthenticatedPrincipal } from "../../lib/cosmos/identity";
import type { AttentionSignal } from "../../lib/cosmos/attention-engine";

const principal: AuthenticatedPrincipal = {
  subject: "user-1", tenantId: "tenant-1", issuer: "https://identity.example",
  roles: ["user"], scopes: ["events:read"], issuedAt: "2026-12-26T00:00:00.000Z",
  expiresAt: "2026-12-27T00:00:00.000Z", authorizationRef: "session-1",
};
const signal: AttentionSignal = {
  id: "evt-1", title: "Trusted event", relevance: 80, urgency: 50, impact: 40,
  risk: "moderate", confidence: 0.8, sourceStatus: "healthy",
  observedAt: "2026-12-26T00:00:00.000Z", contextRefs: [], evidenceRefs: [],
};
const envelope = (overrides: Record<string, unknown> = {}) => ({
  schema: "cosmos.trusted-event.v1", eventId: "evt-1", eventType: "status.changed",
  source: { sourceId: "connector-1", sourceType: "test" },
  scope: { tenantId: "tenant-1", subjectId: "user-1" },
  occurredAt: "2026-12-26T00:00:00.000Z", receivedAt: "2026-12-26T00:00:00.000Z",
  classification: "internal", payload: { status: "ok" },
  provenance: { contentDigest: `sha256:${"a".repeat(64)}`, evidenceRefs: ["evidence://event/1"] },
  ...overrides,
});
function ports(overrides: Partial<TrustedEventIngressPorts> = {}): TrustedEventIngressPorts {
  return {
    verifySource: async () => ({ sourceId: "connector-1", tenantId: "tenant-1", subjectId: "user-1" }),
    claimEvent: async () => true,
    purify: async () => ({ ok: true, attentionSignal: signal, evidenceRefs: ["evidence://purify/1"] }),
    appendAudit: async () => undefined,
    ...overrides,
  };
}
const fixedNow = () => Date.parse("2026-12-26T00:01:00.000Z");
const call = (rawEnvelope: unknown, p = ports()) =>
  ingestTrustedEvent({ rawEnvelope, principal, correlationId: "trace-1" }, p, fixedNow);

test("accepts a verified, tenant-bound, PURIFY-approved event and routes it through ATTENTION", async () => {
  const result = await call(envelope());
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.report.itemCount, 1);
    assert.equal(result.report.governance.executionAuthorized, false);
    assert.ok(result.report.items[0].evidenceRefs.includes("evidence://event/1"));
  }
});

test("rejects malformed envelopes and oversized payloads", async () => {
  assert.deepEqual(await call({ ...envelope(), schema: "wrong" }).then(r => r.ok), false);
  assert.equal((await call(envelope({ payload: { blob: "x".repeat(33_000) } }))).ok, false);
});

test("rejects cross-tenant and cross-subject scope spoofing", async () => {
  assert.equal((await call(envelope({ scope: { tenantId: "tenant-2", subjectId: "user-1" } }))).ok, false);
  assert.equal((await call(envelope({ scope: { tenantId: "tenant-1", subjectId: "user-2" } }))).ok, false);
});

test("rejects an untrusted or mismatched source", async () => {
  const result = await call(envelope(), ports({ verifySource: async () => null }));
  assert.deepEqual(result.ok, false);
});

test("rejects duplicate or replayed events", async () => {
  const result = await call(envelope(), ports({ claimEvent: async () => false }));
  assert.deepEqual(result, { ok: false, reason: "DUPLICATE_OR_REPLAYED_EVENT", correlationId: "trace-1" });
});

test("PURIFY-blocked events never reach ATTENTION", async () => {
  let auditCount = 0;
  const result = await call(envelope(), ports({
    purify: async () => ({ ok: false, reason: "sensitive-content" }),
    appendAudit: async () => { auditCount++; },
  }));
  assert.deepEqual(result.ok, false);
  assert.equal(auditCount, 1);
});

test("fails closed when source verification, replay protection, PURIFY or audit is unavailable", async () => {
  assert.equal((await call(envelope(), ports({ verifySource: async () => { throw new Error("offline"); } }))).ok, false);
  assert.equal((await call(envelope(), ports({ claimEvent: async () => { throw new Error("offline"); } }))).ok, false);
  assert.equal((await call(envelope(), ports({ purify: async () => { throw new Error("offline"); } }))).ok, false);
  assert.equal((await call(envelope(), ports({ appendAudit: async () => { throw new Error("offline"); } }))).ok, false);
});

test("preserves non-authorizing WARP GATE governance", async () => {
  const result = await call(envelope());
  assert.equal(result.ok && result.report.governance.authorizationAuthority, "WARP GATE");
  assert.equal(result.ok && result.report.governance.executionAuthorized, false);
});
