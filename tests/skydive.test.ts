import test from "node:test";
import assert from "node:assert/strict";
import {
  addEvidence,
  advanceMission,
  closeMission,
  closeScopeFinding,
  completeObservation,
  beginVerification,
  createMission,
  recordAuthorization,
  startExecution,
} from "../lib/skydive";
import type { AuthorizationDecision, AuthorizationVerifier, MissionEvidence, MissionRecord } from "../lib/skydive";

function mission(): MissionRecord {
  return createMission({
    id: "mission-test-1",
    objective: "Inspect an approved application",
    requestedBy: "test",
    scope: {
      objective: "Read-only inspection",
      allowedTargets: ["approved-app"],
      excludedTargets: ["production-db"],
      maxSteps: 5,
    },
  });
}

function toAuthorization(m: MissionRecord): MissionRecord {
  let next = advanceMission(m, "perceiving", { actor: "test", reason: "observe" });
  next = advanceMission(next, "interpreting", { actor: "test", reason: "interpret" });
  next = advanceMission(next, "planning", { actor: "test", reason: "plan" });
  return advanceMission(next, "awaiting_authorization", { actor: "test", reason: "request policy decision" });
}

const approval: AuthorizationDecision = {
  decisionId: "decision-1",
  missionId: "mission-test-1",
  approved: true,
  decidedBy: "warp-gate-test",
  decidedAt: "2026-12-28T00:00:00.000Z",
  risk: "low",
  permittedActions: ["inspect"],
  reason: "Approved for read-only inspection",
  expiresAt: "2099-12-31T23:59:59.000Z",
  issuer: "cosmos-warp-gate",
  audience: "cosmos-skydive",
  nonce: "nonce-test-1",
  signature: "test-signature",
};

const testVerifier: AuthorizationVerifier = {
  verify: (decision) => decision.signature === "test-signature" && decision.issuer === "cosmos-warp-gate" && decision.audience === "cosmos-skydive",
};

test("mission follows the governed happy path and closes only with verification evidence", () => {
  let m = toAuthorization(mission());
  m = recordAuthorization(m, approval, testVerifier, { actor: "warp-gate", reason: "approved" });
  m = startExecution(m, { actor: "skydive", reason: "begin authorized work" });
  m = completeObservation(m, { actor: "rdc", reason: "state captured" });
  m = beginVerification(m, { actor: "skydive", reason: "verify expected state" });
  const evidence: MissionEvidence = {
    id: "verify-1",
    missionId: m.id,
    kind: "verification",
    description: "Expected application state confirmed",
    observedAt: new Date().toISOString(),
    source: "independent-check",
  };
  m = addEvidence(m, evidence);
  m = closeMission(m, "success", "Verified", { actor: "skydive", reason: "verification passed" });
  assert.equal(m.status, "closed");
  assert.equal(m.outcome, "success");
});

test("execution is blocked without an approved WARP GATE decision", () => {
  const m = toAuthorization(mission());
  assert.throws(() => advanceMission(m, "authorized", { actor: "test", reason: "simulate invalid bypass" }), /reserved for a WARP GATE decision/);
});

test("successful closure is blocked without verification evidence", () => {
  let m = toAuthorization(mission());
  m = recordAuthorization(m, approval, testVerifier, { actor: "warp-gate", reason: "approved" });
  m = startExecution(m, { actor: "skydive", reason: "execute" });
  m = completeObservation(m, { actor: "rdc", reason: "observed" });
  m = beginVerification(m, { actor: "skydive", reason: "verify" });
  assert.throws(() => closeMission(m, "success", "unproven", { actor: "test", reason: "close" }), /verification evidence/);
});

test("authorization already expired at decision-recording time is rejected", () => {
  const m = toAuthorization(mission());
  const expired = { ...approval, expiresAt: "2000-01-01T00:00:00.000Z" };
  assert.throws(
    () => recordAuthorization(m, expired, testVerifier, {
      actor: "warp-gate",
      reason: "stale approval",
      at: "2026-12-28T00:00:00.000Z",
    }),
    /already expired/,
  );
});

test("authorization that expires after recording is rejected before execution", () => {
  let m = toAuthorization(mission());
  const validAtRecord = {
    ...approval,
    expiresAt: "2026-12-28T01:00:00.000Z",
  };
  m = recordAuthorization(m, validAtRecord, testVerifier, {
    actor: "warp-gate",
    reason: "approval valid at record time",
    at: "2026-12-28T00:00:00.000Z",
  });
  assert.throws(
    () => startExecution(m, {
      actor: "skydive",
      reason: "execute after expiry",
      at: "2026-12-28T02:00:00.000Z",
    }),
    /authorization expired/,
  );
});

test("out-of-scope discoveries are closed with explicit audit evidence", () => {
  const m = closeScopeFinding(mission(), {
    id: "scope-1",
    description: "Update production database",
    proposedTarget: "production-db",
    disposition: "defer",
    closureReason: "Outside the read-only application inspection mission",
    followUp: "Create a separately authorized database maintenance mission",
  });
  assert.equal(m.scopeFindings[0].closureStatus, "closed_out_of_scope");
  assert.equal(m.evidence.at(-1)?.kind, "scope");
  assert.match(m.evidence.at(-1)?.description ?? "", /Outside the read-only/);
});

test("a denied WARP GATE decision rejects the mission", () => {
  const denied = { ...approval, approved: false, permittedActions: [], reason: "Policy denied" };
  const m = recordAuthorization(toAuthorization(mission()), denied, testVerifier, {
    actor: "warp-gate",
    reason: "denied",
  });
  assert.equal(m.status, "rejected");
  assert.equal(m.outcome, "rejected");
});

test("excluded and allowed target overlap is rejected at intake", () => {
  assert.throws(() => createMission({
    id: "bad",
    objective: "bad",
    requestedBy: "test",
    scope: { objective: "bad", allowedTargets: ["same"], excludedTargets: ["same"], maxSteps: 1 },
  }), /both allowed and excluded/);
});

test("invalid lifecycle transitions are rejected", () => {
  assert.throws(() => advanceMission(mission(), "executing", {
    actor: "test",
    reason: "skip gates",
  }), /Invalid mission transition/);
});


test("unsigned or untrusted WARP GATE decisions cannot authorize a mission", () => {
  const forged = { ...approval, signature: "forged" };
  assert.throws(
    () => recordAuthorization(toAuthorization(mission()), forged, testVerifier, {
      actor: "warp-gate",
      reason: "forged approval",
    }),
    /signature verification failed/,
  );
});

test("WARP GATE verifier enforces issuer and audience claims", () => {
  const wrongAudience = { ...approval, audience: "another-service" };
  assert.throws(
    () => recordAuthorization(toAuthorization(mission()), wrongAudience, testVerifier, {
      actor: "warp-gate",
      reason: "wrong audience",
    }),
    /signature verification failed/,
  );
});
