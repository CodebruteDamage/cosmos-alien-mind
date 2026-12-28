import assert from "node:assert/strict";
import test from "node:test";
import { CosmaxxIntegrationReadiness, type GovernedIntegrationRequest, type IntegrationStage } from "../../lib/cosmaxx/integration-readiness";
import type { EngineQualification } from "../../lib/cosmaxx/qualification";

const stages: IntegrationStage[] = ["adapter_preparation", "compatibility", "shadow_execution", "rollback_validation"];
const qualification: EngineQualification = {
  engine_id: "safe.engine", status: "GREEN", score: 100,
  gates: { manifest_valid: true, identity_unique: true, capabilities_unique: true, dependencies_resolved: true, dependency_graph_acyclic: true, evidence_present: true },
  dependency_order: ["safe.engine"], blockers: [], warnings: [],
};
const stageResults = stages.map((stage) => ({
  stage, passed: true, evidence_refs: [{ id: `evidence-${stage}`, source: "isolated-test-fixture" }],
}));
const request = (overrides: Partial<GovernedIntegrationRequest> = {}): GovernedIntegrationRequest => ({
  engine_id: "safe.engine", qualification, stages: stageResults,
  target_environment: "isolated-shadow", ...overrides,
});

test("returns WARP GATE handoff only when all four evidence stages pass", () => {
  const result = new CosmaxxIntegrationReadiness().evaluate(request({ human_approval_ref: "human-approval-1" }));
  assert.equal(result.status, "READY_FOR_WARP_GATE");
  assert.equal(result.warp_gate_request?.action, "engine.integration.authorize");
  assert.equal(result.warp_gate_request?.approval_ref, "human-approval-1");
  assert.equal(result.activation_allowed, false);
});

test("blocks integration when Phase 02 qualification is not GREEN", () => {
  const result = new CosmaxxIntegrationReadiness().evaluate(request({
    qualification: { ...qualification, status: "AMBER" },
  }));
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.warp_gate_request, undefined);
});

test("blocks production targets", () => {
  const result = new CosmaxxIntegrationReadiness().evaluate(request({ target_environment: "production" }));
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.warp_gate_request, undefined);
});

test("requires adapter, compatibility, shadow, and rollback evidence", () => {
  const result = new CosmaxxIntegrationReadiness().evaluate(request({
    stages: stageResults.filter((entry) => entry.stage !== "rollback_validation"),
  }));
  assert.equal(result.status, "INCOMPLETE");
  assert.deepEqual(result.missing_stages, ["rollback_validation"]);
});

test("rejects failed or evidence-free shadow execution", () => {
  const altered = stageResults.map((entry) => entry.stage === "shadow_execution"
    ? { ...entry, passed: false, evidence_refs: [] } : entry);
  const result = new CosmaxxIntegrationReadiness().evaluate(request({ stages: altered }));
  assert.equal(result.status, "INCOMPLETE");
  assert.equal(result.warp_gate_request, undefined);
});

test("rejects duplicate authoritative stage records", () => {
  const result = new CosmaxxIntegrationReadiness().evaluate(request({
    stages: [...stageResults, stageResults[0]],
  }));
  assert.equal(result.status, "BLOCKED");
});

test("does not authorize or mutate candidate lifecycle", () => {
  const result = new CosmaxxIntegrationReadiness().evaluate(request());
  assert.equal(result.activation_allowed, false);
  assert.equal(result.status, "READY_FOR_WARP_GATE");
});

test("rejects duplicate evidence identities across integration stages", () => {
  const duplicated = stageResults.map((entry, index) => index === 1
    ? { ...entry, evidence_refs: stageResults[0].evidence_refs } : entry);
  const result = new CosmaxxIntegrationReadiness().evaluate(request({ stages: duplicated }));
  assert.equal(result.status, "BLOCKED");
  assert.match(result.blockers.join(" "), /Evidence reference identity collision/);
  assert.equal(result.warp_gate_request, undefined);
});

test("rejects malformed qualification gate records", () => {
  const malformed = { ...qualification, gates: undefined } as unknown as EngineQualification;
  const result = new CosmaxxIntegrationReadiness().evaluate(request({ qualification: malformed }));
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.warp_gate_request, undefined);
});
