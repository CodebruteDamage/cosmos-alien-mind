/**
 * COSMOS SKYDIVE — governed computer-interaction lifecycle contracts.
 *
 * This package defines orchestration state only. It does not perform desktop,
 * browser, shell, or network actions. Execution adapters must independently
 * enforce WARP GATE authorization.
 */
export type MissionStatus =
  | "intake" | "perceiving" | "interpreting" | "planning"
  | "awaiting_authorization" | "authorized" | "executing" | "observing"
  | "verifying" | "recovering" | "escalated" | "rejected" | "closed";
export type MissionOutcome = "success" | "rejected" | "failed" | "cancelled";
export type RiskLevel = "low" | "medium" | "high" | "critical";
export type ScopeDisposition = "in_scope" | "defer" | "reject" | "delegate";
export interface MissionScope {
  objective: string;
  allowedTargets: string[];
  excludedTargets: string[];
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
  closureStatus: "closed_out_of_scope" | "rejected" | "delegated";
  followUp?: string;
}
/**
 * Signed claims returned by WARP GATE. The signature must cover every field,
 * especially missionId, approved, permittedActions, risk, issuer, audience,
 * decidedAt, expiresAt, and nonce.
 */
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
  issuer: string;
  audience: string;
  nonce: string;
  signature: string;
}
/**
 * Must be constructed inside the trusted server-side integration using a
 * pinned WARP GATE verification key and fixed issuer/audience policy.
 * Never accept a verifier supplied by a browser, model response, or request.
 */
export interface AuthorizationVerifier {
  verify(decision: AuthorizationDecision): boolean;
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
