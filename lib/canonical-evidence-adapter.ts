import { createHash } from "node:crypto";
import { z } from "zod";
import {
  CosmosExecutionEnvelopeSchema,
  type CosmosExecutionEnvelope,
} from "./contracts/cosmos-contracts.ts";

const identifier = z.string().min(1).max(160);
const timestamp = z.string().datetime({ offset: true });

const PersistedEvidenceReceiptSchema = z.object({
  evidenceId: identifier,
  executionId: identifier,
  tenantId: identifier,
  source: identifier,
  sourceRevision: identifier,
  contentDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
  correlationId: identifier,
  taskId: identifier,
  workflowId: identifier,
  stepId: identifier,
  provenanceStatus: z.literal("verified"),
  verifierId: identifier,
  verificationReceiptId: identifier,
  verificationMethod: identifier,
  verifiedAt: timestamp,
}).strict();

export type PersistedEvidenceReceipt = z.infer<typeof PersistedEvidenceReceiptSchema>;

export type CanonicalEvidenceAppendInput = {
  executionId: string;
  tenantId: string;
  source: string;
  sourceRevision: string;
  content: Uint8Array;
  claim: string;
  evidenceType: string;
  status: "observed";
  correlationId: string;
  taskId: string;
  workflowId: string;
  stepId: string;
};

export interface CanonicalEvidencePort {
  /**
   * Trusted host transport to B06 append_verified. It must authenticate the caller,
   * enforce WARP GATE scope, invoke the configured ProvenanceVerifier, and fail closed.
   * This port is an interface only; it is not a network client or verifier.
   */
  appendVerified(input: CanonicalEvidenceAppendInput): Promise<unknown>;
}

export type CanonicalEvidenceAdapterOptions = {
  port: CanonicalEvidencePort;
  /** Trusted host mapping; never derive execution identity from model-generated text. */
  resolveExecutionId(envelope: CosmosExecutionEnvelope): Promise<string> | string;
};

export class CanonicalEvidenceError extends Error {
  constructor(code: string) {
    super(code);
    this.name = "CanonicalEvidenceError";
  }
}

export function digestEvidenceContent(content: Uint8Array): string {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

/**
 * Persists evidence through the existing B06 foundation. The adapter verifies that
 * the returned record is bound to the canonical envelope and exact content digest.
 * It does not authenticate the B06 service or implement provenance cryptography;
 * those are mandatory responsibilities of the injected trusted host port.
 */
export async function appendCanonicalEvidence(
  rawEnvelope: unknown,
  input: {
    source: string;
    sourceRevision: string;
    content: Uint8Array;
    claim: string;
    evidenceType: string;
  },
  options: CanonicalEvidenceAdapterOptions,
): Promise<PersistedEvidenceReceipt> {
  const parsed = CosmosExecutionEnvelopeSchema.safeParse(rawEnvelope);
  if (!parsed.success) throw new CanonicalEvidenceError("canonical_envelope_invalid");
  if (!(input.content instanceof Uint8Array) || input.content.byteLength === 0) {
    throw new CanonicalEvidenceError("evidence_content_invalid");
  }
  for (const [key, value] of Object.entries({
    source: input.source,
    sourceRevision: input.sourceRevision,
    claim: input.claim,
    evidenceType: input.evidenceType,
  })) {
    if (typeof value !== "string" || !value.trim()) {
      throw new CanonicalEvidenceError(`evidence_${key}_required`);
    }
  }

  const envelope = parsed.data;
  let executionId: string;
  try {
    executionId = await options.resolveExecutionId(envelope);
  } catch {
    throw new CanonicalEvidenceError("trusted_execution_mapping_failed");
  }
  if (typeof executionId !== "string" || !executionId.trim()) {
    throw new CanonicalEvidenceError("trusted_execution_mapping_missing");
  }

  const expected: CanonicalEvidenceAppendInput = {
    executionId,
    tenantId: envelope.identity.tenantId,
    source: input.source,
    sourceRevision: input.sourceRevision,
    content: input.content,
    claim: input.claim,
    evidenceType: input.evidenceType,
    status: "observed",
    correlationId: envelope.execution.correlationId,
    taskId: envelope.execution.taskId,
    workflowId: envelope.execution.workflowId,
    stepId: envelope.execution.stepId,
  };

  let rawRecord: unknown;
  try {
    rawRecord = await options.port.appendVerified(expected);
  } catch {
    throw new CanonicalEvidenceError("trusted_evidence_port_failed");
  }
  const record = PersistedEvidenceReceiptSchema.safeParse(rawRecord);
  if (!record.success) throw new CanonicalEvidenceError("persisted_evidence_receipt_invalid");

  const value = record.data;
  if (
    value.executionId !== expected.executionId ||
    value.tenantId !== expected.tenantId ||
    value.source !== expected.source ||
    value.sourceRevision !== expected.sourceRevision ||
    value.contentDigest !== digestEvidenceContent(input.content) ||
    value.correlationId !== expected.correlationId ||
    value.taskId !== expected.taskId ||
    value.workflowId !== expected.workflowId ||
    value.stepId !== expected.stepId
  ) {
    throw new CanonicalEvidenceError("persisted_evidence_binding_mismatch");
  }
  return value;
}
