import type { PersistedEvidenceReceipt } from "../canonical-evidence-adapter";

/**
 * COSMOS One-Shot Build Orchestration (OSBO).
 * Stateless dependency planner over existing Task Ledger, Task Ownership, CRAFT,
 * WARP GATE, Evidence, METR and CUGC contracts. It owns no persistence,
 * authorization decisions, credentials, execution handlers or certification.
 */
export type OsboRisk = "read_only" | "side_effect" | "high_impact" | "critical";
export type OsboOperation = "inspect" | "local_test" | "nonprod_write" | "database_migration" | "protected_merge" | "production_deploy";
export type OsboTaskState = "pending" | "running" | "passed" | "failed" | "blocked" | "skipped";
export interface OsboTask { id: string; title: string; dependencies: string[]; operation: OsboOperation; risk: OsboRisk; acceptanceCriteria: string[]; }
export interface OsboTaskRecord { id: string; state: OsboTaskState; evidenceRefs: string[]; failureReason?: string; }
export interface OsboPlan { campaignId: string; tasks: OsboTask[]; }
export interface OsboPlanError { code: "INVALID_CAMPAIGN" | "INVALID_TASK" | "DUPLICATE_TASK" | "UNKNOWN_DEPENDENCY" | "DEPENDENCY_CYCLE" | "MISSING_ACCEPTANCE_CRITERIA"; message: string; }
/** A scheduling candidate only; this is never an execution or authorization grant. */
export interface OsboReadyTask { task: OsboTask; schedulingEligible: boolean; blockedReason?: string; }
const PROTECTED = new Set<OsboOperation>(["database_migration", "protected_merge", "production_deploy"]);
const VALID_STATES = new Set<OsboTaskState>(["pending", "running", "passed", "failed", "blocked", "skipped"]);
export function validateOsboPlan(plan: OsboPlan): OsboPlanError[] {
  const errors: OsboPlanError[] = [];
  if (!plan || typeof plan.campaignId !== "string" || !plan.campaignId.trim() || !Array.isArray(plan.tasks) || plan.tasks.length === 0) {
    return [{ code: "INVALID_CAMPAIGN", message: "Campaign ID and at least one task are required." }];
  }
  const ids = new Set<string>();
  for (const task of plan.tasks) {
    if (!task || typeof task.id !== "string" || !task.id.trim() || ids.has(task.id)) errors.push({ code: "DUPLICATE_TASK", message: "Task ID is empty or duplicated: " + (task?.id ?? "<invalid>") });
    if (task && typeof task.id === "string") ids.add(task.id);
    if (!task || typeof task.title !== "string" || !task.title.trim() || !["inspect", "local_test", "nonprod_write", "database_migration", "protected_merge", "production_deploy"].includes(task.operation) || !["read_only", "side_effect", "high_impact", "critical"].includes(task.risk)) errors.push({ code: "INVALID_TASK", message: "Task title, operation or risk is invalid: " + (task?.id ?? "<invalid>") });
    if (!task || !Array.isArray(task.acceptanceCriteria) || !task.acceptanceCriteria.length || task.acceptanceCriteria.some(x => typeof x !== "string" || !x.trim())) errors.push({ code: "MISSING_ACCEPTANCE_CRITERIA", message: "Task has no usable acceptance criteria: " + (task?.id ?? "<invalid>") });
    if (!task || !Array.isArray(task.dependencies) || task.dependencies.some(dep => typeof dep !== "string" || !dep.trim())) errors.push({ code: "UNKNOWN_DEPENDENCY", message: "Task dependencies must be nonblank string IDs: " + (task?.id ?? "<invalid>") });
  }
  for (const task of plan.tasks) if (task && Array.isArray(task.dependencies)) for (const dep of task.dependencies) if (!ids.has(dep)) errors.push({ code: "UNKNOWN_DEPENDENCY", message: "Unknown dependency " + dep + " on " + task.id });
  const byId = new Map(plan.tasks.filter(Boolean).map(t => [t.id, t]));
  const visiting = new Set<string>(), visited = new Set<string>();
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const dep of byId.get(id)?.dependencies ?? []) if (byId.has(dep) && visit(dep)) return true;
    visiting.delete(id); visited.add(id); return false;
  };
  for (const task of plan.tasks) if (task && typeof task.id === "string" && visit(task.id)) { errors.push({ code: "DEPENDENCY_CYCLE", message: "Campaign dependency graph contains a cycle." }); break; }
  return errors;
}
function validRecords(plan: OsboPlan, records: OsboTaskRecord[]): boolean {
  if (!Array.isArray(records)) return false;
  const taskIds = new Set(plan.tasks.map(t => t.id));
  const seen = new Set<string>();
  return records.every(record =>
    !!record &&
    typeof record.id === "string" &&
    taskIds.has(record.id) &&
    !seen.has(record.id) &&
    (seen.add(record.id), true) &&
    VALID_STATES.has(record.state) &&
    Array.isArray(record.evidenceRefs) &&
    record.evidenceRefs.every(ref => typeof ref === "string" && ref.trim().length > 0)
  );
}
export function getOsboReadyTasks(plan: OsboPlan, records: OsboTaskRecord[]): OsboReadyTask[] {
  if (validateOsboPlan(plan).length || !validRecords(plan, records)) return [];
  const state = new Map(records.map(r => [r.id, r.state]));
  return plan.tasks.filter(t => (state.get(t.id) ?? "pending") === "pending")
    .filter(t => t.dependencies.every(dep => state.get(dep) === "passed"))
    .map(task => PROTECTED.has(task.operation)
      ? { task, schedulingEligible: false, blockedReason: "Protected operation requires independent trusted-host WARP GATE verification; the planner cannot consume or validate grants." }
      : { task, schedulingEligible: true });
}
export function isOsboCampaignEvidenceComplete(plan: OsboPlan, records: OsboTaskRecord[]): boolean {
  if (validateOsboPlan(plan).length || !validRecords(plan, records)) return false;
  const byId = new Map(records.map(r => [r.id, r]));
  return plan.tasks.every(t => { const r = byId.get(t.id); return r?.state === "passed" && r.evidenceRefs.length > 0; });
}

