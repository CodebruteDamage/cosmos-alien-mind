/**
 * Session continuity contracts. These describe durable checkpoints and
 * append-only events; they do not provide identity, authorization, or dispatch.
 */
export const CONTINUITY_CONTRACT_VERSION = "1.0" as const;

export type ContinuityStatus =
  | "ACTIVE" | "PAUSED" | "WAITING" | "RECOVERING" | "COMPLETED" | "CANCELLED";

export type ContinuityCheckpointV1 = {
  checkpointId: string;
  tenantId: string;
  subjectId: string;
  sessionId: string;
  sequence: number;
  status: ContinuityStatus;
  objective: string;
  completedStepIds: string[];
  pendingStepIds: string[];
  evidenceRefs: string[];
  sourceEventIds: string[];
  createdAt: string;
  schemaVersion: 1;
};

export type ContinuityEventV1 = {
  eventId: string;
  tenantId: string;
  subjectId: string;
  sessionId: string;
  sequence: number;
  eventType: "SESSION_STARTED" | "CHECKPOINTED" | "PAUSED" | "RESUMED" |
    "RECOVERY_STARTED" | "COMPLETED" | "CANCELLED";
  occurredAt: string;
  correlationId: string;
  evidenceRefs: string[];
  schemaVersion: 1;
};

export type ContinuityValidation =
  | { ok: true }
  | { ok: false; errors: string[] };

const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const validTime = (value: unknown): boolean =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

export function validateContinuityCheckpoint(input: unknown): ContinuityValidation {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, errors: ["Checkpoint must be an object."] };
  }
  const value = input as Record<string, unknown>;
  const errors: string[] = [];
  for (const key of ["checkpointId", "tenantId", "subjectId", "sessionId", "objective"] as const) {
    if (!nonEmpty(value[key])) errors.push(`${key} must be non-empty.`);
  }
  if (value.schemaVersion !== 1) errors.push("schemaVersion must equal 1.");
  if (!Number.isSafeInteger(value.sequence) || (value.sequence as number) < 1) {
    errors.push("sequence must be a positive safe integer.");
  }
  if (!["ACTIVE", "PAUSED", "WAITING", "RECOVERING", "COMPLETED", "CANCELLED"].includes(String(value.status))) {
    errors.push("status is unsupported.");
  }
  if (!validTime(value.createdAt)) errors.push("createdAt must be a valid timestamp.");
  for (const key of ["completedStepIds", "pendingStepIds", "evidenceRefs", "sourceEventIds"] as const) {
    if (!Array.isArray(value[key]) || !(value[key] as unknown[]).every(nonEmpty)) {
      errors.push(`${key} must be an array of non-empty strings.`);
    }
  }
  if (Array.isArray(value.completedStepIds) && Array.isArray(value.pendingStepIds)) {
    const overlap = (value.completedStepIds as string[]).filter((id) => (value.pendingStepIds as string[]).includes(id));
    if (overlap.length) errors.push("A step cannot be both completed and pending.");
  }
  return errors.length ? { ok: false, errors } : { ok: true };
}

export function validateContinuityEvent(input: unknown): ContinuityValidation {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, errors: ["Event must be an object."] };
  }
  const value = input as Record<string, unknown>;
  const errors: string[] = [];
  for (const key of ["eventId", "tenantId", "subjectId", "sessionId", "correlationId"] as const) {
    if (!nonEmpty(value[key])) errors.push(`${key} must be non-empty.`);
  }
  if (value.schemaVersion !== 1) errors.push("schemaVersion must equal 1.");
  if (!Number.isSafeInteger(value.sequence) || (value.sequence as number) < 1) {
    errors.push("sequence must be a positive safe integer.");
  }
  if (!validTime(value.occurredAt)) errors.push("occurredAt must be a valid timestamp.");
  if (!["SESSION_STARTED", "CHECKPOINTED", "PAUSED", "RESUMED", "RECOVERY_STARTED", "COMPLETED", "CANCELLED"].includes(String(value.eventType))) {
    errors.push("eventType is unsupported.");
  }
  if (!Array.isArray(value.evidenceRefs) || !(value.evidenceRefs as unknown[]).every(nonEmpty)) {
    errors.push("evidenceRefs must be an array of non-empty strings.");
  }
  return errors.length ? { ok: false, errors } : { ok: true };
}

/** Sequence check only. The persistence adapter must enforce this atomically. */
export function isNextContinuitySequence(previous: number | null, next: number): boolean {
  return Number.isSafeInteger(next) && next > 0 && next === (previous ?? 0) + 1;
}
