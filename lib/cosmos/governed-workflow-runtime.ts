import { randomUUID } from "node:crypto";
import {
  executeWorkflow,
  type CapabilityHandler,
  type WorkflowDefinition,
  type WorkflowRunResult,
} from "@/lib/workflow-runtime";
import type { AuthenticatedPrincipal } from "./identity";
import { createTrustedWorkflowAuthorizer } from "./trusted-workflow-authorizer";

/**
 * Single host entrypoint for the existing sequential workflow executor.
 * WARP GATE authorization is mandatory and fail-closed; capability handlers
 * remain explicitly registered and postconditions must return verified=true.
 */
export async function runGovernedWorkflow(input: {
  workflow: WorkflowDefinition;
  handlers: Record<string, CapabilityHandler>;
  principal: AuthenticatedPrincipal;
  env?: NodeJS.ProcessEnv;
}): Promise<WorkflowRunResult> {
  const runId = randomUUID();
  const authorize = createTrustedWorkflowAuthorizer(input.principal, input.env ?? process.env);
  return executeWorkflow(input.workflow, {
    handlers: input.handlers,
    authorize,
    makeIdempotencyKey: (workflowId, stepId) => `${runId}:${workflowId}:${stepId}`,
  });
}
