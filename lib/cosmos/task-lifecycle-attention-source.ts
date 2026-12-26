import { createHash } from "node:crypto";
import { TASK_STATES, type TaskRisk, type TaskState } from "../orchestration/task-ledger";
import type { OptimizationRequest } from "../cosmaxx/contracts";
import type { AttentionSignal } from "./attention-engine";
import type { AttentionSignalSource } from "./attention-cosmaxx-optimizer";

export type TaskLifecycleAttentionEvent = {
  taskId: string;
  version: number;
  from: TaskState;
  to: TaskState;
  risk: TaskRisk;
  occurredAt: string;
  evidenceRefs: string[];
  /** Trusted source-provided status; never inferred from model output. */
  sourceStatus: "healthy" | "degraded" | "unavailable";
};

export interface TaskLifecycleEventReader {
  listRecentTransitions(
    request: OptimizationRequest,
    signal: AbortSignal,
  ): Promise<TaskLifecycleAttentionEvent[]>;
}

export type TaskLifecycleAttentionSourceOptions = {
  /** Maximum accepted age of a transition, default 5 minutes. */
  maxEventAgeMs?: number;
  /** Permitted clock skew into the future, default 60 seconds. */
  maxFutureSkewMs?: number;
  now?: () => Date;
};

const URGENT_STATES = new Set<TaskState>([
  "BLOCKED", "NEEDS_REAPPROVAL", "RECOVERING", "FAILED",
]);
const HIGH_IMPACT_STATES = new Set<TaskState>([
  "AUTHORIZED", "EXECUTING", "VALIDATING", "BLOCKED",
  "NEEDS_REAPPROVAL", "RECOVERING", "FAILED",
]);
const TASK_RISKS: readonly TaskRisk[] = ["read_only", "side_effect", "consequential"];
const SOURCE_STATUSES = ["healthy", "degraded", "unavailable"] as const;

function stableSignalId(taskId: string, version: number): string {
  const digest = createHash("sha256")
    .update(taskId)
    .update(":")
    .update(String(version))
    .digest("hex")
    .slice(0, 32);
  return `task-lifecycle:${digest}`;
}

function riskForTask(risk: TaskRisk): AttentionSignal["risk"] {
  if (risk === "consequential") return "critical";
  if (risk === "side_effect") return "high";
  return "low";
}

function transitionTitle(from: TaskState, to: TaskState): string {
  return `Task lifecycle transition: ${from} → ${to}`;
}

function isValidEvent(event: unknown): event is TaskLifecycleAttentionEvent {
  if (!event || typeof event !== "object") return false;
  const value = event as Record<string, unknown>;
  return typeof value.taskId === "string" && value.taskId.trim().length > 0 &&
    Number.isSafeInteger(value.version) && Number(value.version) >= 1 &&
    TASK_STATES.includes(value.from as TaskState) &&
    TASK_STATES.includes(value.to as TaskState) &&
    TASK_RISKS.includes(value.risk as TaskRisk) &&
    typeof value.occurredAt === "string" && Number.isFinite(Date.parse(value.occurredAt)) &&
    Array.isArray(value.evidenceRefs) &&
    value.evidenceRefs.every((ref) => typeof ref === "string" && ref.trim().length > 0) &&
    SOURCE_STATUSES.includes(value.sourceStatus as (typeof SOURCE_STATUSES)[number]);
}

function toAttentionSignal(event: TaskLifecycleAttentionEvent): AttentionSignal {
  const risk = riskForTask(event.risk);
  const urgent = URGENT_STATES.has(event.to);
  const highImpact = HIGH_IMPACT_STATES.has(event.to);
  return {
    id: stableSignalId(event.taskId, event.version),
    title: transitionTitle(event.from, event.to),
    dedupeKey: stableSignalId(event.taskId, event.version),
    relevance: 90,
    urgency: urgent ? 90 : event.to === "COMPLETED" ? 15 : 55,
    impact: highImpact ? 85 : event.to === "COMPLETED" ? 20 : 50,
    risk,
    confidence: event.sourceStatus === "healthy" ? 0.98 :
      event.sourceStatus === "degraded" ? 0.65 : 0.2,
    sourceStatus: event.sourceStatus,
    observedAt: new Date(event.occurredAt).toISOString(),
    contextRefs: [`task-lifecycle://${stableSignalId(event.taskId, event.version)}`],
    // Empty evidence remains empty; the bridge will refuse to create a recommendation.
    evidenceRefs: [...event.evidenceRefs],
  };
}

/**
 * Read-only adapter from trusted COSMOS task lifecycle events to Attention signals.
 * The injected reader still owns authentication, tenant scoping and event integrity.
 * This adapter independently enforces event freshness and does not write to the ledger.
 */
export class TaskLifecycleAttentionSource implements AttentionSignalSource {
  private readonly now: () => Date;
  private readonly maxEventAgeMs: number;
  private readonly maxFutureSkewMs: number;

  constructor(
    private readonly reader: TaskLifecycleEventReader,
    options: TaskLifecycleAttentionSourceOptions = {},
  ) {
    this.now = options.now ?? (() => new Date());
    this.maxEventAgeMs = options.maxEventAgeMs ?? 5 * 60_000;
    this.maxFutureSkewMs = options.maxFutureSkewMs ?? 60_000;
    if (!Number.isFinite(this.maxEventAgeMs) || this.maxEventAgeMs < 0) {
      throw new TypeError("maxEventAgeMs must be a non-negative finite number.");
    }
    if (!Number.isFinite(this.maxFutureSkewMs) || this.maxFutureSkewMs < 0) {
      throw new TypeError("maxFutureSkewMs must be a non-negative finite number.");
    }
  }

  async loadSignals(
    request: OptimizationRequest,
    signal: AbortSignal,
  ): Promise<AttentionSignal[]> {
    if (signal.aborted) throw new Error("Task lifecycle signal read was aborted.");
    const events = await this.reader.listRecentTransitions(request, signal);
    if (signal.aborted) throw new Error("Task lifecycle signal read was aborted.");
    if (!Array.isArray(events)) {
      throw new TypeError("Task lifecycle reader returned an invalid event collection.");
    }

    return events.map((event) => {
      if (!isValidEvent(event)) {
        throw new TypeError("Task lifecycle reader returned an invalid transition event.");
      }
      const occurredAt = Date.parse(event.occurredAt);
      const ageMs = this.now().getTime() - occurredAt;
      if (ageMs > this.maxEventAgeMs) {
        throw new RangeError("Task lifecycle reader returned a stale transition event.");
      }
      if (ageMs < -this.maxFutureSkewMs) {
        throw new RangeError("Task lifecycle reader returned a future-dated transition event.");
      }
      return toAttentionSignal(event);
    });
  }
}
