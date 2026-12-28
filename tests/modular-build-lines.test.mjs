import test from "node:test";
import assert from "node:assert/strict";
import { COSMOS_BUILD_LINES, getBuildBlockers, getBuildNonBlockers, getRunnableBuildItems } from "../lib/cosmos/modular-build-lines.ts";
test("two build lines reuse the same 15-stage lifecycle", () => {
  assert.equal(COSMOS_BUILD_LINES.length, 2);
  assert.deepEqual(COSMOS_BUILD_LINES[0].sharedLifecycle, COSMOS_BUILD_LINES[1].sharedLifecycle);
  assert.equal(COSMOS_BUILD_LINES[0].sharedLifecycle.length, 15);
});
test("blockers and non-blockers are explicitly classified", () => {
  assert.ok(getBuildBlockers().length > 0);
  assert.ok(getBuildNonBlockers().length > 0);
  assert.ok(getBuildBlockers().every(item => item.classification === "BLOCKER"));
  assert.ok(getBuildNonBlockers().every(item => item.classification === "NON_BLOCKER"));
});
test("non-blocking work remains independently schedulable", () => {
  const lineA = getRunnableBuildItems("LINE-A-TRUSTED-RUNTIME").map(item => item.id);
  const lineB = getRunnableBuildItems("LINE-B-OSBO-ASSURANCE").map(item => item.id);
  assert.ok(lineA.includes("A6-LOCAL-ADVERSARIAL"));
  assert.ok(lineB.includes("B3-CRAFT-RECOVERY"));
  assert.ok(lineB.includes("B7-DOCUMENTATION"));
});
test("the two build lines do not create duplicate lifecycle authorities", () => {
  assert.equal(new Set(COSMOS_BUILD_LINES.map(line => line.sharedLifecycle.join("|"))).size, 1);
});