/**
 * Canonical campaign definition. This is a plan only: it does not provision
 * external services, run migrations, merge code, or deploy production.
 */
export function createOsboGreenIntegrationPlan(): OsboPlan {
  const task = (id: string, title: string, dependencies: string[], operation: OsboOperation, risk: OsboRisk, acceptanceCriteria: string[]): OsboTask =>
    ({ id, title, dependencies, operation, risk, acceptanceCriteria });
  return {
    campaignId: "COSMOS-GREEN-INTEGRATION-OSBO-001",
    tasks: [
      task("P00-PRESCAN", "Repository and environment prescan", [], "inspect", "read_only", ["Commit and branch baseline recorded", "Existing engines and registries reconciled", "No duplicate lifecycle or evidence authority introduced"]),
      task("P01-ISSUER", "Trusted WARP GATE issuer and key provisioning", ["P00-PRESCAN"], "inspect", "read_only", ["Issuer, audience, key provenance and revocation evidence verified"]),
      task("P02-IDENTITY", "Identity and tenant binding", ["P01-ISSUER"], "local_test", "read_only", ["Actor and tenant derive from verified identity and membership", "Tenant isolation tests pass"]),
      task("P03-APPROVAL", "Approval, revocation and audit integration", ["P02-IDENTITY"], "local_test", "read_only", ["Approval and revocation paths are verified", "Durable audit references are traceable"]),
      task("P04-PERSISTENCE", "Persistence and recovery qualification", ["P03-APPROVAL"], "local_test", "read_only", ["Task lifecycle persists atomically", "Replay prevention and recovery are verified"]),
      task("P05-DISPATCH", "Provider registry and authorization-bound dispatch", ["P04-PERSISTENCE"], "local_test", "read_only", ["Provider identity is attested", "Dispatch revalidates task-bound authorization at execution time"]),
      task("P06-GREEN", "GREEN Card lifecycle integration", ["P05-DISPATCH"], "local_test", "read_only", ["Existing Task Ledger and CUGC remain authoritative", "GREEN requires implementation and validation evidence"]),
      task("P07-ADVERSARIAL", "Adversarial and recovery verification", ["P06-GREEN"], "local_test", "read_only", ["Expiry, replay, mismatch, denial and tenant-isolation cases pass", "Failure and rollback behavior is documented"]),
      task("P08-CERTIFICATION", "METR and CUGC assessment", ["P07-ADVERSARIAL"], "local_test", "read_only", ["METR results are reproducible and scoped", "CUGC assessment references evidence and residual risks"]),
      task("P09-HUMAN-GATE", "Final Human Gate", ["P08-CERTIFICATION"], "inspect", "read_only", ["Consolidated GREEN, AMBER, RED or GREY decision recorded", "Deployment authorization remains separate"])
    ]
  };
}

