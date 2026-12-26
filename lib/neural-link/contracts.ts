export const NEURAL_LINK_SCHEMA_VERSION = 1 as const;
export const NEURAL_LINK_CONTRACT_VERSION = "1.0" as const;

export const MEMORY_CLASSES = [
  "APPROVED_KNOWLEDGE",
  "TASK_CONTEXT",
  "EXTERNAL_EVIDENCE",
  "UNTRUSTED_INPUT",
] as const;
export type MemoryClass = (typeof MEMORY_CLASSES)[number];

export const MEMORY_TRUST_STATES = [
  "unverified", "reviewed", "approved", "superseded", "rejected",
] as const;
export type MemoryTrustState = (typeof MEMORY_TRUST_STATES)[number];

export type NeuralMemoryProvenanceV1 = {
  sourceType: string;
  sourceId: string;
  sourceVersion?: string;
  capturedAt: string;
  contentDigest: string;
};

export type NeuralMemoryRecordV1 = {
  recordId: string;
  logicalRecordKey: string;
  schemaVersion: typeof NEURAL_LINK_SCHEMA_VERSION;
  tenantId: string;
  subjectId: string;
  objectiveId?: string;
  memoryClass: MemoryClass;
  content: string;
  provenance: NeuralMemoryProvenanceV1;
  trustState: MemoryTrustState;
  confidence?: { score: number; method: string; version: string };
  observedAt: string;
  expiresAt?: string;
  retentionClass: string;
  createdAt: string;
  createdBy: string;
  recordVersion: number;
  supersedesRecordId?: string;
  sensitivityLabel: "public" | "internal" | "confidential" | "restricted";
};

export type NeuralLinkAccessContextV1 = {
  tenantId: string;
  subjectId: string;
  objectiveIds: readonly string[];
  allowedMemoryClasses: readonly MemoryClass[];
  purpose: "task_intake" | "planning" | "cosmaxx_analysis";
  correlationId: string;
};

export type NeuralLinkRetrieveRequestV1 = {
  objectiveId: string;
  query: string;
  memoryClasses: MemoryClass[];
  limit: number;
  purpose: "task_intake" | "planning" | "cosmaxx_analysis";
  correlationId: string;
};

export type NeuralLinkRetrievedItemV1 = {
  record: NeuralMemoryRecordV1;
  relevance: number;
  freshness: "current" | "stale" | "unknown";
  retrievalPolicyVersion: string;
};

export type NeuralLinkRetrieveResultV1 =
  | { ok: true; items: NeuralLinkRetrievedItemV1[]; traceId: string }
  | { ok: false; reason: "DENIED" | "UNAVAILABLE" | "INVALID_SCOPE" | "INVALID_PROVENANCE"; traceId: string };

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: string[] };

const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const isoDate = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value));
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const oneOf = <T extends readonly string[]>(values: T, value: unknown): value is T[number] =>
  typeof value === "string" && values.includes(value);

export function validateNeuralMemoryRecordV1(input: unknown): ValidationResult<NeuralMemoryRecordV1> {
  if (!isObject(input)) return { ok: false, errors: ["Record must be an object."] };
  const errors: string[] = [];
  for (const key of ["recordId", "logicalRecordKey", "tenantId", "subjectId", "content", "retentionClass", "createdBy"] as const) {
    if (!nonEmpty(input[key])) errors.push(`${key} must be a non-empty string.`);
  }
  if (input.schemaVersion !== NEURAL_LINK_SCHEMA_VERSION) errors.push("schemaVersion must be 1.");
  if (!oneOf(MEMORY_CLASSES, input.memoryClass)) errors.push("memoryClass is not supported.");
  if (!oneOf(MEMORY_TRUST_STATES, input.trustState)) errors.push("trustState is not supported.");
  if (!oneOf(["public", "internal", "confidential", "restricted"] as const, input.sensitivityLabel)) {
    errors.push("sensitivityLabel is not supported.");
  }
  if (!Number.isSafeInteger(input.recordVersion) || (input.recordVersion as number) < 1) {
    errors.push("recordVersion must be a positive safe integer.");
  }
  for (const key of ["observedAt", "createdAt"] as const) {
    if (!isoDate(input[key])) errors.push(`${key} must be a valid timestamp.`);
  }
  if (input.objectiveId !== undefined && !nonEmpty(input.objectiveId)) errors.push("objectiveId must be non-empty when supplied.");
  if (input.expiresAt !== undefined && !isoDate(input.expiresAt)) errors.push("expiresAt must be a valid timestamp.");
  if (!isObject(input.provenance)) {
    errors.push("provenance is required.");
  } else {
    for (const key of ["sourceType", "sourceId", "contentDigest"] as const) {
      if (!nonEmpty(input.provenance[key])) errors.push(`provenance.${key} must be non-empty.`);
    }
    if (!isoDate(input.provenance.capturedAt)) errors.push("provenance.capturedAt must be a valid timestamp.");
    if (input.provenance.sourceVersion !== undefined && !nonEmpty(input.provenance.sourceVersion)) {
      errors.push("provenance.sourceVersion must be non-empty when supplied.");
    }
  }
  if (input.confidence !== undefined) {
    if (!isObject(input.confidence) || typeof input.confidence.score !== "number" ||
        !Number.isFinite(input.confidence.score) || input.confidence.score < 0 || input.confidence.score > 1 ||
        !nonEmpty(input.confidence.method) || !nonEmpty(input.confidence.version)) {
      errors.push("confidence must contain a score in [0,1], method, and version.");
    }
  }
  if (input.supersedesRecordId !== undefined && !nonEmpty(input.supersedesRecordId)) {
    errors.push("supersedesRecordId must be non-empty when supplied.");
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: input as unknown as NeuralMemoryRecordV1 };
}

