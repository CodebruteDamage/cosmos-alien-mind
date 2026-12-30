import test from "node:test";
import assert from "node:assert/strict";
import { executeWorkflow } from "../lib/workflow-runtime.ts";
import { digestParameters } from "../lib/canonical-workflow-authorizer.ts";
import { createWarpGateV12WorkflowAuthorizer } from "../lib/canonical-workflow-authorizer-v12.ts";

const workflow = {
  id: "workflow-1",
  version: 1,
  steps: [{
    id: "step-1", capability: "inventory", kind: "read", risk: "low",
    input: { location: "warehouse-A" },
  }],
  limits: { maxSteps: 5, maxDurationMs: 5000, maxRetries: 0 },
};
const identity = {
  actorId: "actor-1", tenantId: "tenant-1", identityProvider: "idp-1",
  authenticatedAt: "2026-12-20T09:00:00.000Z", sessionReference: "session-1",
};
const envelope = {
  schemaVersion: "1.0",
  identity,
  objective: { description: "Read inventory", owner: "cosmos", acceptanceCriteria: ["verified inventory"] },
  execution: {
    taskId: "task-1", workflowId: "workflow-1", stepId: "step-1",
    correlationId: "correlation-1", idempotencyKey: "idem-1",
    capability: "inventory", action: "read", scope: ["asset-A"],
    parametersDigest: digestParameters(workflow.steps[0].input),
  },
  classification: { taskRisk: "read_only", authorizationRisk: "low" },
  evidence: [],
  governance: { policyVersion: "policy-1" },
  lifecycle: { state: "created", version: 1 },
};
const context = {
  executionId: "execution-1", requestId: "request-1", requestNonce: "nonce-1",
  traceId: "trace-1", deadline: "2026-12-20T10:01:00.000Z",
  actionId: "inventory.read", excludedScope: [],
  issuer: "cosmos-warp-gate", audience: "cosmos-executor",
};
function makeGate({ mutateGrant, verification, order = [] } = {}) {
  return {
    order,
    authorize: async ({ request }) => {
      order.push("authorize");
      const grant = {
        schemaVersion: "1.2",
        issuer: context.issuer,
        audience: context.audience,
        grantId: "grant-1",
        subject: {
          actorId: identity.actorId, tenantId: identity.tenantId,
          sessionReference: identity.sessionReference,
        },
        request: { requestId: request.requestId, requestNonce: request.requestNonce },
        execution: {
          executionId: request.executionId, taskId: request.taskId,
          workflowId: request.workflowId, stepId: request.stepId,
          correlationId: request.correlationId, traceId: request.traceId,
          idempotencyKey: request.idempotencyKey,
        },
        operation: {
          capability: request.capability, actionId: request.actionId,
          actionVerb: request.actionVerb, targetScope: request.targetScope,
          excludedScope: request.excludedScope, parametersDigest: request.parametersDigest,
        },
        governance: { policyVersion: request.policyVersion, risk: request.risk },
        validity: {
          issuedAt: "2026-12-20T09:59:00.000Z",
          expiresAt: "2026-12-20T10:05:00.000Z", singleUse: true,
        },
        signedGrant: "opaque.signed.grant",
      };
      return mutateGrant ? mutateGrant(grant) : grant;
    },
    verifyAndConsume: async ({ signedGrant, expected }) => {
      order.push("verify-and-consume");
      assert.equal(signedGrant, "opaque.signed.grant");
      assert.equal(expected.grantId, "grant-1");
      return verification ?? { valid: true };
    },
  };
}
function options(gate, envelopeOverride = envelope) {
  return {
    gate,
    buildEnvelope: () => envelopeOverride,
    buildRequestContext: () => context,
    now: () => Date.parse("2026-12-20T10:00:00.000Z"),
  };
}

test("workflow executes only after v1.2 grant verification and consumption", async () => {
  const order = [];
  const gate = makeGate({ order });
  const result = await executeWorkflow(workflow, {
    authorize: createWarpGateV12WorkflowAuthorizer(options(gate)),
    handlers: {
      inventory: async () => {
        order.push("handler");
        return { output: { count: 1 }, verified: true };
      },
    },
  });
  assert.equal(result.status, "completed");
  assert.deepEqual(order, ["authorize", "verify-and-consume", "handler"]);
});

test("parameter digest substitution blocks before handler execution", async () => {
  const order = [];
  const gate = makeGate({
    order,
    mutateGrant: (grant) => ({
      ...grant,
      operation: { ...grant.operation, parametersDigest: `sha256:${"b".repeat(64)}` },
    }),
  });
  const result = await executeWorkflow(workflow, {
    authorize: createWarpGateV12WorkflowAuthorizer(options(gate)),
    handlers: { inventory: async () => { order.push("handler"); return { output: {}, verified: true }; } },
  });
  assert.equal(result.status, "blocked");
  assert.deepEqual(order, ["authorize"]);
});

test("trusted verifier rejection blocks handler execution", async () => {
  const order = [];
  const gate = makeGate({ order, verification: { valid: false, reason: "grant replay detected" } });
  const result = await executeWorkflow(workflow, {
    authorize: createWarpGateV12WorkflowAuthorizer(options(gate)),
    handlers: { inventory: async () => { order.push("handler"); return { output: {}, verified: true }; } },
  });
  assert.equal(result.status, "blocked");
  assert.match(result.error, /replay detected/);
  assert.deepEqual(order, ["authorize", "verify-and-consume"]);
});

test("workflow step mismatch blocks before WARP GATE is called", async () => {
  const order = [];
  const gate = makeGate({ order });
  const changed = structuredClone(envelope);
  changed.execution.parametersDigest = `sha256:${"c".repeat(64)}`;
  const result = await executeWorkflow(workflow, {
    authorize: createWarpGateV12WorkflowAuthorizer(options(gate, changed)),
    handlers: { inventory: async () => { order.push("handler"); return { output: {}, verified: true }; } },
  });
  assert.equal(result.status, "blocked");
  assert.deepEqual(order, []);
});
