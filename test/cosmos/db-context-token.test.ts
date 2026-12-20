import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { verifyDbContextToken, type DbContextAction } from "../../lib/cosmos/db-context-token";

const KEY = Buffer.alloc(32, 7);
const NOW = 1_800_000_000;
const expected = {
  issuer: "https://warp-gate.cosmos.internal",
  audience: "cosmos-neon-database",
  subject: "user-a",
  tenantId: "tenant-a",
  action: "conversation:read" as DbContextAction,
  resource: "conversation:123",
  policyVersion: "policy-v1",
};
const options = { keys: { "test-key-1": KEY }, nowSeconds: NOW };

function token(overrides: Record<string, unknown> = {}, headerOverrides: Record<string, unknown> = {}) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT", kid: "test-key-1", ...headerOverrides })).toString("base64url");
  const claims = {
    iss: expected.issuer, aud: expected.audience, sub: expected.subject,
    tid: expected.tenantId, act: expected.action, rsc: expected.resource,
    iat: NOW - 1, exp: NOW + 30, jti: "nonce-0123456789", pv: "policy-v1",
    ...overrides,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signature = createHmac("sha256", KEY).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${signature}`;
}

test("accepts a correctly signed assertion bound to the exact operation", () => {
  const result = verifyDbContextToken(token(), expected, options);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.claims.tenantId, "tenant-a");
});

test("rejects malformed token", () => {
  assert.deepEqual(verifyDbContextToken("not-a-token", expected, options), { ok: false, reason: "MALFORMED" });
});

test("rejects forged signature", () => {
  const parts = token().split(".");
  parts[2] = Buffer.alloc(32, 9).toString("base64url");
  assert.deepEqual(verifyDbContextToken(parts.join("."), expected, options), { ok: false, reason: "BAD_SIGNATURE" });
});

test("rejects unknown signing key", () => {
  const signed = token({}, { kid: "missing-key" });
  assert.deepEqual(verifyDbContextToken(signed, expected, options), { ok: false, reason: "UNKNOWN_KEY" });
});

test("rejects expired assertion", () => {
  assert.deepEqual(verifyDbContextToken(token({ exp: NOW - 10 }), expected, options), { ok: false, reason: "EXPIRED" });
});

test("rejects excessive assertion lifetime", () => {
  assert.deepEqual(verifyDbContextToken(token({ exp: NOW + 300 }), expected, options), { ok: false, reason: "LIFETIME_TOO_LONG" });
});

test("rejects tenant, subject, action, resource and policy substitution", () => {
  for (const override of [
    { tid: "tenant-b" }, { sub: "user-b" }, { act: "conversation:delete" },
    { rsc: "conversation:other" }, { pv: "policy-v2" },
  ]) {
    assert.deepEqual(verifyDbContextToken(token(override), expected, options), { ok: false, reason: "BINDING_MISMATCH" });
  }
});

test("rejects future-issued assertion outside clock skew", () => {
  assert.deepEqual(verifyDbContextToken(token({ iat: NOW + 20 }), expected, options), { ok: false, reason: "NOT_YET_VALID" });
});

test("rejects non-HS256 algorithm headers", () => {
  const signed = token({}, { alg: "none" });
  assert.deepEqual(verifyDbContextToken(signed, expected, options), { ok: false, reason: "UNSUPPORTED_ALGORITHM" });
});
