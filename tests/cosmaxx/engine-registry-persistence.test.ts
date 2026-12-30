import assert from "node:assert/strict";
import test from "node:test";
import {
  CosmaxxEngineRegistry,
  type EngineAuthorizationRequest,
  type EngineLifecycleAuthorization,
  type EngineManifest,
  type EngineRegistryPersistence,
  type RegisteredEngine,
} from "../../lib/cosmaxx";

const manifest: EngineManifest = {
  engine_id: "persist.maxx", name: "Persist MAXX", version: "1.0.0",
  contract_version: "1.0", capabilities: ["persist.snapshot"], dependencies: [],
  description: "Persistence integration fixture.",
};
const evidence = [{ id: "ev-persist-1", source: "test-fixture" }];

class MemoryStore implements EngineRegistryPersistence {
  version = 0;
  snapshot: { engines: RegisteredEngine[] } | null = null;
  conflictNext = false;
  async load() {
    return this.snapshot ? { version: this.version, snapshot: structuredClone(this.snapshot) } : null;
  }
  async compareAndSwap(expectedVersion: number, snapshot: { engines: RegisteredEngine[] }) {
    if (this.conflictNext) { this.conflictNext = false; return null; }
    if (expectedVersion !== this.version) return null;
    this.snapshot = structuredClone(snapshot);
    this.version += 1;
    return this.version;
  }
}

function authorization(allow = true): EngineLifecycleAuthorization {
  return {
    authorize: async (_request: EngineAuthorizationRequest) => ({
      allowed: allow, decision_id: "wg-test-1", policy_version: "test-policy-v1",
    }),
  };
}

test("restores durable registry state across instances", async () => {
  const store = new MemoryStore();
  const first = new CosmaxxEngineRegistry(authorization(), store);
  await first.initialize();
  await first.registerDurable(manifest, evidence);
  assert.equal(store.version, 1);

  const restarted = new CosmaxxEngineRegistry(authorization(), store);
  await restarted.initialize();
  assert.equal(restarted.get(manifest.engine_id)?.state, "DISCOVERED");
  assert.equal(restarted.list().length, 1);
});

test("durable lifecycle transition persists only after WARP GATE approval", async () => {
  const store = new MemoryStore();
  const instance = new CosmaxxEngineRegistry(authorization(), store);
  await instance.initialize();
  await instance.registerDurable(manifest, evidence);
  const result = await instance.transition(manifest.engine_id, "QUALIFIED", evidence);
  assert.equal(result.accepted, true);
  assert.equal(store.snapshot?.engines[0]?.state, "QUALIFIED");
  assert.equal(store.version, 2);
});

test("rolls back in-memory lifecycle state when durable write conflicts", async () => {
  const store = new MemoryStore();
  const instance = new CosmaxxEngineRegistry(authorization(), store);
  await instance.initialize();
  await instance.registerDurable(manifest, evidence);
  store.conflictNext = true;
  const result = await instance.transition(manifest.engine_id, "QUALIFIED", evidence);
  assert.equal(result.accepted, false);
  assert.equal(instance.get(manifest.engine_id)?.state, "DISCOVERED");
  assert.equal(store.snapshot?.engines[0]?.state, "DISCOVERED");
});

test("does not persist a lifecycle transition denied by WARP GATE", async () => {
  const store = new MemoryStore();
  const instance = new CosmaxxEngineRegistry(authorization(false), store);
  await instance.initialize();
  await instance.registerDurable(manifest, evidence);
  const version = store.version;
  const result = await instance.transition(manifest.engine_id, "QUALIFIED", evidence);
  assert.equal(result.accepted, false);
  assert.equal(store.version, version);
  assert.equal(instance.get(manifest.engine_id)?.state, "DISCOVERED");
});

test("requires initialization before durable mutation", async () => {
  const instance = new CosmaxxEngineRegistry(authorization(), new MemoryStore());
  await assert.rejects(() => instance.registerDurable(manifest, evidence), /initialized/);
});