/**
 * Two modular build lines reuse the same lifecycle; this register is not a
 * second lifecycle engine, task ledger, evidence store or authorization layer.
 */
export const COSMOS_SHARED_BUILD_LIFECYCLE = [
  "SENSE", "UNDERSTAND", "DISCOVER", "PURIFY", "RECONCILE", "TRANSFORM",
  "COMPOSE", "AUTHORIZE", "ORCHESTRATE", "EXECUTE", "VERIFY",
  "BENCHMARK", "CERTIFY", "RELEASE", "EVOLVE"
] as const;
export type OsboBuildLineId = "LINE-A-TRUSTED-RUNTIME" | "LINE-B-OSBO-ASSURANCE";
export type OsboBuildClassification = "BLOCKER" | "NON_BLOCKER";
export interface OsboBuildItem {
  id: string;
  classification: OsboBuildClassification;
  state: "OPEN" | "READY" | "IN_PROGRESS" | "VERIFIED" | "EXTERNAL_DEPENDENCY";
  description: string;
  evidenceRequired: string[];
}
export interface OsboBuildLine {
  id: OsboBuildLineId;
  name: string;
  objective: string;
  lifecycle: typeof COSMOS_SHARED_BUILD_LIFECYCLE;
  items: readonly OsboBuildItem[];
}
export const COSMOS_TWO_BUILD_LINES: readonly OsboBuildLine[] = [
  {
    id: "LINE-A-TRUSTED-RUNTIME",
    name: "Trusted Runtime and Authorization",
    objective: "Qualify trusted identity, WARP GATE, tenant isolation, persistence and grant-bound dispatch.",
    lifecycle: COSMOS_SHARED_BUILD_LIFECYCLE,
    items: [
      { id: "A1-ISSUER", classification: "BLOCKER", state: "EXTERNAL_DEPENDENCY", description: "Provision and verify trusted issuer, audience, pinned public key, rotation and revocation.", evidenceRequired: ["Issuer/audience proof", "Key provenance", "Rotation and revocation proof"] },
      { id: "A2-IDENTITY", classification: "BLOCKER", state: "OPEN", description: "Map authenticated identity to active membership, authoritative roles and scopes.", evidenceRequired: ["Verified principal", "Active membership", "Role/scope tests"] },
      { id: "A3-TENANT-RLS", classification: "BLOCKER", state: "OPEN", description: "Prove trusted tenant/subject context and RLS with intended non-production runtime role.", evidenceRequired: ["Trusted request context", "RLS tests", "Cross-tenant denial", "Least-privilege role proof"] },
      { id: "A4-PERSISTENCE", classification: "BLOCKER", state: "OPEN", description: "Prove durable lifecycle/audit persistence and atomic replay consumption against actual DB adapter.", evidenceRequired: ["Migration review", "Runtime-role integration", "Atomic replay test", "Recovery/rollback evidence"] },
      { id: "A5-DISPATCH", classification: "BLOCKER", state: "OPEN", description: "Bind provider-attested dispatch to exact task, operation, actor, tenant, scope and parameters.", evidenceRequired: ["Provider attestation", "Grant-binding tests", "Execution-time revalidation"] },
      { id: "A6-LOCAL-ADVERSARIAL", classification: "NON_BLOCKER", state: "READY", description: "Expand local tests for malformed claims, mismatch, expiry and replay.", evidenceRequired: ["Deterministic adversarial test report"] }
    ]
  },
  {
    id: "LINE-B-OSBO-ASSURANCE",
    name: "OSBO Lifecycle and Assurance",
    objective: "Integrate the single campaign planner with existing governance and produce assurance evidence.",
    lifecycle: COSMOS_SHARED_BUILD_LIFECYCLE,
    items: [
      { id: "B1-OSBO-CI", classification: "BLOCKER", state: "IN_PROGRESS", description: "Current PR #41 head requires successful CI validation before planner increment is accepted.", evidenceRequired: ["Current-head typecheck", "OSBO/full test suite", "Lint", "Production build"] },
      { id: "B2-TASK-LEDGER", classification: "BLOCKER", state: "OPEN", description: "Connect campaign checkpoints to the existing authoritative Task Ledger; do not create another ledger.", evidenceRequired: ["Atomic lifecycle integration", "Resume/checkpoint tests", "No-duplicate review"] },
      { id: "B3-CRAFT-RECOVERY", classification: "NON_BLOCKER", state: "READY", description: "Define and test deterministic CRAFT recovery routing using existing CRAFT.", evidenceRequired: ["Failure taxonomy", "Recovery routing tests"] },
      { id: "B4-EVIDENCE", classification: "BLOCKER", state: "OPEN", description: "Bind transitions and passed tasks to immutable evidence references, source commit and verifier identity.", evidenceRequired: ["Evidence provenance chain", "Append-only audit linkage", "Tamper/omission tests"] },
      { id: "B5-METR-CUGC", classification: "BLOCKER", state: "OPEN", description: "Complete reproducible internal METR-aligned measures and evidence-backed CUGC assessment.", evidenceRequired: ["Versioned benchmark protocol", "Repeatable results", "CUGC assessment"] },
      { id: "B6-HUMAN-GATE", classification: "BLOCKER", state: "OPEN", description: "Record final cross-line GREEN/AMBER/RED/GREY decision and residual-risk disposition.", evidenceRequired: ["Cross-line evidence ledger", "Qualification decision"] },
      { id: "B7-DOCUMENTATION", classification: "NON_BLOCKER", state: "READY", description: "Maintain operator documentation and handoff without changing runtime authority.", evidenceRequired: ["Documentation review"] }
    ]
  }
] as const;
export function getOsboBuildBlockers(): OsboBuildItem[] {
  return COSMOS_TWO_BUILD_LINES.flatMap(line => line.items).filter(item => item.classification === "BLOCKER" && item.state !== "VERIFIED");
}
export function getOsboBuildNonBlockers(): OsboBuildItem[] {
  return COSMOS_TWO_BUILD_LINES.flatMap(line => line.items).filter(item => item.classification === "NON_BLOCKER");
}
export function getOsboRunnableNonBlockers(id: OsboBuildLineId): OsboBuildItem[] {
  return COSMOS_TWO_BUILD_LINES.find(line => line.id === id)?.items.filter(item => item.classification === "NON_BLOCKER" && (item.state === "READY" || item.state === "IN_PROGRESS")) ?? [];
}

