/**
 * COSMOS SKYDIVE — governed computer-interaction lifecycle contracts.
 *
 * This package defines orchestration state only. It does not perform desktop,
 * browser, shell, or network actions. Execution adapters must be supplied by
 * the host and must independently enforce WARP GATE authorization.
 */

export type MissionStatus =
  | "intake"
  | "perceiving"
  | "interpreting"
  | "planning"
  | "awaiting_authorization"
  | "authorized"
  | "executing"
  | "observing"
  | "verifying"
  | "recovering"
  | "escalated"
  | "rejected"
  | "closed";

export type MissionOutcome = "success" | "rejected" | "failed" | "cancelled";

export type RiskLevel = "low" | "medium" | "high" | "critical";

export type ScopeDisposition = "in_scope" | "defer" | "reject" | "delegate";

export interface MissionScope {
  /** The bounded outcome this mission is allowed to pursue. */
  objective: string;
  /** Explicitly permitted systems, applications, and resources. */
  allowedTargets: string[];
  /** Explicit exclusions; these always take precedence over allowedTargets. */
  excludedTargets: string[];
  /** Optional budget for planned action steps. */
  maxSteps: number;
}

export interface MissionRequest {
  id: string;
  objective: string;
  requestedBy: string;
  scope: MissionScope;
  createdAt?: string;
}

export interface ScopeFinding {
  id: string;
  missionId: string;
  discoveredAt: string;
  description: string;
  proposedTarget?: string;
  disposition: ScopeDisposition;
  closureReason: string;
  /** A deferred/delegated finding is closed out of this mission, not forgotten. */
  closureStatus: "closed_out_of_scope" | "rejected" | "delegated";
  followUp?: string;
}

export interface AuthorizationDecision {
  decisionId: string;
  missionId: string;
  approved: boolean;
  decidedBy: string;
  decidedAt: string;
  risk: RiskLevel;
  permittedActions: string[];
  expiresAt?: string;
  reason: string;
}

export interface MissionEvidence {
  id: string;
  missionId: string;
  kind: "observation" | "action" | "verification" | "recovery" | "scope";
  description: string;
  observedAt: string;
  source: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface MissionEvent {
  at: string;
  from: MissionStatus;
  to: MissionStatus;
  actor: string;
  reason: string;
}

export interface MissionRecord {
  id: string;
  objective: string;
  requestedBy: string;
  scope: MissionScope;
  status: MissionStatus;
  createdAt: string;
  updatedAt: string;
  authorization?: AuthorizationDecision;
  evidence: MissionEvidence[];
  scopeFindings: ScopeFinding[];
  events: MissionEvent[];
  outcome?: MissionOutcome;
  closureSummary?: string;
}

export interface TransitionContext {
  actor: string;
  reason: string;
  at?: string;
}

export interface ScopeFindingInput {
  id: string;
  description: string;
  proposedTarget?: string;
  disposition: Exclude<ScopeDisposition, "in_scope">;
  closureReason: string;
  followUp?: string;
}
