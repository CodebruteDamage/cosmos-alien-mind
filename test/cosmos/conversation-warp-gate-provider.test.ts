import assert from "node:assert/strict";
import test from "node:test";
import {
  createConversationWarpGateProvider,
  createWarpGateV12HttpPort,
} from "../../lib/cosmos/conversation-warp-gate-provider";
import type { WarpGateV12Port } from "../../lib/canonical-warp-gate-v12-adapter";
import type { AuthenticatedPrincipal } from "../../lib/cosmos/identity";

const principal: AuthenticatedPrincipal = {
  subject: "user-1",
  tenantId: "tenant-1",
  issuer: "https://auth.example.test",
  roles: ["authenticated"],
  scopes: [],
  issuedAt: "2026-12-26T00:00:00.000Z",
  expiresAt: "2026-12-27T00:00:00.000Z",
  authorizationRef: "session-1",
};

test("conversation provider binds identity, tenant, operation and resource into a v1.2 request", async () => {
  let received: unknown;
  const gate: WarpGateV12Port = {
    async authorize({ request }) {
      received = request;
      return {};
    },
    async verifyAndConsume() {
      return { valid: false, reason: "not reached" };
    },
  };
  const provider = createConversationWarpGateProvider(gate, {
    issuer: "https://warp.example.test",
    audience: "cosmos-executor",
    policyVersion: "policy-v1",
  }, () => Date.parse("2026-12-26T01:00:00.000Z"));

  const decision = await provider.authorize({
    principal,
    operation: "conversation.create",
    resource: "conversation",
  });

  assert.equal(decision.allow, false, "malformed or unsigned issuer output must fail closed");
  const request = received as Record<string, unknown>;
  assert.equal(request.capability, "conversation");
  assert.equal(request.actionVerb, "write");
  assert.equal(request.actionId, "conversation.create");
  assert.deepEqual(request.targetScope, ["tenant:tenant-1", "subject:user-1", "conversation"].sort());
  assert.equal(request.risk, "moderate");
  assert.ok(typeof request.requestNonce === "string" && request.requestNonce.length > 10);
});

test("HTTP issuer adapter sends only server-configured bearer credentials and rejects redirects", async () => {
  let captured: RequestInit | undefined;
  const port = createWarpGateV12HttpPort({
    authorizeUrl: "https://warp.example.test/v1/authorize",
    serviceToken: "server-only-token-with-sufficient-length-123",
    issuer: "https://warp.example.test",
    audience: "cosmos-executor",
    policyVersion: "policy-v1",
  }, async () => ({ valid: false }), async (_input, init) => {
    captured = init;
    return new Response(JSON.stringify({ schemaVersion: "1.2" }), {
      status: 200,
      headers: { "content-type": "application/json", "content-length": "24" },
    });
  });

  await port.authorize({
    request: {
      requestId: "request-1", requestNonce: "nonce-1", executionId: "execution-1",
      capability: "conversation", actionId: "conversation.read", actionVerb: "read",
      parametersDigest: `sha256:${"a".repeat(64)}`, taskId: "task-1",
      workflowId: "workflow-1", stepId: "step-1", correlationId: "corr-1",
      targetScope: ["tenant:tenant-1"], excludedScope: [], risk: "low",
      policyVersion: "policy-v1", idempotencyKey: "idem-1", traceId: "trace-1",
      deadline: "2026-12-26T01:00:30.000Z",
    },
  });

  const headers = new Headers(captured?.headers);
  assert.equal(headers.get("authorization"), "Bearer server-only-token-with-sufficient-length-123");
  assert.equal(captured?.redirect, "error");
  assert.equal(captured?.cache, "no-store");
});
