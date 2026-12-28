import assert from "node:assert/strict";
import test from "node:test";
import { evaluateAdaAction } from "../../lib/ada/policy.ts";

test("allows read-only analysis without approval", () => {
  const decision = evaluateAdaAction("analyze");
  assert.equal(decision.allowed, true);
  assert.equal(decision.requiresHumanApproval, false);
  assert.equal(decision.risk, "low");
});

test("denies local writes until explicit approval", () => {
  const denied = evaluateAdaAction("write_local");
  const approved = evaluateAdaAction("write_local", { humanApprovalGranted: true });

  assert.equal(denied.allowed, false);
  assert.equal(denied.requiresHumanApproval, true);
  assert.equal(approved.allowed, true);
});

test("denies critical actions without approval", () => {
  const decision = evaluateAdaAction("financial");
  assert.equal(decision.allowed, false);
  assert.equal(decision.risk, "critical");
});

test("requires sandbox availability before sandbox execution", () => {
  const blocked = evaluateAdaAction("execute_sandbox");
  const allowed = evaluateAdaAction("execute_sandbox", { sandboxAvailable: true });

  assert.equal(blocked.allowed, false);
  assert.equal(allowed.allowed, true);
});

test("requires approval for publishing and identity/access changes", () => {
  assert.equal(evaluateAdaAction("publish").allowed, false);
  assert.equal(evaluateAdaAction("identity_or_access_change").allowed, false);
});
