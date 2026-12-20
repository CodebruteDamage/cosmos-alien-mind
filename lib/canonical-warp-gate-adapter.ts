import { createHash } from "node:crypto";
import {
  CosmosAuthorizationReceiptSchema,
  CosmosExecutionEnvelopeSchema,
  type CosmosAuthorizationReceipt,
  type CosmosExecutionEnvelope,
} from "./contracts/cosmos-contracts.ts";

export type CanonicalGrantVerification = {
  valid: boolean;
  reason: string;
};

export type CanonicalWarpGatePort = {
  /** Returns a signed receipt issued by the authoritative WARP GATE policy service. */
  authorize(input: { envelope: CosmosExecutionEnvelope }): Promise<unknown>;
  /**
   * Trusted host implementation MUST verify issuer/signature and all receipt claims,
   * then atomically consume the nonce. A non-atomic check is not acceptable.
   */
  verifyAndConsume(input: {
    receipt: CosmosAuthorizationReceipt;
    expected: CosmosAuthorizationReceipt["binding"] & {
      actorId: string;
      tenantId: string;
    };
  }): Promise<CanonicalGrantVerification>;
};

export type CanonicalAuthorizationDecision = {
  allowed: boolean;
  reason: string;
  receiptId?: string;
};

/** Stable SHA-256 of a sorted, JSON-encoded scope list. */
export function digestScope(scope: string[]): string {
  const canonical = JSON.stringify([...scope].sort());
  return `sha256:${createHash("sha256").update(canonical, "utf8").digest("hex")}`;
}

/**
 * Canonical envelope → WARP GATE adapter.
 * Structural checks and claim comparisons are local; cryptographic verification,
 * issuer trust and atomic replay protection remain mandatory host responsibilities.
 */
export async function authorizeCanonicalEnvelope(
  input: unknown,
  gate: CanonicalWarpGatePort,
  now: () => number = Date.now,
): Promise<CanonicalAuthorizationDecision> {
  const parsedEnvelope = CosmosExecutionEnvelopeSchema.safeParse(input);
  if (!parsedEnvelope.success) {
    return { allowed: false, reason: "Invalid execution envelope; authorization blocked." };
  }
  const envelope = parsedEnvelope.data;
  try {
    const rawReceipt = await gate.authorize({ envelope });
    const parsedReceipt = CosmosAuthorizationReceiptSchema.safeParse(rawReceipt);
    if (!parsedReceipt.success) {
      return { allowed: false, reason: "WARP GATE returned an invalid authorization receipt." };
    }
    const receipt = parsedReceipt.data;
    const e = envelope.execution;
    const b = receipt.binding;
    const expectedScopeDigest = digestScope(e.scope);

    const bindingMatches =
      receipt.subject.actorId === envelope.identity.actorId &&
      receipt.subject.tenantId === envelope.identity.tenantId &&
      b.taskId === e.taskId &&
      b.workflowId === e.workflowId &&
      b.stepId === e.stepId &&
      b.capability === e.capability &&
      b.action === e.action &&
      b.scopeDigest === expectedScopeDigest &&
      b.parametersDigest === e.parametersDigest &&
      b.policyVersion === envelope.governance.policyVersion &&
      b.authorizationRisk === envelope.classification.authorizationRisk &&
      b.approvalReference === envelope.governance.approvalReference;

    if (!bindingMatches) {
      return { allowed: false, reason: "Authorization receipt does not match the execution envelope." };
    }

    const current = now();
    const issued = Date.parse(receipt.issuedAt);
    const expires = Date.parse(receipt.expiresAt);
    if (!Number.isFinite(issued) || !Number.isFinite(expires) || issued > current || expires <= current || expires <= issued) {
      return { allowed: false, reason: "Authorization receipt is expired or has an invalid validity window." };
    }

    const verification = await gate.verifyAndConsume({
      receipt,
      expected: {
        ...b,
        actorId: envelope.identity.actorId,
        tenantId: envelope.identity.tenantId,
      },
    });
    if (!verification.valid) {
      return { allowed: false, reason: verification.reason || "WARP GATE receipt verification failed." };
    }
    return {
      allowed: true,
      reason: "WARP GATE receipt verified and nonce consumed by the trusted host.",
      receiptId: receipt.receiptId,
    };
  } catch {
    return { allowed: false, reason: "WARP GATE authorization or verification failed; execution blocked." };
  }
}
