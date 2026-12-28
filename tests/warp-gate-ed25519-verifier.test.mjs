import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { createEd25519WarpGateVerifier } from "../lib/cosmos/warp-gate-ed25519-verifier.ts";

const now = Date.parse("2026-12-20T12:00:00.000Z");
const claims = {
  schemaVersion: "1.2", issuer: "https://warp-gate.internal", audience: "cosmos-executor", grantId: "grant-001",
  subject: { actorId: "actor-1", tenantId: "tenant-1", sessionReference: "session-1" },
  request: { requestId: "request-1", requestNonce: "nonce-1" },
  execution: { executionId: "exec-1", taskId: "task-1", workflowId: "workflow-1", stepId: "step-1", correlationId: "corr-1", traceId: "trace-1", idempotencyKey: "idem-1" },
  operation: { capability: "conversation.read", actionId: "conversation.read", actionVerb: "read", targetScope: ["conversation:tenant-1"], excludedScope: [], parametersDigest: `sha256:${"a".repeat(64)}` },
  governance: { policyVersion: "p4.1", risk: "low" },
  validity: { issuedAt: "2026-12-20T11:59:00.000Z", expiresAt: "2026-12-20T12:05:00.000Z", singleUse: true },
};

function makeToken(privateKey, payload = claims, header = { alg: "EdDSA", typ: "JWT" }) {
  const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const h = b64(header); const p = b64(payload);
  const input = Buffer.from(`${h}.${p}`, "ascii");
  return `${h}.${p}.${sign(null, input, privateKey).toString("base64url")}`;
}

function setup() {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const consumed = new Set();
  const replayStore = { async consumeOnce(input) {
    const key = `${input.grantId}:${input.tenantId}:${input.requestNonce}`;
    if (consumed.has(key)) return false;
    consumed.add(key); return true;
  }};
  const verifier = createEd25519WarpGateVerifier({
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }),
    issuer: claims.issuer, audience: claims.audience, replayStore, now: () => now,
  });
  const expected = claims;
  return { verifier, expected, privateKey };
}

test("accepts valid Ed25519 grant and consumes it once", async () => {
  const { verifier, expected, privateKey } = setup();
  assert.deepEqual(await verifier({ signedGrant: makeToken(privateKey), expected }), { valid: true });
});
test("rejects untrusted signing key", async () => {
  const { verifier, expected } = setup();
  const attacker = generateKeyPairSync("ed25519");
  assert.equal((await verifier({ signedGrant: makeToken(attacker.privateKey), expected })).valid, false);
});
test("rejects algorithm downgrade and malformed token", async () => {
  const { verifier, expected, privateKey } = setup();
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, claims, { alg: "none", typ: "JWT" }), expected })).valid, false);
  assert.equal((await verifier({ signedGrant: "bad.token", expected })).valid, false);
});

test("rejects unsupported JOSE header parameters", async () => {
  const { verifier, expected, privateKey } = setup();
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, claims, { alg: "EdDSA", typ: "JWT", crit: ["b64"], b64: false }), expected })).valid, false);
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, claims, { alg: "EdDSA", typ: "JWT", kid: "unconfigured-key" }), expected })).valid, false);
});
test("rejects expired grant", async () => {
  const { verifier, expected, privateKey } = setup();
  const expired = { ...claims, validity: { ...claims.validity, expiresAt: "2026-12-20T11:59:59.000Z" } };
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, expired), expected: { ...expected, validity: expired.validity } })).valid, false);
});
test("rejects duplicate grant or nonce consumption", async () => {
  const { verifier, expected, privateKey } = setup();
  const token = makeToken(privateKey);
  assert.equal((await verifier({ signedGrant: token, expected })).valid, true);
  assert.equal((await verifier({ signedGrant: token, expected })).valid, false);
});
test("rejects issuer/audience drift", async () => {
  const { verifier, expected, privateKey } = setup();
  const wrong = { ...claims, issuer: "https://untrusted.invalid" };
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, wrong), expected: { ...expected, issuer: wrong.issuer } })).valid, false);
});


test("rejects a grant whose signed claims do not exactly match the expected binding", async () => {
  const { verifier, expected, privateKey } = setup();
  const altered = { ...claims, operation: { ...claims.operation, capability: "conversation.write" } };
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, altered), expected })).valid, false);
});
test("rejects a grant issued too far in the future", async () => {
  const { verifier, expected, privateKey } = setup();
  const future = { ...claims, validity: { ...claims.validity, issuedAt: "2026-12-20T12:02:00.000Z" } };
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, future), expected: { ...expected, validity: future.validity } })).valid, false);
});
test("rejects grants that are not explicitly single-use", async () => {
  const { verifier, expected, privateKey } = setup();
  const reusable = { ...claims, validity: { ...claims.validity, singleUse: false } };
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, reusable), expected: { ...expected, validity: reusable.validity } })).valid, false);
});
test("fails closed when durable replay consumption throws", async () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const verifier = createEd25519WarpGateVerifier({
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }),
    issuer: claims.issuer, audience: claims.audience,
    replayStore: { async consumeOnce() { throw new Error("database unavailable"); } },
    now: () => now
  });
  assert.equal((await verifier({ signedGrant: makeToken(privateKey), expected: claims })).valid, false);
});


test("rejects a grant whose signed claims do not exactly match the expected binding", async () => {
  const { verifier, expected, privateKey } = setup();
  const altered = { ...claims, operation: { ...claims.operation, capability: "conversation.write" } };
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, altered), expected })).valid, false);
});
test("rejects a grant issued too far in the future", async () => {
  const { verifier, expected, privateKey } = setup();
  const future = { ...claims, validity: { ...claims.validity, issuedAt: "2026-12-20T12:02:00.000Z" } };
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, future), expected: { ...expected, validity: future.validity } })).valid, false);
});
test("rejects grants that are not explicitly single-use", async () => {
  const { verifier, expected, privateKey } = setup();
  const reusable = { ...claims, validity: { ...claims.validity, singleUse: false } };
  assert.equal((await verifier({ signedGrant: makeToken(privateKey, reusable), expected: { ...expected, validity: reusable.validity } })).valid, false);
});
test("fails closed when durable replay consumption throws", async () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const verifier = createEd25519WarpGateVerifier({
    publicKeyPem: publicKey.export({ type: "spki", format: "pem" }),
    issuer: claims.issuer, audience: claims.audience,
    replayStore: { async consumeOnce() { throw new Error("database unavailable"); } },
    now: () => now
  });
  assert.equal((await verifier({ signedGrant: makeToken(privateKey), expected: claims })).valid, false);
});