export type OsboFailureKind = "authorization_denied" | "authorization_expired" | "authorization_revoked" | "provider_unavailable" | "planner_invalid" | "dependency_missing" | "execution_failed" | "verification_failed" | "benchmark_regression" | "unknown";
export interface OsboRecoveryDecision { kind: OsboFailureKind; route: "HALT" | "FAIL_CLOSED" | "REPAIR_PLAN" | "WAIT_DEPENDENCY" | "CRAFT_DIAGNOSE" | "REWORK_AND_REVERIFY" | "BLOCK_PROMOTION" | "MANUAL_REVIEW"; retryAllowed: false | "AFTER_REVALIDATION" | "AFTER_CORRECTION"; requiredEvidence: string[]; }
export function classifyOsboFailure(kind: OsboFailureKind): OsboRecoveryDecision {
  switch (kind) {
    case "authorization_denied":
    case "authorization_expired":
    case "authorization_revoked":
      return { kind, route: "HALT", retryAllowed: false, requiredEvidence: ["Authorization decision", "Grant identity and denial reason"] };
    case "provider_unavailable":
      return { kind, route: "FAIL_CLOSED", retryAllowed: "AFTER_REVALIDATION", requiredEvidence: ["Provider health evidence", "Fresh authorization validation"] };
    case "planner_invalid":
      return { kind, route: "REPAIR_PLAN", retryAllowed: "AFTER_CORRECTION", requiredEvidence: ["Validation errors", "Corrected plan revision"] };
    case "dependency_missing":
      return { kind, route: "WAIT_DEPENDENCY", retryAllowed: "AFTER_REVALIDATION", requiredEvidence: ["Dependency identity", "Passed dependency evidence"] };
    case "execution_failed":
      return { kind, route: "CRAFT_DIAGNOSE", retryAllowed: "AFTER_REVALIDATION", requiredEvidence: ["Execution trace", "CRAFT diagnosis", "Idempotency and authorization recheck"] };
    case "verification_failed":
      return { kind, route: "REWORK_AND_REVERIFY", retryAllowed: "AFTER_CORRECTION", requiredEvidence: ["Failed verification result", "Correction record", "New verification result"] };
    case "benchmark_regression":
      return { kind, route: "BLOCK_PROMOTION", retryAllowed: "AFTER_CORRECTION", requiredEvidence: ["Baseline comparison", "Regression analysis", "Passing repeat benchmark"] };
    default:
      return { kind: "unknown", route: "MANUAL_REVIEW", retryAllowed: false, requiredEvidence: ["Failure context", "Owner decision", "Audit reference"] };
  }
}


