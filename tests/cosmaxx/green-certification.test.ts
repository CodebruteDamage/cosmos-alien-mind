import assert from "node:assert/strict";
import test from "node:test";
import {
  assessInput,
  certifyImplementation,
  evaluateProgression,
  releaseBlock,
  type InputScores,
} from "../../lib/governance/green-certification";

const goodScores: InputScores = {
  clarity: 4,
  relevance: 4,
  evidence: 4,
  feasibility: 4,
  governance: 4,
  value: 4,
};

test("raw or malformed input remains GREY", () => {
  const result = assessInput({
    scores: { ...goodScores, evidence: Number.NaN },
    evidenceRefs: ["evidence:1"],
    governanceAcceptable: true,
    scopeDefined: true,
  });
  assert.equal(result.status, "GREY");
});

test("governance failure is RED and cannot be averaged away", () => {
  const result = assessInput({
    scores: { clarity: 5, relevance: 5, evidence: 5, feasibility: 5, governance: 5, value: 5 },
    evidenceRefs: ["evidence:1"],
    governanceAcceptable: false,
    scopeDefined: true,
  });
  assert.equal(result.status, "RED");
});

test("high average with a weak dimension remains AMBER", () => {
  const result = assessInput({
    scores: { ...goodScores, evidence: 2 },
    evidenceRefs: ["evidence:1"],
    governanceAcceptable: true,
    scopeDefined: true,
  });
  assert.equal(result.status, "AMBER");
});

test("complete evidence-backed input becomes READY, not implementation GREEN", () => {
  const result = assessInput({
    scores: goodScores,
    evidenceRefs: ["evidence:1"],
    governanceAcceptable: true,
    scopeDefined: true,
  });
  assert.equal(result.status, "READY");
});

test("implementation cannot become GREEN without complete scope and evidence", () => {
  const result = certifyImplementation({
    scopeId: "scope-1",
    scopeComplete: true,
    acceptanceCriteria: [{ id: "AC-1", met: true }],
    evidenceRefs: [],
  });
  assert.equal(result.status, "AMBER");
});

test("implementation GREEN is scope-bound and independent of validation", () => {
  const result = certifyImplementation({
    scopeId: "scope-1",
    scopeComplete: true,
    acceptanceCriteria: [{ id: "AC-1", met: true }, { id: "AC-2", met: true }],
    evidenceRefs: ["commit:abc123", "artifact:report-1"],
  });
  assert.equal(result.status, "GREEN");
  if (result.status !== "GREEN") throw new Error("Expected implementation GREEN.");
  assert.equal(result.certificate.status, "IMPLEMENTATION_GREEN");
  const progression = evaluateProgression("GREEN", {
    validation: "PENDING",
    authorization: "NOT_REQUESTED",
  });
  assert.equal(progression.permittedNextStage, "VALIDATE");
  assert.equal(progression.blocked, false);
});

test("failed validation blocks progression despite implementation GREEN", () => {
  const result = evaluateProgression("GREEN", {
    validation: "FAIL",
    authorization: "NOT_REQUESTED",
  });
  assert.equal(result.blocked, true);
});

test("protected action requires validation and authorization", () => {
  const result = evaluateProgression("GREEN", {
    validation: "PASS",
    authorization: "PENDING",
  });
  assert.equal(result.permittedNextStage, "REQUEST_AUTHORIZATION");
  assert.equal(result.blocked, false);
});

test("block release requires every criterion and evidence", () => {
  const block = {
    id: "BLOCK-01",
    kind: "scope" as const,
    condition: "Missing implementation item",
    owner: "task-owner-1",
    releaseCriteria: ["item-complete", "review-complete"],
    evidenceRefs: [],
    status: "OPEN" as const,
  };
  assert.throws(() => releaseBlock(block, ["item-complete"], ["commit:abc"]));
  const released = releaseBlock(
    block,
    ["item-complete", "review-complete"],
    ["commit:abc", "review:1"],
  );
  assert.equal(released.status, "RELEASED");
});