export function validateNeuralLinkRetrieveRequestV1(input: unknown): ValidationResult<NeuralLinkRetrieveRequestV1> {
  if (!isObject(input)) return { ok: false, errors: ["Request must be an object."] };
  const errors: string[] = [];
  if (!nonEmpty(input.objectiveId)) errors.push("objectiveId is required.");
  if (!nonEmpty(input.query) || input.query.length > 2000) errors.push("query must contain 1–2000 characters.");
  if (!Array.isArray(input.memoryClasses) || input.memoryClasses.length === 0 ||
      !input.memoryClasses.every((item) => oneOf(MEMORY_CLASSES, item)) ||
      new Set(input.memoryClasses).size !== input.memoryClasses.length) {
    errors.push("memoryClasses must be a non-empty unique list of supported classes.");
  }
  if (!Number.isSafeInteger(input.limit) || (input.limit as number) < 1 || (input.limit as number) > 50) {
    errors.push("limit must be an integer from 1 to 50.");
  }
  if (!oneOf(["task_intake", "planning", "cosmaxx_analysis"] as const, input.purpose)) {
    errors.push("purpose is not supported.");
  }
  if (!nonEmpty(input.correlationId)) errors.push("correlationId is required.");
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: input as unknown as NeuralLinkRetrieveRequestV1 };
}

/**
 * Pure eligibility policy only. It does not authenticate, authorize, retrieve,
 * rank, persist, approve, assign ownership, or dispatch.
 */
export function evaluateNeuralLinkRecordEligibility(
  record: NeuralMemoryRecordV1,
  context: NeuralLinkAccessContextV1,
  now: string,
): { eligible: true; freshness: "current" | "stale" | "unknown" } |
   { eligible: false; reason: "INVALID_SCOPE" | "INVALID_PROVENANCE" | "CLASS_NOT_ALLOWED" | "UNTRUSTED" | "REJECTED" | "SUPERSEDED" | "EXPIRED" } {
  if (!nonEmpty(context.tenantId) || !nonEmpty(context.subjectId) ||
      !nonEmpty(context.correlationId) || !nonEmpty(record.tenantId) ||
      record.tenantId !== context.tenantId || record.subjectId !== context.subjectId ||
      (record.objectiveId !== undefined && !context.objectiveIds.includes(record.objectiveId)) ||
      (record.objectiveId === undefined && record.memoryClass !== "APPROVED_KNOWLEDGE")) {
    return { eligible: false, reason: "INVALID_SCOPE" };
  }
  const provenance = record.provenance;
  if (!provenance || !nonEmpty(provenance.sourceType) || !nonEmpty(provenance.sourceId) ||
      !nonEmpty(provenance.contentDigest) || !isoDate(provenance.capturedAt)) {
    return { eligible: false, reason: "INVALID_PROVENANCE" };
  }
  if (!context.allowedMemoryClasses.includes(record.memoryClass)) return { eligible: false, reason: "CLASS_NOT_ALLOWED" };
  if (record.memoryClass === "UNTRUSTED_INPUT" || record.trustState === "unverified") return { eligible: false, reason: "UNTRUSTED" };
  if (record.trustState === "rejected") return { eligible: false, reason: "REJECTED" };
  if (record.trustState === "superseded") return { eligible: false, reason: "SUPERSEDED" };
  if (record.expiresAt && isoDate(now) && Date.parse(record.expiresAt) <= Date.parse(now)) {
    return { eligible: false, reason: "EXPIRED" };
  }
  if (!isoDate(now) || !isoDate(record.observedAt)) return { eligible: true, freshness: "unknown" };
  return {
    eligible: true,
    freshness: Date.parse(record.observedAt) < Date.parse(now) - 30 * 24 * 60 * 60 * 1000 ? "stale" : "current",
  };
}