/**
 * Confirms that a receipt already validated by the canonical Evidence adapter
 * is bound to this exact task checkpoint. sourceRevision must be the immutable
 * source commit/version selected by the trusted caller. This does not persist,
 * verify signatures, or replace the canonical Evidence service.
 */
export function isOsboEvidenceReceiptBound(
  receipt: PersistedEvidenceReceipt,
  expected: {
    evidenceId: string;
    taskId: string;
    tenantId: string;
    workflowId: string;
    stepId: string;
    sourceRevision: string;
  },
): boolean {
  return !!receipt &&
    receipt.provenanceStatus === "verified" &&
    receipt.evidenceId === expected.evidenceId &&
    receipt.taskId === expected.taskId &&
    receipt.tenantId === expected.tenantId &&
    receipt.workflowId === expected.workflowId &&
    receipt.stepId === expected.stepId &&
    receipt.sourceRevision === expected.sourceRevision &&
    /^sha256:[a-f0-9]{64}$/.test(receipt.contentDigest) &&
    typeof receipt.verifierId === "string" && receipt.verifierId.trim().length > 0 &&
    typeof receipt.verificationReceiptId === "string" && receipt.verificationReceiptId.trim().length > 0 &&
    Number.isFinite(Date.parse(receipt.verifiedAt));
}
