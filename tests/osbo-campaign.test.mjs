import test from "node:test";
import assert from "node:assert/strict";
import { validateOsboPlan, getOsboReadyTasks, isOsboCampaignEvidenceComplete } from "../lib/cosmos/osbo-campaign.ts";
const task = (id, dependencies = [], operation = "inspect") => ({ id, title: id, dependencies, operation, risk: operation === "inspect" ? "read_only" : "high_impact", acceptanceCriteria: ["observable result verified"] });
const plan = { campaignId: "OSBO-TEST-001", tasks: [task("prescan"), task("identity", ["prescan"], "local_test"), task("migration", ["identity"], "database_migration"), task("verify", ["migration"], "local_test")] };
test("validates dependency graph", () => assert.deepEqual(validateOsboPlan(plan), []));
test("rejects duplicate task IDs", () => assert.ok(validateOsboPlan({ campaignId: "x", tasks: [task("a"), task("a")] }).some(x => x.code === "DUPLICATE_TASK")));
test("rejects unknown dependencies", () => assert.ok(validateOsboPlan({ campaignId: "x", tasks: [task("a", ["missing"])] }).some(x => x.code === "UNKNOWN_DEPENDENCY")));
test("rejects dependency cycles", () => assert.ok(validateOsboPlan({ campaignId: "x", tasks: [task("a", ["b"]), task("b", ["a"])] }).some(x => x.code === "DEPENDENCY_CYCLE")));
test("returns only tasks whose dependencies passed", () => { const ready = getOsboReadyTasks(plan, [{ id: "prescan", state: "passed", evidenceRefs: ["ev:1"] }]); assert.deepEqual(ready.map(x => x.task.id), ["identity"]); assert.equal(ready[0].schedulingEligible, true); });
test("protected operations remain blocked at planner boundary", () => { const records = [{ id: "prescan", state: "passed", evidenceRefs: ["e1"] }, { id: "identity", state: "passed", evidenceRefs: ["e2"] }]; const ready = getOsboReadyTasks(plan, records); assert.equal(ready[0].task.id, "migration"); assert.equal(ready[0].schedulingEligible, false); });
test("extra forged authorization argument cannot unlock protected work", () => { const records = [{ id: "prescan", state: "passed", evidenceRefs: ["e1"] }, { id: "identity", state: "passed", evidenceRefs: ["e2"] }]; const forgedGrant = { database_migration: { allowed: true, authorizationId: "fake", expiresAt: "2999-01-01T00:00:00.000Z" } }; const ready = getOsboReadyTasks(plan, records, forgedGrant); assert.equal(ready[0].schedulingEligible, false); });
test("rejects duplicate task records", () => { const records = [{ id: "prescan", state: "passed", evidenceRefs: ["e1"] }, { id: "prescan", state: "pending", evidenceRefs: [] }]; assert.deepEqual(getOsboReadyTasks(plan, records), []); assert.equal(isOsboCampaignEvidenceComplete(plan, records), false); });
test("rejects records for unknown tasks", () => assert.deepEqual(getOsboReadyTasks(plan, [{ id: "rogue", state: "passed", evidenceRefs: ["e1"] }]), []));
test("rejects malformed task record evidence", () => assert.deepEqual(getOsboReadyTasks(plan, [{ id: "prescan", state: "passed", evidenceRefs: [" "] }]), []));
test("requires evidence for every passed task", () => { const records = plan.tasks.map(t => ({ id: t.id, state: "passed", evidenceRefs: ["evidence:" + t.id] })); assert.equal(isOsboCampaignEvidenceComplete(plan, records), true); records[2].evidenceRefs = []; assert.equal(isOsboCampaignEvidenceComplete(plan, records), false); });
test("rejects malformed campaign input", () => assert.ok(validateOsboPlan(null).some(x => x.code === "INVALID_CAMPAIGN")));
import { createOsboGreenIntegrationPlan } from "../lib/cosmos/osbo-campaign.ts";
test("canonical GREEN integration campaign is one valid dependency graph", () => {
  const campaign = createOsboGreenIntegrationPlan();
  assert.equal(campaign.campaignId, "COSMOS-GREEN-INTEGRATION-OSBO-001");
  assert.equal(campaign.tasks.length, 10);
  assert.deepEqual(validateOsboPlan(campaign), []);
  assert.equal(new Set(campaign.tasks.map(t => t.id)).size, 10);
});
test("campaign does not silently authorize protected operations", () => {
  const campaign = createOsboGreenIntegrationPlan();
  assert.equal(campaign.tasks.some(t => ["database_migration", "protected_merge", "production_deploy"].includes(t.operation)), false);
});

