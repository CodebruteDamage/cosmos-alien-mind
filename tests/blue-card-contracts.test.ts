import test from "node:test";
import assert from "node:assert/strict";
import { authorizeBlueOperation, validateBlueTarget } from "../lib/blue-card/contracts";

const context = {
  requestId: "11111111-1111-4111-8111-111111111111",
  principalId: "principal-1",
  sessionId: "22222222-2222-4222-8222-222222222222",
  policyDecisionId: "decision-1",
  idempotencyKey: "33333333-3333-4333-8333-333333333333",
  deadlineMs: 5000,
};
const decision = {
  decisionId: "decision-1",
  principalId: "principal-1",
  sessionId: context.sessionId,
  capability: "browser.read" as const,
  allowedOrigins: ["https://example.com"],
  expiresAt: "2030-01-01T00:00:00.000Z",
  maxActions: 10,
  maxNavigationHops: 3,
  maxResponseBytes: 100_000,
  maxTextChars: 1000,
  maxSessionDurationSeconds: 120,
};

test("allows a scoped HTTPS navigation", () => {
  const result = authorizeBlueOperation({
    context, decision,
    operation: { kind: "navigate", url: "https://example.com/path" },
    now: Date.parse("2029-01-01T00:00:00.000Z"),
  });
  assert.deepEqual(result, { allowed: true, targetOrigin: "https://example.com" });
});

test("rejects expired policy decisions", () => {
  const result = authorizeBlueOperation({
    context, decision,
    operation: { kind: "snapshot", maxChars: 100 },
    now: Date.parse("2031-01-01T00:00:00.000Z"),
  });
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "POLICY_EXPIRED");
});

test("rejects principal or session mismatch", () => {
  const result = authorizeBlueOperation({
    context, decision: { ...decision, principalId: "other" },
    operation: { kind: "snapshot", maxChars: 100 },
    now: Date.parse("2029-01-01T00:00:00.000Z"),
  });
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "SESSION_NOT_OWNED");
});

test("rejects an origin outside the WARP GATE decision", () => {
  const result = validateBlueTarget("https://outside.example/", decision.allowedOrigins);
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "ORIGIN_NOT_ALLOWED");
});

test("rejects non-HTTPS schemes", () => {
  const result = validateBlueTarget("http://example.com/", ["http://example.com"]);
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "URL_BLOCKED");
});

test("rejects loopback, private IP literals, and local hostnames", () => {
  for (const url of ["https://127.0.0.1/", "https://192.168.1.2/", "https://localhost/", "https://service.internal/"]) {
    const result = validateBlueTarget(url, [new URL(url).origin]);
    assert.equal(result.allowed, false, url);
  }
});

test("rejects URL credentials", () => {
  const result = validateBlueTarget("https://user:pass@example.com/", ["https://example.com"]);
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.equal(result.code, "URL_BLOCKED");
});

test("bounds snapshot text to the policy maximum", () => {
  const result = authorizeBlueOperation({
    context, decision,
    operation: { kind: "snapshot", maxChars: 5000 },
    now: Date.parse("2029-01-01T00:00:00.000Z"),
  });
  assert.deepEqual(result, { allowed: true, boundedMaxChars: 1000 });
});

test("rejects unknown and mutating operations", () => {
  const result = authorizeBlueOperation({
    context, decision,
    operation: { kind: "click", selector: "#submit" },
    now: Date.parse("2029-01-01T00:00:00.000Z"),
  });
  assert.equal(result.allowed, false);
});
