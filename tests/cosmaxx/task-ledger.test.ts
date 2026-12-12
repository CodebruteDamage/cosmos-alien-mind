import assert from "node:assert/strict";
import test from "node:test";
import { evaluateTaskTransition } from "../../lib/orchestration/task-ledger";

const base = {
  actorSubject: "user:operator-1",
  reason: "Acceptance evidence recorded",
  expectedVersion: 2,
};

test("accepts the normal lifecycle sequence one step at a time", () => {
  const result = evaluateTaskTransition({ ...base, from: "CREATED", to: "INTAKE" });
  assert.equal(result.allowed, true);
  if (result.allowed) assert.equal(result.nextVersion, 3);
});

test("rejects skipped lifecycle gates", () => {
  const result = evaluateTaskTransition({ ...base, from: "CREATED", to: "EXECUTING" });
  assert.equal(result.allowed, false);
});

test("requires task risk classification and verified WARP GATE authorization", () => {
  const missingRisk = evaluateTaskTransition({
    ...base, from: "PLANNED", to: "AUTHORIZED", warpGateDecisionVerified: true,
  });
  const missingGate = evaluateTaskTransition({
    ...base, from: "PLANNED", to: "AUTHORIZED", risk: "side_effect",
  });
  assert.equal(missingRisk.allowed, false);
  assert.equal(missingGate.allowed, false);
});

test("blocks consequential PLANNED-to-AUTHORIZED bypass even when approval flags are supplied", () => {
  const result = evaluateTaskTransition({
    ...base, from: "PLANNED", to: "AUTHORIZED", risk: "consequential",
    warpGateDecisionVerified: true, humanApprovalVerified: true,
    evidenceRefs: ["human_approval"],
  });
  assert.equal(result.allowed, false);
  if (!result.allowed) assert.match(result.reason, /AWAITING_APPROVAL/);
});

test("requires verified human approval and its evidence for consequential authorization", () => {
  const missingApproval = evaluateTaskTransition({
    ...base, from: "AWAITING_APPROVAL", to: "AUTHORIZED", risk: "consequential",
    warpGateDecisionVerified: true, evidenceRefs: ["warp_gate_decision"],
  });
  const missingEvidence = evaluateTaskTransition({
    ...base, from: "AWAITING_APPROVAL", to: "AUTHORIZED", risk: "consequential",
    warpGateDecisionVerified: true, humanApprovalVerified: true,
  });
  assert.equal(missingApproval.allowed, false);
  assert.equal(missingEvidence.allowed, false);
});

test("accepts consequential authorization only after approval gate and evidence", () => {
  const result = evaluateTaskTransition({
    ...base, from: "AWAITING_APPROVAL", to: "AUTHORIZED", risk: "consequential",
    warpGateDecisionVerified: true, humanApprovalVerified: true,
    evidenceRefs: ["human_approval"],
  });
  assert.equal(result.allowed, true);
  if (result.allowed) {
    assert.equal(result.nextVersion, 3);
    assert.ok(result.requiredEvidence.includes("human_approval"));
    assert.ok(result.requiredEvidence.includes("warp_gate_decision"));
  }
});

test("preserves direct authorization for non-consequential tasks with verified WARP GATE", () => {
  const result = evaluateTaskTransition({
    ...base, from: "PLANNED", to: "AUTHORIZED", risk: "side_effect",
    warpGateDecisionVerified: true,
  });
  assert.equal(result.allowed, true);
});

test("requires independent validation and audit before completion", () => {
  const denied = evaluateTaskTransition({ ...base, from: "VALIDATING", to: "COMPLETED", validationPassed: true });
  const allowed = evaluateTaskTransition({
    ...base, from: "VALIDATING", to: "COMPLETED",
    validationPassed: true, auditPassed: true,
  });
  assert.equal(denied.allowed, false);
  assert.equal(allowed.allowed, true);
});

test("terminal states cannot be reopened", () => {
  const result = evaluateTaskTransition({ ...base, from: "COMPLETED", to: "RECOVERING" });
  assert.equal(result.allowed, false);
});
