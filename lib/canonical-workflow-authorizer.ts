import { createHash } from "node:crypto";
import type { WorkflowDefinition, WorkflowStep, PolicyDecision } from "./workflow-runtime.ts";
import {
  CosmosExecutionEnvelopeSchema,
  type CosmosExecutionEnvelope,
} from "./contracts/cosmos-contracts.ts";
import {
  authorizeCanonicalEnvelope,
  type CanonicalWarpGatePort,
} from "./canonical-warp-gate-adapter.ts";

function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`).join(",")}}`;
}

export function digestParameters(parameters: Record<string, unknown>): string {
  return `sha256:${createHash("sha256").update(stableJson(parameters), "utf8").digest("hex")}`;
}

export type CanonicalWorkflowAuthorizerOptions = {
  gate: CanonicalWarpGatePort;
  /**
   * Host-owned builder must attach authenticated identity, tenant, task, policy,
   * and lifecycle context. Do not populate identity from model-generated claims.
   */
  buildEnvelope(input: {
    workflow: WorkflowDefinition;
    step: WorkflowStep;
  }): Promise<unknown> | unknown;
  now?: () => number;
};

/**
 * Adapts the existing bounded workflow runtime to canonical WARP GATE receipts.
 * A workflow step is authorized only when the host-built envelope exactly matches
 * the actual workflow step and its parameter digest, and WARP GATE verifies/consumes
 * the receipt. The workflow runtime remains the sole step executor.
 */
export function createCanonicalWorkflowAuthorizer(
  options: CanonicalWorkflowAuthorizerOptions,
): (step: WorkflowStep, workflow: WorkflowDefinition) => Promise<PolicyDecision> {
  return async (step, workflow) => {
    try {
      const rawEnvelope = await options.buildEnvelope({ workflow, step });
      const parsed = CosmosExecutionEnvelopeSchema.safeParse(rawEnvelope);
      if (!parsed.success) {
        return { allowed: false, reason: "Host execution envelope is invalid; workflow step blocked." };
      }
      const envelope: CosmosExecutionEnvelope = parsed.data;
      const execution = envelope.execution;

      if (
        execution.workflowId !== workflow.id ||
        execution.stepId !== step.id ||
        execution.capability !== step.capability ||
        execution.action !== step.kind ||
        envelope.classification.authorizationRisk !== step.risk ||
        execution.parametersDigest !== digestParameters(step.input)
      ) {
        return { allowed: false, reason: "Canonical execution envelope does not match the actual workflow step." };
      }

      const decision = await authorizeCanonicalEnvelope(envelope, options.gate, options.now);
      return { allowed: decision.allowed, reason: decision.reason };
    } catch {
      return { allowed: false, reason: "Canonical workflow authorization failed; execution blocked." };
    }
  };
}
