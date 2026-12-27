import assert from "node:assert/strict";
import test from "node:test";
import {
  CosmaxxEngineRegistry,
  type EngineAuthorizationRequest,
  type EngineLifecycleAuthorization,
  type EngineManifest,
} from "../../lib/cosmaxx";

const manifest: EngineManifest = {
  engine_id: "discovery.maxx",
  name: "Discovery MAXX",
  version: "1.0.0",
  contract_version: "1.0",
  capabilities: ["discovery.scan", "discovery.classify"],
  dependencies: [],
  description: "Discovers and classifies candidate capabilities without executing them.",
};

const evidence = [{ id: "ev-001", source: "isolated-test-fixture", digest: "sha256:test" }];

function registry(authorize: (request: EngineAuthorizationRequest) => Promise<unknown> =
  async () => ({ allowed: true, decision_id: "decision-001", policy_version: "test-policy-v1" })) {
  const port: EngineLifecycleAuthorization = {
    authorize: authorize as EngineLifecycleAuthorization["authorize"],
  };
  return new CosmaxxEngineRegistry(port);
}

test("registers valid Engine metadata in DISCOVERED state", () => {
  const result = registry().register(manifest, evidence);
  assert.equal(result.state, "DISCOVERED");
  assert.equal(result.manifest.engine_id, manifest.engine_id);
});

test("rejects duplicate Engine identity", () => {
  const instance = registry();
  instance.register(manifest, evidence);
  assert.equal(instance.assessRegistration(manifest).accepted, false);
});

test("rejects duplicate capability ownership", () => {
  const instance = registry();
  instance.register(manifest, evidence);
  const candidate = { ...manifest, engine_id: "second.engine", capabilities: ["discovery.scan"] };
  const assessment = instance.assessRegistration(candidate);
  assert.equal(assessment.accepted, false);
  assert.match(assessment.errors.join(" "), /already owned/);
});

test("rejects malformed manifests and missing evidence", () => {
  const instance = registry();
  assert.throws(() => instance.register({ ...manifest, version: "latest" }, evidence));
  assert.throws(() => instance.register({ ...manifest, engine_id: "Bad ID" }, evidence));
  assert.throws(() => instance.register(manifest, []));
});

test("does not activate without explicit human approval reference", async () => {
  const instance = registry();
  instance.register(manifest, evidence);
  await instance.transition(manifest.engine_id, "QUALIFIED", evidence);
  await instance.transition(manifest.engine_id, "REGISTERED", evidence);
  const result = await instance.transition(manifest.engine_id, "ACTIVE", evidence);
  assert.equal(result.accepted, false);
  assert.match(result.errors.join(" "), /human approval/);
  assert.equal(instance.get(manifest.engine_id)?.state, "REGISTERED");
});

test("requires WARP GATE approval before activation and records decision", async () => {
  const requests: EngineAuthorizationRequest[] = [];
  const instance = registry(async (request) => {
    requests.push(request);
    return { allowed: true, decision_id: "wg-allow-42", policy_version: "warp-gate-test-v1" };
  });
  instance.register(manifest, evidence);
  await instance.transition(manifest.engine_id, "QUALIFIED", evidence);
  await instance.transition(manifest.engine_id, "REGISTERED", evidence);
  const result = await instance.transition(manifest.engine_id, "ACTIVE", evidence, "human-approval-7");
  assert.equal(result.accepted, true);
  assert.equal(result.engine?.state, "ACTIVE");
  assert.equal(result.engine?.last_decision_id, "wg-allow-42");
  assert.equal(requests[requests.length - 1]?.approval_ref, "human-approval-7");
  assert.equal(requests[requests.length - 1]?.action, "engine.lifecycle.active");
});

test("fails closed when WARP GATE denies or is unavailable", async () => {
  const denied = registry(async () => ({
    allowed: false, decision_id: "wg-deny-1", policy_version: "warp-gate-test-v1", reason: "scope denied",
  }));
  denied.register(manifest, evidence);
  const deniedResult = await denied.transition(manifest.engine_id, "QUALIFIED", evidence);
  assert.equal(deniedResult.accepted, false);
  assert.equal(denied.get(manifest.engine_id)?.state, "DISCOVERED");

  const unavailable = registry(async () => { throw new Error("private provider detail"); });
  unavailable.register({ ...manifest, engine_id: "another.engine", capabilities: ["another.capability"] }, evidence);
  const failed = await unavailable.transition("another.engine", "QUALIFIED", evidence);
  assert.equal(failed.accepted, false);
  assert.match(failed.errors.join(" "), /failed closed/);
});

test("rejects invalid lifecycle transitions and keeps retired Engines terminal", async () => {
  const instance = registry();
  instance.register(manifest, evidence);
  const invalid = await instance.transition(manifest.engine_id, "ACTIVE", evidence, "approval-1");
  assert.equal(invalid.accepted, false);
  await instance.transition(manifest.engine_id, "RETIRED", evidence);
  const terminal = await instance.transition(manifest.engine_id, "DISCOVERED", evidence);
  assert.equal(terminal.accepted, false);
});

test("registry returns defensive copies", () => {
  const instance = registry();
  instance.register(manifest, evidence);
  const copy = instance.get(manifest.engine_id)!;
  copy.manifest.capabilities.push("tampered.capability");
  assert.equal(instance.get(manifest.engine_id)?.manifest.capabilities.includes("tampered.capability"), false);
});
