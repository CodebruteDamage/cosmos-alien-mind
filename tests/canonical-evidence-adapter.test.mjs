import test from "node:test";
import assert from "node:assert/strict";
import {
  appendCanonicalEvidence,
  CanonicalEvidenceError,
  digestEvidenceContent,
} from "../lib/canonical-evidence-adapter.ts";

const envelope = {
  schemaVersion: "1.0",
  identity: {
    actorId: "actor-1",
    tenantId: "tenant-a",
    identityProvider: "trusted-idp",
    authenticatedAt: "2026-12-20T12:00:00Z",
    sessionReference: "session-1",
  },
  objective: {
    description: "Record a workflow step result",
    owner: "cosmos",
    acceptanceCriteria: ["Persist evidence with provenance"],
  },
  execution: {
    taskId: "task-1",
    workflowId: "workflow-1",
    stepId: "step-1",
    correlationId: "corr-1",
    idempotencyKey: "idem-1",
    capability: "evidence.append",
    action: "write",
    scope: ["execution/exec-1"],
    parametersDigest: `sha256:${"a".repeat(64)}`,
  },
  classification: { taskRisk: "side_effect", authorizationRisk: "low" },
  evidence: [],
  governance: { policyVersion: "policy-v1", grantReference: "grant-1" },
  lifecycle: { state: "validating", version: 2 },
};

const content = Buffer.from("verified workflow result", "utf8");

function makeRecord(overrides = {}) {
  return {
    evidenceId: "evidence-1",
    executionId: "exec-1",
    tenantId: "tenant-a",
    source: "workflow-runtime",
    sourceRevision: "rev-1",
    contentDigest: digestEvidenceContent(content),
    correlationId: "corr-1",
    taskId: "task-1",
    workflowId: "workflow-1",
    stepId: "step-1",
    provenanceStatus: "verified",
    verifierId: "trusted-provenance-verifier",
    verificationReceiptId: "receipt-1",
    verificationMethod: "signed-source-attestation",
    verifiedAt: "2026-12-20T12:01:00Z",
    ...overrides,
  };
}

function optionsFor(port, resolveExecutionId = () => "exec-1") {
  return { port, resolveExecutionId };
}

test("persists evidence through B06 port and verifies complete envelope binding", async () => {
  let captured;
  const port = {
    async appendVerified(input) {
      captured = input;
      return makeRecord();
    },
  };
  const result = await appendCanonicalEvidence(envelope, {
    source: "workflow-runtime",
    sourceRevision: "rev-1",
    content,
    claim: "step completed",
    evidenceType: "workflow_result",
  }, optionsFor(port));

  assert.equal(result.evidenceId, "evidence-1");
  assert.equal(captured.tenantId, "tenant-a");
  assert.equal(captured.executionId, "exec-1");
  assert.equal(captured.correlationId, "corr-1");
  assert.equal(captured.taskId, "task-1");
  assert.equal(captured.workflowId, "workflow-1");
  assert.equal(captured.stepId, "step-1");
  assert.equal(captured.status, "observed");
});

test("rejects a persisted record with a different tenant or execution", async () => {
  const port = { async appendVerified() { return makeRecord({ tenantId: "tenant-b" }); } };
  await assert.rejects(
    appendCanonicalEvidence(envelope, {
      source: "workflow-runtime", sourceRevision: "rev-1", content,
      claim: "step completed", evidenceType: "workflow_result",
    }, optionsFor(port)),
    (error) => error instanceof CanonicalEvidenceError && error.message === "persisted_evidence_binding_mismatch",
  );
});

test("rejects digest mismatch even when the returned record claims verified provenance", async () => {
  const port = { async appendVerified() { return makeRecord({ contentDigest: `sha256:${"b".repeat(64)}` }); } };
  await assert.rejects(
    appendCanonicalEvidence(envelope, {
      source: "workflow-runtime", sourceRevision: "rev-1", content,
      claim: "step completed", evidenceType: "workflow_result",
    }, optionsFor(port)),
    /persisted_evidence_binding_mismatch/,
  );
});

test("rejects unverified or malformed persistence responses", async () => {
  const port = { async appendVerified() { return makeRecord({ provenanceStatus: "unverified" }); } };
  await assert.rejects(
    appendCanonicalEvidence(envelope, {
      source: "workflow-runtime", sourceRevision: "rev-1", content,
      claim: "step completed", evidenceType: "workflow_result",
    }, optionsFor(port)),
    /persisted_evidence_receipt_invalid/,
  );
});

test("requires trusted execution mapping before contacting B06", async () => {
  let called = false;
  const port = { async appendVerified() { called = true; return makeRecord(); } };
  await assert.rejects(
    appendCanonicalEvidence(envelope, {
      source: "workflow-runtime", sourceRevision: "rev-1", content,
      claim: "step completed", evidenceType: "workflow_result",
    }, optionsFor(port, () => "")),
    /trusted_execution_mapping_missing/,
  );
  assert.equal(called, false);
});

test("fails closed when the trusted B06 transport fails", async () => {
  const port = { async appendVerified() { throw new Error("service unavailable"); } };
  await assert.rejects(
    appendCanonicalEvidence(envelope, {
      source: "workflow-runtime", sourceRevision: "rev-1", content,
      claim: "step completed", evidenceType: "workflow_result",
    }, optionsFor(port)),
    /trusted_evidence_port_failed/,
  );
});

test("rejects malformed envelope and empty content before persistence", async () => {
  let called = false;
  const port = { async appendVerified() { called = true; return makeRecord(); } };
  await assert.rejects(
    appendCanonicalEvidence({ ...envelope, identity: { tenantId: "tenant-a" } }, {
      source: "workflow-runtime", sourceRevision: "rev-1", content,
      claim: "step completed", evidenceType: "workflow_result",
    }, optionsFor(port)),
    /canonical_envelope_invalid/,
  );
  await assert.rejects(
    appendCanonicalEvidence(envelope, {
      source: "workflow-runtime", sourceRevision: "rev-1", content: new Uint8Array(),
      claim: "step completed", evidenceType: "workflow_result",
    }, optionsFor(port)),
    /evidence_content_invalid/,
  );
  assert.equal(called, false);
});
