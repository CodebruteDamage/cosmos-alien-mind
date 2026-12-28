import assert from "node:assert/strict";
import test from "node:test";
import { AgentRegistry } from "../../lib/swarm/registry.ts";

const validAgent = {
  id: "discovery",
  name: "Discovery",
  version: "1.0.0",
  description: "Read-only source discovery.",
  capabilities: ["search", "source-review"],
} as const;

test("registers and retrieves a valid agent", () => {
  const registry = new AgentRegistry();
  const registered = registry.register(validAgent);

  assert.equal(registry.size, 1);
  assert.equal(registry.get("discovery")?.name, "Discovery");
  assert.deepEqual(registered.capabilities, ["search", "source-review"]);
});

test("rejects duplicate agent identifiers", () => {
  const registry = new AgentRegistry();
  registry.register(validAgent);

  assert.throws(() => registry.register(validAgent), /already registered/);
  assert.equal(registry.size, 1);
});

test("rejects invalid identifiers and versions", () => {
  const registry = new AgentRegistry();
  assert.throws(
    () => registry.register({ ...validAgent, id: "Discovery" }),
    /Agent id/,
  );
  assert.throws(
    () => registry.register({ ...validAgent, version: "v1" }),
    /MAJOR\.MINOR\.PATCH/,
  );
});

test("rejects empty and duplicate capabilities", () => {
  const registry = new AgentRegistry();
  assert.throws(
    () => registry.register({ ...validAgent, capabilities: [] }),
    /at least one capability/,
  );
  assert.throws(
    () => registry.register({ ...validAgent, capabilities: ["search", "search"] }),
    /must not contain duplicates/,
  );
});

test("returns a snapshot list and immutable agent definition", () => {
  const registry = new AgentRegistry();
  const agent = registry.register(validAgent);
  const listed = registry.list();

  assert.equal(Object.isFrozen(agent), true);
  assert.equal(Object.isFrozen(agent.capabilities), true);
  listed.pop();
  assert.equal(registry.size, 1);
  assert.equal(registry.list().length, 1);
});

test("defaults agents to active and supports disabled agents", () => {
  const registry = new AgentRegistry();
  assert.equal(registry.register(validAgent).status, "active");
  assert.equal(
    registry.register({ ...validAgent, id: "auditor", status: "disabled" }).status,
    "disabled",
  );
});
