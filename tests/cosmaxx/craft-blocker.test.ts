import assert from "node:assert/strict";
import test from "node:test";
import {
  triageCraftBlocker,
  type CraftBlockerInput,
} from "../../lib/orchestration/craft-blocker";

function blocker(overrides: Partial<CraftBlockerInput> = {}): CraftBlockerInput {
  return {
    blockerId: "blocker-001",
    taskId: "task-001",
    title: "Runtime adapter validation is failing",
    description: "The adapter fails its required validation check.",
    kind: "validation_failure",
    severity: "high",
    affectedSubject: "cosmaxx",
    affectedScope: ["lib/cosmaxx/runtime-adapter.ts"],
    evidenceRefs: ["ci://run/123", "test://runtime-adapter"],
    dependencies: ["dependency://validation-runner"],
    causeStatus: "unknown",
    remediationSummary: "Investigate the failing validation and prepare a minimal corrective change.",
    acceptanceCriteria: ["Focused validation passes", "Independent validation passes"],
    ...overrides,
  };
}

test("blocks triage when evidence references are missing", () => {
  const result = triageCraftBlocker(blocker({ evidenceRefs: [] }));

  assert.equal(result.status, "BLOCKED");
  if (result.status === "BLOCKED") {
    assert.match(result.reasons.join(" "), /evidence reference/i);
  }
});

test("blocks a confirmed cause without a root-cause statement", () => {
  const result = triageCraftBlocker(blocker({ causeStatus: "confirmed" }));

  assert.equal(result.status, "BLOCKED");
});

test("keeps an unknown cause unknown and does not invent a diagnosis", () => {
  const result = triageCraftBlocker(blocker());

  assert.equal(result.status, "TRIAGED");
  if (result.status === "TRIAGED") {
    assert.equal(result.causeStatus, "unknown");
    assert.equal(result.rootCause, null);
  }
});

test("routes subsystem ownership through the existing subject ownership policy", () => {
  const result = triageCraftBlocker(blocker({ affectedSubject: "cosmaxx" }));

  assert.equal(result.status, "TRIAGED");
  if (result.status === "TRIAGED") {
    assert.equal(result.owner, "COSMAXX");
    assert.equal(result.blockerProvider, "CRAFT");
  }
});

test("does not authorize or execute remediation", () => {
  const result = triageCraftBlocker(blocker());

  assert.equal(result.status, "TRIAGED");
  if (result.status === "TRIAGED") {
    assert.equal(result.executionAuthorized, false);
    assert.equal(result.executionPerformed, false);
    assert.deepEqual(result.closureRequires, ["independent_validation", "audit"]);
  }
});

test("prioritizes by severity and dependency count with a fixed upper bound", () => {
  const result = triageCraftBlocker(blocker({
    severity: "critical",
    dependencies: ["dep-1", "dep-2", "dep-3", "dep-4", "dep-5"],
  }));

  assert.equal(result.status, "TRIAGED");
  if (result.status === "TRIAGED") assert.equal(result.priorityScore, 100);
});

test("preserves evidence, scope, dependencies and acceptance criteria in the work package", () => {
  const result = triageCraftBlocker(blocker());

  assert.equal(result.status, "TRIAGED");
  if (result.status === "TRIAGED") {
    assert.deepEqual(result.evidenceRefs, ["ci://run/123", "test://runtime-adapter"]);
    assert.deepEqual(result.affectedScope, ["lib/cosmaxx/runtime-adapter.ts"]);
    assert.deepEqual(result.dependencies, ["dependency://validation-runner"]);
    assert.equal(result.remediation.acceptanceCriteria.length, 2);
  }
});

test("rejects a root-cause statement when cause status is unknown", () => {
  const result = triageCraftBlocker(blocker({
    causeStatus: "unknown",
    rootCause: "Unverified guess",
  }));

  assert.equal(result.status, "BLOCKED");
});
