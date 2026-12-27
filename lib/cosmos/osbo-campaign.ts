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
export interface OsboAuthorization { allowed: boolean; authorizationId?: string; expiresAt?: string; reason?: string; }
export interface OsboReadyTask { task: OsboTask; dispatchable: boolean; blockedReason?: string; }
const PROTECTED = new Set<OsboOperation>(["database_migration", "protected_merge", "production_deploy"]);
function validGrant(auth: OsboAuthorization | undefined, nowMs: number): boolean {
  if (!auth?.allowed || !auth.authorizationId || !auth.expiresAt) return false;
  const expiry = Date.parse(auth.expiresAt);
  return Number.isFinite(expiry) && expiry > nowMs;
}
export function validateOsboPlan(plan: OsboPlan): OsboPlanError[] {
  const errors: OsboPlanError[] = [];
  if (!plan.campaignId.trim() || plan.tasks.length === 0) return [{ code: "INVALID_CAMPAIGN", message: "Campaign ID and at least one task are required." }];
  const ids = new Set<string>();
  for (const task of plan.tasks) {
    if (!task.id.trim() || ids.has(task.id)) errors.push({ code: "DUPLICATE_TASK", message: "Task ID is empty or duplicated: " + task.id });
    ids.add(task.id);
    if (!task.acceptanceCriteria.length || task.acceptanceCriteria.some(x => !x.trim())) errors.push({ code: "MISSING_ACCEPTANCE_CRITERIA", message: "Task has no usable acceptance criteria: " + task.id });
  }
  for (const task of plan.tasks) for (const dep of task.dependencies) if (!ids.has(dep)) errors.push({ code: "UNKNOWN_DEPENDENCY", message: "Unknown dependency " + dep + " on " + task.id });
  const byId = new Map(plan.tasks.map(t => [t.id, t]));
  const visiting = new Set<string>(), visited = new Set<string>();
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const dep of byId.get(id)?.dependencies ?? []) if (byId.has(dep) && visit(dep)) return true;
    visiting.delete(id); visited.add(id); return false;
  };
  for (const task of plan.tasks) if (visit(task.id)) { errors.push({ code: "DEPENDENCY_CYCLE", message: "Campaign dependency graph contains a cycle." }); break; }
  return errors;
}
export function getOsboReadyTasks(plan: OsboPlan, records: OsboTaskRecord[], authorizations: Partial<Record<OsboOperation, OsboAuthorization>> = {}, nowMs: number = Date.now()): OsboReadyTask[] {
  if (validateOsboPlan(plan).length) return [];
  const state = new Map(records.map(r => [r.id, r.state]));
  return plan.tasks.filter(t => (state.get(t.id) ?? "pending") === "pending")
    .filter(t => t.dependencies.every(dep => state.get(dep) === "passed"))
    .map(task => {
      if (!PROTECTED.has(task.operation)) return { task, dispatchable: true };
      if (!validGrant(authorizations[task.operation], nowMs)) return { task, dispatchable: false, blockedReason: "A current operation-specific WARP GATE authorization is required." };
      return { task, dispatchable: true };
    });
}
export function isOsboCampaignEvidenceComplete(plan: OsboPlan, records: OsboTaskRecord[]): boolean {
  if (validateOsboPlan(plan).length) return false;
  const byId = new Map(records.map(r => [r.id, r]));
  return plan.tasks.every(t => { const r = byId.get(t.id); return r?.state === "passed" && r.evidenceRefs.length > 0; });
}