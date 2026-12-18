import {
  TASK_OWNER_BY_SUBJECT,
  type CosmosTaskSubject,
} from "./task-ownership";

export const CRAFT_BLOCKER_CONTRACT_VERSION = "1.0" as const;

export type CraftBlockerKind =
  | "internal_defect"
  | "missing_dependency"
  | "configuration_gap"
  | "validation_failure"
  | "external_approval"
  | "unknown";

export type CraftBlockerSeverity = "critical" | "high" | "medium" | "low";

export type CraftBlockerInput = {
  blockerId: string;
  taskId: string;
  title: string;
  description: string;
  kind: CraftBlockerKind;
  severity: CraftBlockerSeverity;
  affectedSubject: CosmosTaskSubject;
  affectedScope: string[];
  evidenceRefs: string[];
  dependencies: string[];
  causeStatus: "confirmed" | "unknown";
  rootCause?: string;
  remediationSummary: string;
  acceptanceCriteria: string[];
};

export type CraftBlockerTriage =
  | {
      status: "BLOCKED";
      blockerId: string;
      taskId: string;
      reasons: string[];
      blockerProvider: "CRAFT";
    }
  | {
      status: "TRIAGED";
      contractVersion: typeof CRAFT_BLOCKER_CONTRACT_VERSION;
      blockerId: string;
      taskId: string;
      kind: CraftBlockerKind;
      severity: CraftBlockerSeverity;
      priorityScore: number;
      affectedScope: string[];
      evidenceRefs: string[];
      dependencies: string[];
      causeStatus: "confirmed" | "unknown";
      rootCause: string | null;
      owner: (typeof TASK_OWNER_BY_SUBJECT)[CosmosTaskSubject];
      blockerProvider: "CRAFT";
      remediation: {
        summary: string;
        acceptanceCriteria: string[];
      };
      executionAuthorized: false;
      executionPerformed: false;
      closureRequires: readonly ["independent_validation", "audit"];
    };

const SEVERITY_SCORE: Record<CraftBlockerSeverity, number> = {
  critical: 100,
  high: 75,
  medium: 50,
  low: 25,
};

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function uniqueNonEmptyStrings(value: unknown): value is string[] {
  return Array.isArray(value) &&
    value.length > 0 &&
    value.every(nonEmpty) &&
    new Set(value.map((item) => item.trim())).size === value.length;
}

/**
 * Deterministic, evidence-gated blocker triage.
 * CRAFT prepares remediation work; it never authorizes or executes it.
 * Classification is accepted as structured upstream evidence, not inferred
 * from free text. Unknown causes remain unknown.
 */
export function triageCraftBlocker(input: CraftBlockerInput): CraftBlockerTriage {
  const reasons: string[] = [];

  if (!nonEmpty(input.blockerId)) reasons.push("A blockerId is required.");
  if (!nonEmpty(input.taskId)) reasons.push("A taskId is required.");
  if (!nonEmpty(input.title)) reasons.push("A blocker title is required.");
  if (!nonEmpty(input.description)) reasons.push("A blocker description is required.");
  if (!["internal_defect", "missing_dependency", "configuration_gap",
    "validation_failure", "external_approval", "unknown"].includes(input.kind)) {
    reasons.push("A registered blocker classification is required.");
  }
  if (!["critical", "high", "medium", "low"].includes(input.severity)) {
    reasons.push("A valid blocker severity is required.");
  }
  if (!Object.prototype.hasOwnProperty.call(TASK_OWNER_BY_SUBJECT, input.affectedSubject)) {
    reasons.push("A registered affected subject is required for ownership routing.");
  }
  if (!uniqueNonEmptyStrings(input.affectedScope)) reasons.push("At least one affected-scope reference is required.");
  if (!uniqueNonEmptyStrings(input.evidenceRefs)) reasons.push("At least one evidence reference is required.");
  if (!Array.isArray(input.dependencies) ||
      !input.dependencies.every(nonEmpty) ||
      new Set(input.dependencies.map((item) => item.trim())).size !== input.dependencies.length) {
    reasons.push("Dependencies must be unique, non-empty references.");
  }
  if (!nonEmpty(input.remediationSummary)) reasons.push("A remediation summary is required.");
  if (!uniqueNonEmptyStrings(input.acceptanceCriteria)) {
    reasons.push("At least one acceptance criterion is required.");
  }
  if (input.causeStatus === "confirmed" && !nonEmpty(input.rootCause)) {
    reasons.push("A confirmed cause requires a non-empty root-cause statement.");
  }
  if (input.causeStatus === "unknown" && input.rootCause !== undefined && input.rootCause !== null) {
    reasons.push("An unknown cause must not include a root-cause statement.");
  }
  if (input.causeStatus !== "confirmed" && input.causeStatus !== "unknown") {
    reasons.push("Cause status must be confirmed or unknown.");
  }

  if (reasons.length > 0) {
    return {
      status: "BLOCKED",
      blockerId: nonEmpty(input.blockerId) ? input.blockerId : "UNASSIGNED",
      taskId: nonEmpty(input.taskId) ? input.taskId : "UNASSIGNED",
      reasons,
      blockerProvider: "CRAFT",
    };
  }

  const priorityScore = Math.min(
    100,
    SEVERITY_SCORE[input.severity] + Math.min(input.dependencies.length * 5, 20),
  );

  return {
    status: "TRIAGED",
    contractVersion: CRAFT_BLOCKER_CONTRACT_VERSION,
    blockerId: input.blockerId,
    taskId: input.taskId,
    kind: input.kind,
    severity: input.severity,
    priorityScore,
    affectedScope: [...input.affectedScope],
    evidenceRefs: [...input.evidenceRefs],
    dependencies: [...input.dependencies],
    causeStatus: input.causeStatus,
    rootCause: input.causeStatus === "confirmed" ? input.rootCause!.trim() : null,
    owner: TASK_OWNER_BY_SUBJECT[input.affectedSubject],
    blockerProvider: "CRAFT",
    remediation: {
      summary: input.remediationSummary.trim(),
      acceptanceCriteria: [...input.acceptanceCriteria],
    },
    executionAuthorized: false,
    executionPerformed: false,
    closureRequires: ["independent_validation", "audit"],
  };
}
