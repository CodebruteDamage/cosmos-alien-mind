import { z } from "zod";

const id = z.string().min(1).max(160);
const digest = z.string().regex(/^sha256:[a-f0-9]{64}$/i);
const timestamp = z.string().datetime({ offset: true });

/**
 * Versioned WARP GATE v1.1 ↔ COSMOS execution binding.
 * This is a structural contract only. It does not authenticate, sign, verify,
 * authorize, or consume grants. Those remain WARP GATE / trusted-host duties.
 */
export const WarpGateGrantBindingV11Schema = z.object({
  schemaVersion: z.literal("1.1"),
  issuer: id,
  audience: id,
  grantId: id,
  subject: z.object({
    actorId: id,
    tenantId: id,
    sessionReference: id,
  }).strict(),
  request: z.object({
    requestId: id,
    requestNonce: id,
  }).strict(),
  execution: z.object({
    executionId: id,
    taskId: id,
    workflowId: id,
    stepId: id,
    correlationId: id,
    traceId: id,
    idempotencyKey: id,
  }).strict(),
  operation: z.object({
    capability: id,
    actionId: id,
    actionVerb: z.enum(["read", "write", "delete", "external"]),
    targetScope: z.array(id).min(1).max(100),
    excludedScope: z.array(id).max(100),
    parametersDigest: digest,
  }).strict(),
  governance: z.object({
    policyVersion: id,
    risk: z.enum(["low", "moderate", "high", "critical"]),
    approvalReference: id.optional(),
  }).strict(),
  validity: z.object({
    issuedAt: timestamp,
    expiresAt: timestamp,
    singleUse: z.literal(true),
  }).strict(),
  signature: z.string().min(1).max(8192),
}).strict().superRefine((value, ctx) => {
  const target = new Set(value.operation.targetScope);
  if (new Set(value.operation.targetScope).size !== value.operation.targetScope.length) {
    ctx.addIssue({ code: "custom", path: ["operation", "targetScope"], message: "Duplicate target scope entries are not allowed." });
  }
  if (new Set(value.operation.excludedScope).size !== value.operation.excludedScope.length) {
    ctx.addIssue({ code: "custom", path: ["operation", "excludedScope"], message: "Duplicate excluded scope entries are not allowed." });
  }
  if (value.operation.excludedScope.some((item) => !target.has(item))) {
    ctx.addIssue({ code: "custom", path: ["operation", "excludedScope"], message: "Excluded scope must narrow the target scope." });
  }
  if (Date.parse(value.validity.expiresAt) <= Date.parse(value.validity.issuedAt)) {
    ctx.addIssue({ code: "custom", path: ["validity"], message: "Grant expiry must follow issue time." });
  }
});

export type WarpGateGrantBindingV11 = z.infer<typeof WarpGateGrantBindingV11Schema>;
