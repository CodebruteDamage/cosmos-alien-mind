import test from "node:test";
import assert from "node:assert/strict";
import {
  addEvidence, advanceMission, closeMission, closeScopeFinding, completeObservation,
  beginVerification, createMission, recordAuthorization, startExecution,
  MASTER_ANALYZER_LOADOUT, SKYDIVE_PHASES, validateLoadout,
} from "../lib/skydive";
import type { AuthorizationDecision, MissionEvidence, MissionRecord } from "../lib/skydive";

function mission(): MissionRecord {
  return createMission({
    id: "mission-test-1", objective: "Inspect an approved application", requestedBy: "test",
    scope: { objective: "Read-only inspection", allowedTargets: ["approved-app"], excludedTargets: ["production-db"], maxSteps: 5 },
  });
}
function toAuthorization(m: MissionRecord): MissionRecord {
  let next = advanceMission(m, "perceiving", { actor: "test", reason: "observe" });
  next = advanceMission(next, "interpreting", { actor: "test", reason: "interpret" });
  next = advanceMission(next, "planning", { actor: "test", reason: "plan" });
  return advanceMission(next, "awaiting_authorization", { actor: "test", reason: "request policy decision" });
}
const approval: AuthorizationDecision = {
  decisionId: "decision-1", missionId: "mission-test-1", approved: true, decidedBy: "warp-gate-test",
  decidedAt: new Date().toISOString(), risk: "low", permittedActions: ["inspect"], reason: "Approved for read-only inspection",
};

test("mission follows governed happy path and closes only with verification evidence", () => {
  let m = toAuthorization(mission());
  m = recordAuthorization(m, approval, { actor: "warp-gate", reason: "approved" });
  m = startExecution(m, { actor: "skydive", reason: "begin authorized work" });
  m = completeObservation(m, { actor: "rdc", reason: "state captured" });
  m = beginVerification(m, { actor: "skydive", reason: "verify expected state" });
  const evidence: MissionEvidence = { id: "verify-1", missionId: m.id, kind: "verification", description: "Expected application state confirmed", observedAt: new Date().toISOString(), source: "independent-check" };
  m = addEvidence(m, evidence);
  m = closeMission(m, "success", "Verified", { actor: "skydive", reason: "verification passed" });
  assert.equal(m.status, "closed"); assert.equal(m.outcome, "success");
});
test("execution is blocked without approved WARP GATE decision", () => {
  assert.throws(() => advanceMission(toAuthorization(mission()), "authorized", { actor: "test", reason: "bypass" }), /reserved for a WARP GATE decision/);
});
test("successful closure is blocked without verification evidence", () => {
  let m = toAuthorization(mission());
  m = recordAuthorization(m, approval, { actor: "warp-gate", reason: "approved" });
  m = startExecution(m, { actor: "skydive", reason: "execute" });
  m = completeObservation(m, { actor: "rdc", reason: "observed" });
  m = beginVerification(m, { actor: "skydive", reason: "verify" });
  assert.throws(() => closeMission(m, "success", "unproven", { actor: "test", reason: "close" }), /verification evidence/);
});
test("expired authorization is rejected before execution", () => {
  const m = recordAuthorization(toAuthorization(mission()), { ...approval, expiresAt: "2000-01-01T00:00:00.000Z" }, { actor: "warp-gate", reason: "stale approval" });
  assert.throws(() => startExecution(m, { actor: "skydive", reason: "execute" }), /expired/);
});
test("out-of-scope discoveries are closed with explicit audit evidence", () => {
  const m = closeScopeFinding(mission(), { id: "scope-1", description: "Update production database", proposedTarget: "production-db", disposition: "defer", closureReason: "Outside read-only scope", followUp: "Create separately authorized mission" });
  assert.equal(m.scopeFindings[0].closureStatus, "closed_out_of_scope");
  assert.equal(m.evidence.at(-1)?.kind, "scope");
});
test("denied WARP GATE decision rejects mission", () => {
  const m = recordAuthorization(toAuthorization(mission()), { ...approval, approved: false, permittedActions: [], reason: "Policy denied" }, { actor: "warp-gate", reason: "denied" });
  assert.equal(m.status, "rejected"); assert.equal(m.outcome, "rejected");
});
test("excluded and allowed target overlap is rejected at intake", () => {
  assert.throws(() => createMission({ id: "bad", objective: "bad", requestedBy: "test", scope: { objective: "bad", allowedTargets: ["same"], excludedTargets: ["same"], maxSteps: 1 } }), /both allowed and excluded/);
});
test("invalid lifecycle transitions are rejected", () => {
  assert.throws(() => advanceMission(mission(), "executing", { actor: "test", reason: "skip gates" }), /Invalid mission transition/);
});
test("SKYDIVE phase catalogue matches the complete mission status vocabulary", () => {
  assert.deepEqual([...SKYDIVE_PHASES].sort(), ["authorized","awaiting_authorization","closed","escalated","executing","intake","interpreting","observing","perceiving","planning","recovering","rejected","verifying"].sort());
});
test("Master Analyzer loadout stays AMBER until a real adapter is registered", () => {
  const readiness = validateLoadout(MASTER_ANALYZER_LOADOUT);
  assert.equal(readiness.ready, false);
  assert.ok(readiness.errors.some((error) => error.includes("registered execution adapter")));
  assert.equal(MASTER_ANALYZER_LOADOUT.governance.authorizationAuthority, "WARP_GATE");
  assert.equal(MASTER_ANALYZER_LOADOUT.governance.productionWritesAllowed, false);
});
test("loadout rejects overlapping allowed and excluded targets", () => {
  const invalid = { ...MASTER_ANALYZER_LOADOUT, execution: { ...MASTER_ANALYZER_LOADOUT.execution, adapterIds: ["rdc-isolated"] }, scope: { ...MASTER_ANALYZER_LOADOUT.scope, excludedTargets: [...MASTER_ANALYZER_LOADOUT.scope.excludedTargets, "master-analyzer"] } };
  const readiness = validateLoadout(invalid, ["rdc-isolated"]);
  assert.equal(readiness.ready, false);
  assert.ok(readiness.errors.some((error) => error.includes("both allowed and excluded")));
});
test("loadout rejects adapter IDs absent from discovered registry", () => {
  const configured = { ...MASTER_ANALYZER_LOADOUT, execution: { ...MASTER_ANALYZER_LOADOUT.execution, adapterIds: ["not-registered"] } };
  const readiness = validateLoadout(configured, []);
  assert.equal(readiness.ready, false);
  assert.ok(readiness.errors.some((error) => error.includes("not-registered")));
});
