import { z } from "zod";

const identifier = z.string().min(1).max(160);
const digest = z.string().regex(/^sha256:[a-f0-9]{64}$/i, "Expected a SHA-256 digest.");
const timestamp = z.string().datetime({ offset: true });

/**
 * Canonical cross-engine contract boundary.
 * This schema validates structure only. It does not authenticate identities,
 * verify grants, establish evidence provenance, or authorize execution.
 */
export const CosmosIdentityContextSchema = z.object({
  actorId: identifier,
  tenantId: identifier,
  subjectId: identifier.optional(),
  identityProvider: identifier,
  authenticatedAt: timestamp,
  sessionReference: identifier,
}).strict();

export const CosmosEvidenceReferenceSchema = z.object({
  evidenceId: identifier,
  source: identifier,
  digest: digest.optional(),
  provenanceStatus: z.enum(["unverified", "verified"]),
  trustState: z.enum(["unverified", "reviewed", "approved", "superseded", "rejected"]),
  capturedAt: timestamp,
}).strict();

export const CosmosExecutionEnvelopeSchema = z.object({
  schemaVersion: z.literal("1.0"),
  identity: CosmosIdentityContextSchema,
  objective: z.object({
    description: z.string().min(1).max(4000),
    owner: identifier,
    acceptanceCriteria: z.array(z.string().min(1).max(1000)).min(1).max(100),
  }).strict(),
  execution: z.object({
    taskId: identifier,
    workflowId: identifier,
    stepId: identifier,
    correlationId: identifier,
    idempotencyKey: identifier,
    capability: identifier,
    action: z.enum(["read", "write", "delete", "external"]),
    scope: z.array(identifier).min(1).max(100),
    parametersDigest: digest,
  }).strict(),
  classification: z.object({
    taskRisk: z.enum(["read_only", "side_effect", "consequential"]),
    authorizationRisk: z.enum(["low", "moderate", "high", "critical"]),
  }).strict(),
  evidence: z.array(CosmosEvidenceReferenceSchema).max(500),
  governance: z.object({
    policyVersion: identifier,
    approvalReference: identifier.optional(),
    grantReference: identifier.optional(),
  }).strict(),
  lifecycle: z.object({
    state: z.enum(["created", "analyzing", "awaiting_approval", "authorized", "executing", "validating", "completed", "blocked", "failed", "cancelled"]),
    version: z.number().int().positive(),
  }).strict(),
}).strict();

export const CosmosAuthorizationReceiptSchema = z.object({
  receiptId: identifier,
  issuer: identifier,
  subject: z.object({
    actorId: identifier,
    tenantId: identifier,
  }).strict(),
  binding: z.object({
    taskId: identifier,
    workflowId: identifier,
    stepId: identifier,
    capability: identifier,
    action: z.enum(["read", "write", "delete", "external"]),
    scopeDigest: digest,
    parametersDigest: digest,
    policyVersion: identifier,
    authorizationRisk: z.enum(["low", "moderate", "high", "critical"]),
    approvalReference: identifier.optional(),
  }).strict(),
  issuedAt: timestamp,
  expiresAt: timestamp,
  nonce: identifier,
  signature: z.string().min(1).max(8192),
}).strict();

export const CosmosEvidenceRecordSchema = z.object({
  evidenceId: identifier,
  tenantId: identifier,
  source: identifier,
  sourceVersion: identifier.optional(),
  contentDigest: digest,
  capturedAt: timestamp,
  trustState: z.enum(["unverified", "reviewed", "approved", "superseded", "rejected"]),
  provenance: z.object({
    method: identifier,
    verifier: identifier.optional(),
    verifiedAt: timestamp.optional(),
  }).strict(),
  correlationId: identifier,
}).strict();

export type CosmosIdentityContext = z.infer<typeof CosmosIdentityContextSchema>;
export type CosmosEvidenceReference = z.infer<typeof CosmosEvidenceReferenceSchema>;
export type CosmosExecutionEnvelope = z.infer<typeof CosmosExecutionEnvelopeSchema>;
export type CosmosAuthorizationReceipt = z.infer<typeof CosmosAuthorizationReceiptSchema>;
export type CosmosEvidenceRecord = z.infer<typeof CosmosEvidenceRecordSchema>;
