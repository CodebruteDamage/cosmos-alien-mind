import { randomUUID } from "node:crypto";
import {
  executeWorkflow,
  type CapabilityHandler,
  type RuntimeEvent,
  type WorkflowDefinition,
  type WorkflowRunResult,
} from "@/lib/workflow-runtime";
import type { ContinuityCheckpointV1, ContinuityEventV1 } from "@/lib/continuity/contracts";
import { NeonContinuityStore } from "@/lib/continuity/neon-store";
import type { AuthenticatedPrincipal } from "./identity";
import { createTrustedWorkflowAuthorizer, workflowIdempotencyKey } from "./trusted-workflow-authorizer";
import { createCosmosBuiltinCapabilityHandlers } from "./builtin-capability-handlers";

type ContinuityPort = Pick<NeonContinuityStore, "appendEvent" | "appendCheckpoint" | "getLatestCheckpoint">;

function mapContinuityEvent(event: RuntimeEvent): ContinuityEventV1["eventType"] {
  if (event.type === "workflow.started") return "SESSION_STARTED";
  if (event.type === "workflow.completed") return "COMPLETED";
  if (["workflow.blocked", "workflow.failed", "workflow.rejected", "step.blocked", "step.failed"].includes(event.type)) return "PAUSED";
  return "CHECKPOINTED";
}

function checkpointStatus(event: RuntimeEvent): ContinuityCheckpointV1["status"] {
  if (event.type === "workflow.completed") return "COMPLETED";
  if (["workflow.blocked", "workflow.failed", "workflow.rejected", "step.blocked", "step.failed"].includes(event.type)) return "PAUSED";
  return "ACTIVE";
}

/**
 * Single host entrypoint for the existing sequential workflow executor.
 * It binds every step to WARP GATE, persists continuity events/checkpoints
 * before advancing, and registers only bounded built-in capabilities.
 * Missing identity, authorization, or persistence dependencies fail closed.
 */
export async function runGovernedWorkflow(input: {
  workflow: WorkflowDefinition;
  handlers: Record<string, CapabilityHandler>;
  principal: AuthenticatedPrincipal;
  env?: NodeJS.ProcessEnv;
  continuityStore?: ContinuityPort;
}): Promise<WorkflowRunResult> {
  const continuity = input.continuityStore ?? new NeonContinuityStore();
  const sessionId = randomUUID();
  const correlationId = `${input.workflow.id}:${sessionId}`;
  let eventSequence = 0;
  let checkpointSequence = 0;
  const completed = new Set<string>();

  const onEvent = async (event: RuntimeEvent): Promise<void> => {
    if (event.type === "step.verified" && event.stepId) completed.add(event.stepId);
    const eventId = randomUUID();
    const evidenceRefs = Array.isArray(event.detail.evidence)
      ? event.detail.evidence.filter((value): value is string => typeof value === "string" && value.length > 0)
      : [];
    const continuityEvent: ContinuityEventV1 = {
      eventId,
      tenantId: input.principal.tenantId,
      subjectId: input.principal.subject,
      sessionId,
      sequence: ++eventSequence,
      eventType: mapContinuityEvent(event),
      occurredAt: event.at,
      correlationId,
      evidenceRefs,
      schemaVersion: 1,
    };
    await continuity.appendEvent(continuityEvent, input.principal);

    const checkpointRequired = event.type === "workflow.started" ||
      event.type === "step.verified" ||
      ["workflow.completed", "workflow.blocked", "workflow.failed", "workflow.rejected", "step.blocked", "step.failed"].includes(event.type);
    if (!checkpointRequired) return;

    const checkpoint: ContinuityCheckpointV1 = {
      checkpointId: randomUUID(),
      tenantId: input.principal.tenantId,
      subjectId: input.principal.subject,
      sessionId,
      sequence: ++checkpointSequence,
      status: checkpointStatus(event),
      objective: `Workflow ${input.workflow.id}`,
      completedStepIds: [...completed],
      pendingStepIds: input.workflow.steps.map((step) => step.id).filter((stepId) => !completed.has(stepId)),
      evidenceRefs,
      sourceEventIds: [eventId],
      createdAt: event.at,
      schemaVersion: 1,
    };
    await continuity.appendCheckpoint(checkpoint, input.principal);
  };

  const builtinHandlers = createCosmosBuiltinCapabilityHandlers(input.principal, continuity);
  const authorize = createTrustedWorkflowAuthorizer(input.principal, input.env ?? process.env);
  return executeWorkflow(input.workflow, {
    handlers: { ...input.handlers, ...builtinHandlers },
    authorize,
    makeIdempotencyKey: (workflowId, stepId) => workflowIdempotencyKey(input.principal.tenantId, input.principal.subject, workflowId, input.workflow.version, stepId),
    onEvent,
  });
}
