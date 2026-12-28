import assert from "node:assert/strict";
import test from "node:test";
import { CosmaxxEngineRegistry, type EngineLifecycleAuthorization, type EngineManifest } from "../../lib/cosmaxx/engine-registry";
import { CosmaxxQualificationEngine, type EngineCandidate } from "../../lib/cosmaxx/qualification";

const evidence = [{ id: "ev-01", source: "test-fixture", digest: "sha256:fixture" }];
const manifest = (engine_id: string, capabilities: string[], dependencies: string[] = []): EngineManifest => ({
  engine_id,
  name: engine_id,
  version: "1.0.0",
  contract_version: "1.0",
  capabilities,
  dependencies,
  description: "Isolated qualification fixture.",
});
const candidate = (engine_id: string, capabilities: string[], dependencies: string[] = []): EngineCandidate => ({
  manifest: manifest(engine_id, capabilities, dependencies),
  evidence_refs: evidence,
});
function setup() {
  const auth: EngineLifecycleAuthorization = {
    authorize: async () => ({ allowed: true, decision_id: "test-1", policy_version: "test-v1" }),
  };
  const registry = new CosmaxxEngineRegistry(auth);
  return { registry, engine: new CosmaxxQualificationEngine(registry) };
}

test("qualifies a unique candidate with evidence and no dependencies", () => {
  const { engine } = setup();
  const result = engine.analyze([candidate("search.engine", ["search.scan"])]);
  assert.equal(result.qualifications[0].status, "GREEN");
  assert.equal(result.qualifications[0].score, 100);
  assert.equal(result.activation_allowed, false);
});

test("detects duplicate identities in a discovery batch", () => {
  const { engine } = setup();
  const result = engine.analyze([
    candidate("same.engine", ["capability.one"]),
    candidate("same.engine", ["capability.two"]),
  ]);
  assert.deepEqual(result.duplicate_ids, ["same.engine"]);
  assert.equal(result.qualifications[0].status, "RED");
});

test("detects duplicate capability ownership across candidates", () => {
  const { engine } = setup();
  const result = engine.analyze([
    candidate("first.engine", ["shared.capability"]),
    candidate("second.engine", ["shared.capability"]),
  ]);
  assert.deepEqual(result.duplicate_capabilities, ["shared.capability"]);
  assert.ok(result.qualifications.every((item) => item.status === "RED"));
});

test("detects capability collision with registered Engine", () => {
  const { registry, engine } = setup();
  registry.register(manifest("existing.engine", ["reserved.capability"]), evidence);
  const result = engine.analyze([candidate("new.engine", ["reserved.capability"])]);
  assert.equal(result.qualifications[0].status, "RED");
  assert.match(result.qualifications[0].blockers.join(" "), /already owned/);
});

test("marks missing dependencies AMBER", () => {
  const { engine } = setup();
  const result = engine.analyze([candidate("dependent.engine", ["dependent.run"], ["missing.engine"])]);
  assert.equal(result.qualifications[0].status, "AMBER");
  assert.match(result.qualifications[0].blockers.join(" "), /Unresolved dependencies/);
});

test("orders candidate dependencies before dependants", () => {
  const { engine } = setup();
  const result = engine.analyze([
    candidate("app.engine", ["app.run"], ["base.engine"]),
    candidate("base.engine", ["base.run"]),
  ]);
  assert.deepEqual(result.qualifications[0].dependency_order, ["base.engine", "app.engine"]);
  assert.equal(result.qualifications[0].status, "GREEN");
});

test("does not treat an invalid proposed dependency as resolved", () => {
  const { engine } = setup();
  const result = engine.analyze([
    candidate("consumer.engine", ["consumer.run"], ["provider.engine"]),
    { manifest: manifest("provider.engine", ["provider.run"]), evidence_refs: [] },
  ]);
  const consumer = result.qualifications.find((item) => item.engine_id === "consumer.engine");
  assert.equal(consumer?.status, "AMBER");
  assert.match(consumer?.blockers.join(" ") ?? "", /Unresolved dependencies/);
});

test("detects dependency cycles", () => {
  const { engine } = setup();
  const result = engine.analyze([
    candidate("alpha.engine", ["alpha.run"], ["beta.engine"]),
    candidate("beta.engine", ["beta.run"], ["alpha.engine"]),
  ]);
  assert.ok(result.qualifications.every((item) => item.status === "RED"));
  assert.ok(result.qualifications.every((item) => item.blockers.some((blocker) => blocker.includes("cycle"))));
});

test("rejects missing evidence as RED", () => {
  const { engine } = setup();
  const result = engine.analyze([{ manifest: manifest("no.evidence", ["safe.scan"]), evidence_refs: [] }]);
  assert.equal(result.qualifications[0].status, "RED");
});

test("does not mutate the registry or activate candidates", () => {
  const { registry, engine } = setup();
  const result = engine.analyze([candidate("candidate.engine", ["candidate.run"])]);
  assert.equal(registry.list().length, 0);
  assert.equal(result.activation_allowed, false);
});
