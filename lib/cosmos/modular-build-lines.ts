/**
 * Two build lines using one shared modular lifecycle contract.
 * This is planning/status data, not an execution grant or persistence engine.
 */
export type BuildLineId = "LINE-A-TRUSTED-RUNTIME" | "LINE-B-OSBO-ASSURANCE";
export type BuildItemClass = "BLOCKER" | "NON_BLOCKER";
export type BuildItemState = "OPEN" | "READY" | "IN_PROGRESS" | "VERIFIED" | "EXTERNAL_DEPENDENCY";
export interface BuildItem {
  id: string;
  classification: BuildItemClass;
  state: BuildItemState;
  description: string;
  evidenceRequired: string[];
  blocks: string[];
}
export interface ModularBuildLine {
  id: BuildLineId;
  name: string;
  objective: string;
  sharedLifecycle: readonly string[];
  items: readonly BuildItem[];
}
const lifecycle = [
  "SENSE", "UNDERSTAND", "DISCOVER", "PURIFY", "RECONCILE",
  "TRANSFORM", "COMPOSE", "AUTHORIZE", "ORCHESTRATE", "EXECUTE",
  "VERIFY", "BENCHMARK", "CERTIFY", "RELEASE", "EVOLVE"
] as const;
export const COSMOS_BUILD_LINES: readonly ModularBuildLine[] = [
  {
    id: "LINE-A-TRUSTED-RUNTIME",
    name: "Trusted Runtime and Authorization",
    objective: "Establish trusted identity, WARP GATE verification, tenant isolation, persistence and grant-bound dispatch.",
    sharedLifecycle: lifecycle,
    items: [
      { id: "A1-ISSUER", classification: "BLOCKER", state: "EXTERNAL_DEPENDENCY", description: "Provision and independently verify the WARP GATE issuer, audience, public-key provenance, rotation and revocation source.", evidenceRequired: ["Issuer identity", "Pinned key provenance", "Audience configuration", "Rotation and revocation proof"], blocks: ["A2-IDENTITY", "A3-TENANT", "A4-PERSISTENCE", "A5-DISPATCH"] },
      { id: "A2-IDENTITY", classification: "BLOCKER", state: "OPEN", description: "Replace generic authenticated-role assumptions with verified active membership and authoritative role/scope mapping.", evidenceRequired: ["Verified principal", "Active membership proof", "Role and scope mapping tests"], blocks: ["A5-DISPATCH"] },
      { id: "A3-TENANT", classification: "BLOCKER", state: "OPEN", description: "Prove trusted tenant/subject context and row-level isolation using the intended non-production runtime role.", evidenceRequired: ["Trusted request context", "RLS policy tests", "Cross-tenant denial tests", "Least-privilege runtime-role proof"], blocks: ["A4-PERSISTENCE", "A5-DISPATCH"] },
      { id: "A4-PERSISTENCE", classification: "BLOCKER", state: "OPEN", description: "Qualify durable task lifecycle, audit and atomic replay consumption against the actual non-production database adapter.", evidenceRequired: ["Migration review package", "Runtime-role integration result", "Atomic replay test", "Recovery and rollback evidence"], blocks: ["A5-DISPATCH"] },
      { id: "A5-DISPATCH", classification: "BLOCKER", state: "OPEN", description: "Bind provider attestation and dispatch to task-, operation-, actor-, tenant-, scope- and parameter-specific grants.", evidenceRequired: ["Provider attestation", "Grant binding tests", "Expiry/revocation/replay denial tests", "Execution-time revalidation"], blocks: [] },
      { id: "A6-LOCAL-ADVERSARIAL", classification: "NON_BLOCKER", state: "READY", description: "Expand local adversarial fixtures for malformed claims, mismatched bindings, expiry and replay.", evidenceRequired: ["Deterministic test report"], blocks: [] }
    ]
  },
  {
    id: "LINE-B-OSBO-ASSURANCE",
    name: "OSBO Lifecycle and Assurance",
    objective: "Complete the single campaign planner, connect existing governance contracts, and produce reproducible assurance evidence.",
    sharedLifecycle: lifecycle,
    items: [
      { id: "B1-OSBO-PLANNER", classification: "NON_BLOCKER", state: "VERIFIED", description: "Stateless OSBO dependency planner, canonical 10-stage campaign and input validation are implemented in PR #41; latest commit still requires CI completion.", evidenceRequired: ["Commit reference", "Passing CI for current head"], blocks: [] },
      { id: "B2-TASK-LEDGER", classification: "BLOCKER", state: "OPEN", description: "Connect OSBO checkpoints to the existing authoritative Task Ledger and event persistence; do not add a second ledger.", evidenceRequired: ["Atomic lifecycle integration tests", "Resume/checkpoint evidence", "No-duplicate architecture review"], blocks: ["B5-CUGC", "B6-HUMAN-GATE"] },
      { id: "B3-CRAFT-RECOVERY", classification: "NON_BLOCKER", state: "READY", description: "Define deterministic CRAFT routing for planner, dependency, provider and verification failures using existing CRAFT.", evidenceRequired: ["Failure taxonomy", "Recovery routing tests"], blocks: [] },
      { id: "B4-EVIDENCE-PROVENANCE", classification: "BLOCKER", state: "OPEN", description: "Bind every state transition and passed work package to immutable evidence references, source commit and verifier identity.", evidenceRequired: ["Evidence provenance chain", "Append-only audit linkage", "Tamper/omission tests"], blocks: ["B5-CUGC", "B6-HUMAN-GATE"] },
      { id: "B5-CUGC-METR", classification: "BLOCKER", state: "OPEN", description: "Run reproducible internal METR-aligned measures and complete evidence-backed CUGC assessment after runtime and lifecycle integration.", evidenceRequired: ["Versioned benchmark protocol", "Repeatable results", "CUGC scope and residual-risk assessment"], blocks: ["B6-HUMAN-GATE"] },
      { id: "B6-HUMAN-GATE", classification: "BLOCKER", state: "OPEN", description: "Consolidate final qualification outcome after both lines pass their acceptance gates.", evidenceRequired: ["Cross-line evidence ledger", "GREEN/AMBER/RED/GREY decision", "Unresolved-risk disposition"], blocks: [] },
      { id: "B7-DOCUMENTATION", classification: "NON_BLOCKER", state: "READY", description: "Maintain the runbook, architecture map and operator handoff without changing runtime authority.", evidenceRequired: ["Updated documentation review"], blocks: [] }
    ]
  }
] as const;
export function getBuildLine(id: BuildLineId): ModularBuildLine | undefined {
  return COSMOS_BUILD_LINES.find(line => line.id === id);
}
export function getBuildBlockers(): BuildItem[] {
  return COSMOS_BUILD_LINES.flatMap(line => line.items).filter(item => item.classification === "BLOCKER" && item.state !== "VERIFIED");
}
export function getBuildNonBlockers(): BuildItem[] {
  return COSMOS_BUILD_LINES.flatMap(line => line.items).filter(item => item.classification === "NON_BLOCKER");
}
export function getRunnableBuildItems(id: BuildLineId): BuildItem[] {
  const line = getBuildLine(id);
  if (!line) return [];
  const blockedIds = new Set(line.items.filter(item => item.classification === "BLOCKER" && item.state !== "VERIFIED").map(item => item.id));
  return line.items.filter(item => item.classification === "NON_BLOCKER" && (item.state === "READY" || item.state === "IN_PROGRESS") && !item.blocks.some(target => blockedIds.has(target)));
}
