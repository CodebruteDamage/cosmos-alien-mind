import { randomUUID } from "node:crypto";
import {
  createWarpGateV12WorkflowAuthorizer,
} from "@/lib/canonical-workflow-authorizer-v12";
import type { WarpGateV12Port, WarpGateV12RequestContext } from "@/lib/canonical-warp-gate-v12-adapter";
import { createTrustedWarpGateV12Port } from "./trusted-warp-gate-port";
import { createWarpGateV12HttpPort } from "./conversation-warp-gate-provider";
import { digestParameters } from "@/lib/canonical-workflow-authorizer";
import type { AuthenticatedPrincipal } from "./identity";
import type { WorkflowDefinition, WorkflowStep, PolicyDecision } from "@/lib/workflow-runtime";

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

  const verifierPort = createTrustedWarpGateV12Port(async () => {
    throw new Error("WARP GATE HTTP transport is configured separately.");
  }, env);
  const gate: WarpGateV12Port = createWarpGateV12HttpPort(config, verifierPort.verifyAndConsume);

  return createWarpGateV12WorkflowAuthorizer({
    gate,
    buildEnvelope: ({ workflow, step }) => {
      const now = new Date();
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
          idempotencyKey: `${workflow.id}:${step.id}`,
          capability: step.capability,
          action: step.kind,
          scope: [`tenant:${principal.tenantId}`, `subject:${principal.subject}`, `capability:${step.capability}`],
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
        actionId: `${workflow.id}:${step.id}`,
        excludedScope: [],
        issuer: config.issuer,
        audience: config.audience,
      };
    },
  });
}
