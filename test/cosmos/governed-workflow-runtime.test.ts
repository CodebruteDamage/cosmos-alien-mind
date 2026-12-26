import assert from "node:assert/strict";
import test from "node:test";
import { runGovernedWorkflow } from "../../lib/cosmos/governed-workflow-runtime";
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
