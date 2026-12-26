import { createHash, randomUUID } from "node:crypto";
import {
  createWarpGateV12WorkflowAuthorizer,
} from "@/lib/canonical-workflow-authorizer-v12";
import type { WarpGateV12Port, WarpGateV12RequestContext } from "@/lib/canonical-warp-gate-v12-adapter";
import { createTrustedWarpGateV12Port } from "./trusted-warp-gate-port";
import { createWarpGateV12HttpPort } from "./conversation-warp-gate-provider";
import { digestParameters } from "@/lib/canonical-workflow-authorizer";
import type { AuthenticatedPrincipal } from "./identity";
import type { WorkflowDefinition, WorkflowStep, PolicyDecision } from "@/lib/workflow-runtime";

export function workflowIdempotencyKey(tenantId: string, subjectId: string, workflowId: string, workflowVersion: number, stepId: string): string {
  const value = [tenantId, subjectId, workflowId, workflowVersion, stepId].join(":");
  return `wf:${createHash("sha256").update(value, "utf8").digest("hex")}`;
}

type TrustedWorkflowConfig = {
  authorizeUrl: string;
  serviceToken: string;
  issuer: string;
  audience: string;
  policyVersion: string;
};

function readConfig(env: NodeJS.ProcessEnv): TrustedWorkflowConfig | undefined {
  const authorizeUrl = env.WARP_GATE_AUTHORIZE_URL;
  const serviceToken = env.WARP_GATE_SERVICE_TOKEN;
  const issuer = env.WARP_GATE_ISSUER;
  const audience = env.WARP_GATE_AUDIENCE;
  const policyVersion = env.WARP_GATE_POLICY_VERSION;
  if (!authorizeUrl || !serviceToken || serviceToken.length < 32 ||
      !issuer || !audience || !policyVersion || !env.WARP_GATE_ED25519_PUBLIC_KEY ||
      !env.COSMOS_RUNTIME_DATABASE_URL) return undefined;
  try {
    const url = new URL(authorizeUrl);
    if (url.protocol !== "https:" && !(env.NODE_ENV !== "production" && url.hostname === "localhost" && url.protocol === "http:")) return undefined;
    if (url.username || url.password || url.hash) return undefined;
    return { authorizeUrl: url.toString(), serviceToken, issuer, audience, policyVersion };
  } catch {
    return undefined;
  }
}

function capabilityScope(step: WorkflowStep): { values: string[]; error?: string } {
  const values: string[] = [];
  const add = (label: string, value: unknown) => {
    if (typeof value !== "string" || value.trim().length === 0 || value.length > 150) {
      return false;
    }
    values.push(`${label}:${value}`);
    return true;
  };

  if (step.capability === "cosmos.neural_link.retrieve") {
    if (!add("objective", step.input.objectiveId)) return { values, error: "Neural Link retrieval requires a bounded objectiveId." };
    const classes = step.input.memoryClasses;
    const allowed = ["APPROVED_KNOWLEDGE", "TASK_CONTEXT", "EXTERNAL_EVIDENCE"];
    if (!Array.isArray(classes) || classes.length === 0 ||
        !classes.every((value) => typeof value === "string" && allowed.includes(value))) {
      return { values, error: "Neural Link retrieval memory classes are invalid or include untrusted input." };
    }
    for (const value of classes) values.push(`memory_class:${value}`);
  } else if (step.capability === "cosmos.continuity.resume") {
    if (!add("session", step.input.sessionId)) return { values, error: "Continuity resume requires a bounded sessionId." };
  } else if (step.capability === "cosmos.purification.scan") {
    if (!add("source", step.input.sourceId) || !add("item", step.input.itemId)) {
      return { values, error: "PURIFICATION requires bounded sourceId and itemId values." };
    }
  }
  return { values };
}

/**
 * Binds the existing sequential workflow executor to the trusted WARP GATE v1.2
 * issuer and the existing Ed25519/replay verifier. It does not dispatch handlers
 * itself and returns a deny policy when trusted runtime configuration is absent.
 */
export function createTrustedWorkflowAuthorizer(
  principal: AuthenticatedPrincipal,
  env: NodeJS.ProcessEnv = process.env,
): (step: WorkflowStep, workflow: WorkflowDefinition) => Promise<PolicyDecision> {
  const config = readConfig(env);
  if (!config) {
    return async () => ({ allowed: false, reason: "WARP GATE trusted runtime is not configured; workflow execution blocked." });
  }

  let gate: WarpGateV12Port;
  try {
    const verifierPort = createTrustedWarpGateV12Port(async () => {
      throw new Error("WARP GATE HTTP transport is configured separately.");
    }, env);
    gate = createWarpGateV12HttpPort(config, verifierPort.verifyAndConsume);
  } catch {
    return async () => ({ allowed: false, reason: "WARP GATE verifier configuration is invalid; workflow execution blocked." });
  }

  const authorize = createWarpGateV12WorkflowAuthorizer({
    gate,
    buildEnvelope: ({ workflow, step }) => {
      const correlationId = randomUUID();
      return {
        schemaVersion: "1.0",
        identity: {
          actorId: principal.subject,
          tenantId: principal.tenantId,
          subjectId: principal.subject,
          identityProvider: principal.issuer,
          authenticatedAt: principal.issuedAt,
          sessionReference: principal.authorizationRef,
        },
        objective: {
          description: `Execute registered workflow ${workflow.id}, step ${step.id}.`,
          owner: principal.subject,
          acceptanceCriteria: ["The registered capability handler returns a verified postcondition."],
        },
        execution: {
          taskId: workflow.id,
          workflowId: workflow.id,
          stepId: step.id,
          correlationId,
          idempotencyKey: workflowIdempotencyKey(principal.tenantId, principal.subject, workflow.id, workflow.version, step.id),
          capability: step.capability,
          action: step.kind,
          scope: [`tenant:${principal.tenantId}`, `subject:${principal.subject}`, `capability:${step.capability}`, ...capabilityScope(step).values],
          parametersDigest: digestParameters(step.input),
        },
        classification: {
          taskRisk: step.kind === "read" ? "read_only" : "side_effect",
          authorizationRisk: step.risk,
        },
        evidence: [],
        governance: { policyVersion: config.policyVersion },
        lifecycle: { state: "created", version: 1 },
      };
    },
    buildRequestContext: ({ workflow, step }): WarpGateV12RequestContext => {
      const now = Date.now();
      return {
        executionId: randomUUID(),
        requestId: randomUUID(),
        requestNonce: randomUUID(),
        traceId: randomUUID(),
        deadline: new Date(now + 30_000).toISOString(),
        actionId: step.id,
        excludedScope: [],
        issuer: config.issuer,
        audience: config.audience,
      };
    },
  });
  return async (step, workflow) => {
    const scoped = capabilityScope(step);
    if (scoped.error) return { allowed: false, reason: scoped.error };
    return authorize(step, workflow);
  };
}
