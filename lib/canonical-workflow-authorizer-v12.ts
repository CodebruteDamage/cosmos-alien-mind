import type { WorkflowDefinition, WorkflowStep, PolicyDecision } from "./workflow-runtime.ts";
import {
  CosmosExecutionEnvelopeSchema,
  type CosmosExecutionEnvelope,
} from "./contracts/cosmos-contracts.ts";
import {
  authorizeWithWarpGateV12,
  type WarpGateV12Port,
  type WarpGateV12RequestContext,
} from "./canonical-warp-gate-v12-adapter.ts";
import { digestParameters } from "./canonical-workflow-authorizer.ts";

export type WarpGateV12WorkflowAuthorizerOptions = {
  gate: WarpGateV12Port;
  /** Host-owned: binds authenticated identity, tenant, task and lifecycle context. */
  buildEnvelope(input: {
    workflow: WorkflowDefinition;
    step: WorkflowStep;
  }): Promise<unknown> | unknown;
  /** Host-owned: supplies exact action mapping and fresh request/replay identifiers. */
  buildRequestContext(input: {
    workflow: WorkflowDefinition;
    step: WorkflowStep;
    envelope: CosmosExecutionEnvelope;
  }): Promise<WarpGateV12RequestContext> | WarpGateV12RequestContext;
  now?: () => number;
};

/** Connects the existing bounded workflow runtime to the v1.2 grant bridge. */
export function createWarpGateV12WorkflowAuthorizer(
  options: WarpGateV12WorkflowAuthorizerOptions,
): (step: WorkflowStep, workflow: WorkflowDefinition) => Promise<PolicyDecision> {
  return async (step, workflow) => {
    try {
      const rawEnvelope = await options.buildEnvelope({ workflow, step });
      const parsed = CosmosExecutionEnvelopeSchema.safeParse(rawEnvelope);
      if (!parsed.success) {
        return { allowed: false, reason: "Host execution envelope is invalid; workflow step blocked." };
      }
      const envelope = parsed.data;
      const execution = envelope.execution;

      if (
        execution.workflowId !== workflow.id ||
        execution.stepId !== step.id ||
        execution.capability !== step.capability ||
        execution.action !== step.kind ||
        envelope.classification.authorizationRisk !== step.risk ||
        execution.parametersDigest !== digestParameters(step.input)
      ) {
        return { allowed: false, reason: "Canonical envelope does not match the actual workflow step." };
      }

      const context = await options.buildRequestContext({ workflow, step, envelope });
      const decision = await authorizeWithWarpGateV12(
        { envelope, context },
        options.gate,
        options.now,
      );
      return { allowed: decision.allowed, reason: decision.reason };
    } catch {
      return { allowed: false, reason: "WARP GATE v1.2 workflow authorization failed; execution blocked." };
    }
  };
}
