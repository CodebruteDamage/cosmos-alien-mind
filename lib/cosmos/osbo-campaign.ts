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
export interface OsboPlanError { code: "INVALID_CAMPAIGN" | "DUPLICATE_TASK" | "UNKNOWN_DEPENDENCY" | "DEPENDENCY_CYCLE" | "MISSING_ACCEPTANCE_CRITERIA"; message: string; }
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
    if (!task || !Array.isArray(task.acceptanceCriteria) || !task.acceptanceCriteria.length || task.acceptanceCriteria.some(x => typeof x !== "string" || !x.trim())) errors.push({ code: "MISSING_ACCEPTANCE_CRITERIA", message: "Task has no usable acceptance criteria: " + (task?.id ?? "<invalid>") });
    if (!task || !Array.isArray(task.dependencies)) errors.push({ code: "UNKNOWN_DEPENDENCY", message: "Task dependencies must be an array: " + (task?.id ?? "<invalid>") });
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