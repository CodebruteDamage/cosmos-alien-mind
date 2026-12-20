import test from "node:test";
import assert from "node:assert/strict";
import { executeWorkflow, type WorkflowDefinition } from "../lib/workflow-runtime.ts";
import { createCanonicalWorkflowAuthorizer, digestParameters } from "../lib/canonical-workflow-authorizer.ts";
import { digestScope, type CanonicalWarpGatePort } from "../lib/canonical-warp-gate-adapter.ts";

const fixedNow = Date.parse("2026-12-20T10:00:00.000Z");
const workflow: WorkflowDefinition = {
  id: "canonical-flow",
  version: 1,
  limits: { maxSteps: 3, maxDurationMs: 5000, maxRetries: 0 },
  steps: [{
    id: "health-read",
    capability: "service.health.read",
    kind: "read",
    risk: "low",
    input: { service: "api", region: "apac" },
  }],
};

function makeEnvelope({ workflow: wf, step }: { workflow: WorkflowDefinition; step: WorkflowDefinition["steps"][number] }) {
  return {
    schemaVersion: "1.0",
    identity: {
      actorId: "authenticated-user-1",
      tenantId: "tenant-1",
      identityProvider: "trusted-idp",
      authenticatedAt: "2026-12-20T09:00:00.000Z",
      sessionReference: "session-1",
    },
    objective: { description: "Read service health", owner: "cosmos-core", acceptanceCriteria: ["verified health"] },
    execution: {
      taskId: "task-1",
      workflowId: wf.id,
      stepId: step.id,
      correlationId: "corr-1",
      idempotencyKey: "idem-1",
      capability: step.capability,
      action: step.kind,
      scope: ["service:health", "tenant:tenant-1"],
      parametersDigest: digestParameters(step.input),
    },
    classification: { taskRisk: "read_only", authorizationRisk: step.risk },
    evidence: [],
    governance: { policyVersion: "warp-policy-v1" },
    lifecycle: { state: "authorized", version: 1 },
  };
}

function makeGate(): CanonicalWarpGatePort & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    authorize: async ({ envelope }) => {
      calls.push("authorize");
      const e = envelope.execution;
      return {
        receiptId: "receipt-1",
        issuer: "warp-gate",
        subject: { actorId: envelope.identity.actorId, tenantId: envelope.identity.tenantId },
        binding: {
          taskId: e.taskId,
          workflowId: e.workflowId,
          stepId: e.stepId,
          capability: e.capability,
          action: e.action,
          scopeDigest: digestScope(e.scope),
          parametersDigest: e.parametersDigest,
          policyVersion: envelope.governance.policyVersion,
          authorizationRisk: envelope.classification.authorizationRisk,
        },
        issuedAt: "2026-12-20T09:59:00.000Z",
        expiresAt: "2026-12-20T10:05:00.000Z",
        nonce: "nonce-1",
        signature: "mock-signature",
      };
    },
    verifyAndConsume: async () => {
      calls.push("verify-and-consume");
      return { valid: true, reason: "mock host accepted receipt" };
    },
  };
}

test("workflow runtime verifies canonical WARP GATE receipt before invoking handler", async () => {
  const gate = makeGate();
  const authorizer = createCanonicalWorkflowAuthorizer({
    gate,
    buildEnvelope: makeEnvelope,
    now: () => fixedNow,
  });
  const result = await executeWorkflow(workflow, {
    authorize: authorizer,
    handlers: {
      "service.health.read": async () => {
        gate.calls.push("handler");
        return { output: { healthy: true }, verified: true };
      },
    },
  });
  assert.equal(result.status, "completed");
  assert.deepEqual(gate.calls, ["authorize", "verify-and-consume", "handler"]);
});

test("workflow runtime blocks parameter substitution before requesting authorization", async () => {
  const gate = makeGate();
  const authorizer = createCanonicalWorkflowAuthorizer({
    gate,
    buildEnvelope: ({ workflow: wf, step }) => ({
      ...makeEnvelope({ workflow: wf, step }),
      execution: { ...makeEnvelope({ workflow: wf, step }).execution, parametersDigest: `sha256:${"b".repeat(64)}` },
    }),
    now: () => fixedNow,
  });
  let invoked = false;
  const result = await executeWorkflow(workflow, {
    authorize: authorizer,
    handlers: { "service.health.read": async () => { invoked = true; return { output: {}, verified: true }; } },
  });
  assert.equal(result.status, "blocked");
  assert.equal(invoked, false);
  assert.deepEqual(gate.calls, []);
});

test("workflow runtime blocks a receipt verification failure before handler execution", async () => {
  const gate = makeGate();
  gate.verifyAndConsume = async () => {
    gate.calls.push("verify-and-consume");
    return { valid: false, reason: "replayed nonce" };
  };
  const result = await executeWorkflow(workflow, {
    authorize: createCanonicalWorkflowAuthorizer({ gate, buildEnvelope: makeEnvelope, now: () => fixedNow }),
    handlers: { "service.health.read": async () => { gate.calls.push("handler"); return { output: {}, verified: true }; } },
  });
  assert.equal(result.status, "blocked");
  assert.deepEqual(gate.calls, ["authorize", "verify-and-consume"]);
});

test("workflow runtime still requires verified postconditions after authorization", async () => {
  const gate = makeGate();
  const result = await executeWorkflow(workflow, {
    authorize: createCanonicalWorkflowAuthorizer({ gate, buildEnvelope: makeEnvelope, now: () => fixedNow }),
    handlers: { "service.health.read": async () => ({ output: { healthy: true }, verified: false }) },
  });
  assert.equal(result.status, "failed");
  assert.match(result.error ?? "", /postcondition verification/i);
});
