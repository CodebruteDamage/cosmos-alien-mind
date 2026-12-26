import assert from "node:assert/strict";
import test from "node:test";
import { runGovernedWorkflow } from "../../lib/cosmos/governed-workflow-runtime";
import { executeWorkflow } from "../../lib/workflow-runtime";
import { workflowIdempotencyKey } from "../../lib/cosmos/trusted-workflow-authorizer";
import type { AuthenticatedPrincipal } from "../../lib/cosmos/identity";
import type { WorkflowDefinition } from "../../lib/workflow-runtime";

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

const continuityStore = {
  appendEvent: async () => ({ eventId: "event-test" }),
  appendCheckpoint: async () => ({ checkpointId: "checkpoint-test" }),
  getLatestCheckpoint: async () => null,
};

const baseWorkflow: WorkflowDefinition = {
  id: "workflow-1",
  version: 1,
  steps: [{
    id: "step-1",
    capability: "read.profile",
    kind: "read",
    risk: "low",
    input: { subject: "user-1" },
  }],
  limits: { maxSteps: 5, maxDurationMs: 30_000, maxRetries: 0 },
};

test("governed workflow fails closed when trusted WARP GATE is not configured", async () => {
  let handlerCalled = false;
  const result = await runGovernedWorkflow({
    workflow: baseWorkflow,
    principal,
    env: { NODE_ENV: "production" } as NodeJS.ProcessEnv,
    continuityStore,
    handlers: {
      "read.profile": async () => {
        handlerCalled = true;
        return { output: {}, verified: true };
      },
    },
  });

  assert.equal(result.status, "blocked");
  assert.equal(handlerCalled, false);
  assert.match(result.error ?? "", /WARP GATE trusted runtime is not configured/);
});

test("unsupported high-risk steps are blocked before WARP GATE grant consumption", async () => {
  let handlerCalled = false;
  const workflow: WorkflowDefinition = {
    ...baseWorkflow,
    steps: [{ ...baseWorkflow.steps[0], risk: "high" }],
  };
  const result = await runGovernedWorkflow({
    workflow,
    principal,
    env: { NODE_ENV: "production" } as NodeJS.ProcessEnv,
    continuityStore,
    handlers: {
      "read.profile": async () => {
        handlerCalled = true;
        return { output: {}, verified: true };
      },
    },
  });

  assert.equal(result.status, "blocked");
  assert.equal(handlerCalled, false);
  assert.match(result.error ?? "", /non-destructive, low\/moderate-risk/);
});

test("continuity persistence failure blocks execution before the capability handler runs", async () => {
  let handlerCalled = false;
  const result = await runGovernedWorkflow({
    workflow: baseWorkflow,
    principal,
    env: { NODE_ENV: "production" } as NodeJS.ProcessEnv,
    continuityStore: {
      ...continuityStore,
      appendEvent: async () => { throw new Error("storage unavailable"); },
    },
    handlers: {
      "read.profile": async () => {
        handlerCalled = true;
        return { output: {}, verified: true };
      },
    },
  });

  assert.equal(result.status, "blocked");
  assert.equal(handlerCalled, false);
  assert.match(result.error ?? "", /Durable runtime event persistence failed/);
});

test("workflow event sink is awaited before capability execution", async () => {
  let handlerCalled = false;
  const order: string[] = [];
  const result = await executeWorkflow(baseWorkflow, {
    authorize: async () => ({ allowed: true, reason: "test grant" }),
    handlers: {
      "read.profile": async () => {
        handlerCalled = true;
        order.push("handler");
        return { output: {}, verified: true };
      },
    },
    onEvent: async (event) => {
      order.push("event:" + event.type);
    },
  });

  assert.equal(result.status, "completed");
  assert.equal(handlerCalled, true);
  assert.ok(order.indexOf("event:step.started") < order.indexOf("handler"));
  assert.ok(order.indexOf("handler") < order.indexOf("event:step.verified"));
});

test("WARP GATE and workflow handlers share a stable bounded idempotency key", () => {
  const key = workflowIdempotencyKey("tenant-1", "user-1", "workflow-1", 1, "step-1");
  assert.match(key, /^wf:[a-f0-9]{64}$/);
  assert.equal(key, workflowIdempotencyKey("tenant-1", "user-1", "workflow-1", 1, "step-1"));
  assert.notEqual(key, workflowIdempotencyKey("tenant-2", "user-1", "workflow-1", 1, "step-1"));
});