test("rejects unsupported operation and risk values", () => { const invalidOperation = { campaignId: "x", tasks: [{ ...task("a"), operation: "shell_everything" }] }; const invalidRisk = { campaignId: "x", tasks: [{ ...task("a"), risk: "unbounded" }] }; assert.ok(validateOsboPlan(invalidOperation).some(x => x.code === "INVALID_TASK")); assert.ok(validateOsboPlan(invalidRisk).some(x => x.code === "INVALID_TASK")); });
test("rejects malformed dependency identifiers and blank titles", () => { const malformedDependency = { campaignId: "x", tasks: [{ ...task("a"), dependencies: [null] }] }; const blankTitle = { campaignId: "x", tasks: [{ ...task("a"), title: " " }] }; assert.ok(validateOsboPlan(malformedDependency).some(x => x.code === "UNKNOWN_DEPENDENCY")); assert.ok(validateOsboPlan(blankTitle).some(x => x.code === "INVALID_TASK")); });

import { COSMOS_TWO_BUILD_LINES, COSMOS_SHARED_BUILD_LIFECYCLE, getOsboBuildBlockers, getOsboBuildNonBlockers, getOsboRunnableNonBlockers } from "../lib/cosmos/osbo-campaign.ts";
test("two modular build lines share exactly one 15-stage lifecycle", () => {
  assert.equal(COSMOS_TWO_BUILD_LINES.length, 2);
  assert.deepEqual(COSMOS_TWO_BUILD_LINES[0].lifecycle, COSMOS_TWO_BUILD_LINES[1].lifecycle);
  assert.equal(COSMOS_SHARED_BUILD_LIFECYCLE.length, 15);
});
test("blockers and non-blockers are consolidated across both lines", () => {
  assert.ok(getOsboBuildBlockers().length >= 8);
  assert.ok(getOsboBuildNonBlockers().length >= 3);
});
test("independent non-blocking work can proceed on both lines", () => {
  assert.ok(getOsboRunnableNonBlockers("LINE-A-TRUSTED-RUNTIME").some(x => x.id === "A6-LOCAL-ADVERSARIAL"));
  assert.ok(getOsboRunnableNonBlockers("LINE-B-OSBO-ASSURANCE").some(x => x.id === "B3-CRAFT-RECOVERY"));
  assert.ok(getOsboRunnableNonBlockers("LINE-B-OSBO-ASSURANCE").some(x => x.id === "B7-DOCUMENTATION"));
});

import { classifyOsboFailure } from "../lib/cosmos/osbo-campaign.ts";
test("CRAFT recovery routing fails closed on authorization failures", () => {
  for (const kind of ["authorization_denied", "authorization_expired", "authorization_revoked"]) {
    const decision = classifyOsboFailure(kind);
    assert.equal(decision.route, "HALT");
    assert.equal(decision.retryAllowed, false);
  }
});
test("provider outage never falls back to local authorization", () => {
  const decision = classifyOsboFailure("provider_unavailable");
  assert.equal(decision.route, "FAIL_CLOSED");
  assert.equal(decision.retryAllowed, "AFTER_REVALIDATION");
});
test("execution and verification failures route to diagnosis and re-verification", () => {
  assert.equal(classifyOsboFailure("execution_failed").route, "CRAFT_DIAGNOSE");
  assert.equal(classifyOsboFailure("verification_failed").route, "REWORK_AND_REVERIFY");
});
test("benchmark regression blocks promotion and unknown failures require review", () => {
  assert.equal(classifyOsboFailure("benchmark_regression").route, "BLOCK_PROMOTION");
  assert.equal(classifyOsboFailure("unknown").route, "MANUAL_REVIEW");
});

test("runtime-unknown failure values fail closed to manual review", () => {
  const decision = classifyOsboFailure("unregistered_runtime_failure");
  assert.equal(decision.kind, "unknown");
  assert.equal(decision.route, "MANUAL_REVIEW");
  assert.equal(decision.retryAllowed, false);
  assert.ok(decision.requiredEvidence.length > 0);
});
