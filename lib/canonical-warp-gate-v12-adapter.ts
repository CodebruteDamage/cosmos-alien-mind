import {
  CosmosExecutionEnvelopeSchema,
  type CosmosExecutionEnvelope,
} from "./contracts/cosmos-contracts.ts";
import {
  WarpGateGrantBindingV12Schema,
  type WarpGateGrantBindingV12,
} from "./contracts/warp-gate-grant-v1.ts";

type GrantClaims = Omit<WarpGateGrantBindingV12, "signedGrant">;

export type WarpGateV12RequestContext = {
  executionId: string;
  requestId: string;
  requestNonce: string;
  traceId: string;
  deadline: string;
  actionId: string;
  excludedScope: string[];
  issuer: string;
  audience: string;
};

export type WarpGateV12Request = {
  requestId: string;
  requestNonce: string;
  executionId: string;
  capability: string;
  actionId: string;
  actionVerb: "read" | "write" | "delete" | "external";
  parametersDigest: string;
  taskId: string;
  workflowId: string;
  stepId: string;
  correlationId: string;
  targetScope: string[];
  excludedScope: string[];
  risk: "low" | "moderate" | "high" | "critical";
  policyVersion: string;
  idempotencyKey: string;
  traceId: string;
  deadline: string;
  approvalReference?: string;
};

export type WarpGateV12Port = {
  /**
   * Trusted service adapter injects authenticated credentials from its secure
   * session context. Never accept credentials or principal claims from model input.
   * The returned normalized claims may be decoded from the signed token but remain
   * untrusted until verifyAndConsume succeeds.
   */
  authorize(input: {
    request: WarpGateV12Request;
  }): Promise<unknown>;
  /**
   * Executor-side trusted verifier MUST verify signature, issuer, audience and every
   * expected claim, then atomically consume grantId before returning valid=true.
   */
  verifyAndConsume(input: {
    signedGrant: string;
    expected: GrantClaims;
  }): Promise<{ valid: boolean; reason?: string }>;
};

export type WarpGateV12Decision = {
  allowed: boolean;
  reason: string;
  grantId?: string;
};

/** Fail-closed bridge from COSMOS envelope to the WARP GATE v1.2 request/grant model. */
export async function authorizeWithWarpGateV12(
  input: {
    envelope: unknown;
    context: WarpGateV12RequestContext;
  },
  gate: WarpGateV12Port,
  now: () => number = Date.now,
): Promise<WarpGateV12Decision> {
  const parsed = CosmosExecutionEnvelopeSchema.safeParse(input.envelope);
  if (!parsed.success) {
    return { allowed: false, reason: "Invalid COSMOS execution envelope." };
  }
  const envelope: CosmosExecutionEnvelope = parsed.data;
  const e = envelope.execution;
  const context = input.context;

  if (
    !context.executionId || !context.requestId || !context.requestNonce ||
    !context.traceId || !context.deadline || !context.actionId ||
    !context.issuer || !context.audience
  ) {
    return { allowed: false, reason: "Trusted WARP GATE request context is incomplete." };
  }
  if (context.excludedScope.some((item) => !e.scope.includes(item))) {
    return { allowed: false, reason: "Excluded scope must be contained in target scope." };
  }

  const request: WarpGateV12Request = {
    requestId: context.requestId,
    requestNonce: context.requestNonce,
    executionId: context.executionId,
    capability: e.capability,
    actionId: context.actionId,
    actionVerb: e.action,
    parametersDigest: e.parametersDigest,
    taskId: e.taskId,
    workflowId: e.workflowId,
    stepId: e.stepId,
    correlationId: e.correlationId,
    targetScope: [...e.scope].sort(),
    excludedScope: [...context.excludedScope].sort(),
    risk: envelope.classification.authorizationRisk,
    policyVersion: envelope.governance.policyVersion,
    idempotencyKey: e.idempotencyKey,
    traceId: context.traceId,
    deadline: context.deadline,
    ...(envelope.governance.approvalReference
      ? { approvalReference: envelope.governance.approvalReference }
      : {}),
  };

  try {
    const raw = await gate.authorize({ request });
    const parsedGrant = WarpGateGrantBindingV12Schema.safeParse(raw);
    if (!parsedGrant.success) {
      return { allowed: false, reason: "WARP GATE returned a malformed v1.2 grant." };
    }
    const grant = parsedGrant.data;
    const g = grant.execution;
    const op = grant.operation;
    const gov = grant.governance;
    const issued = Date.parse(grant.validity.issuedAt);
    const expires = Date.parse(grant.validity.expiresAt);
    const current = now();

    const matches =
      grant.issuer === context.issuer &&
      grant.audience === context.audience &&
      grant.subject.actorId === envelope.identity.actorId &&
      grant.subject.tenantId === envelope.identity.tenantId &&
      grant.subject.sessionReference === envelope.identity.sessionReference &&
      grant.request.requestId === request.requestId &&
      grant.request.requestNonce === request.requestNonce &&
      g.executionId === request.executionId &&
      g.taskId === request.taskId &&
      g.workflowId === request.workflowId &&
      g.stepId === request.stepId &&
      g.correlationId === request.correlationId &&
      g.traceId === request.traceId &&
      g.idempotencyKey === request.idempotencyKey &&
      op.capability === request.capability &&
      op.actionId === request.actionId &&
      op.actionVerb === request.actionVerb &&
      JSON.stringify([...op.targetScope].sort()) === JSON.stringify(request.targetScope) &&
      JSON.stringify([...op.excludedScope].sort()) === JSON.stringify(request.excludedScope) &&
      op.parametersDigest === request.parametersDigest &&
      gov.policyVersion === request.policyVersion &&
      gov.risk === request.risk &&
      gov.approvalReference === request.approvalReference &&
      Number.isFinite(issued) && Number.isFinite(expires) &&
      issued <= current && expires > current && expires > issued;

    if (!matches) {
      return { allowed: false, reason: "Signed grant claims do not match the execution request." };
    }

    const { signedGrant: _signedGrant, ...expected } = grant;
    const verification = await gate.verifyAndConsume({
      signedGrant: grant.signedGrant,
      expected,
    });
    if (!verification.valid) {
      return {
        allowed: false,
        reason: verification.reason || "WARP GATE signature verification or atomic grant consumption failed.",
      };
    }
    return {
      allowed: true,
      reason: "WARP GATE v1.2 grant verified and atomically consumed by the trusted executor host.",
      grantId: grant.grantId,
    };
  } catch {
    return { allowed: false, reason: "WARP GATE v1.2 authorization failed; execution blocked." };
  }
}
