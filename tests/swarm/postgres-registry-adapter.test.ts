import assert from "node:assert/strict";
import test from "node:test";
import { PostgresAgentRegistry, type AgentRegistrySql } from "../../lib/swarm/postgres-registry.ts";

const validAgent = {
  id: "discovery",
  name: "Discovery",
  version: "1.0.0",
  description: "Read-only source discovery.",
  capabilities: ["search", "source-review"],
} as const;

function createFakeDatabase() {
  const agents = new Map<string, Record<string, unknown>>();
  const snapshots: Array<Record<string, unknown>> = [];
  const statements: string[] = [];

  const sql = (async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const statement = strings.join("?");
    statements.push(statement);
    if (statement.includes("WITH inserted AS")) {
      const [id, name, version, description, capabilities, status, snapshot] = values;
      if (agents.has(String(id))) return [];
      const row = { id, name, version, description, capabilities: JSON.parse(String(capabilities)), status };
      agents.set(String(id), row);
      snapshots.push({ agent_id: id, version, snapshot: JSON.parse(String(snapshot)) });
      return [row];
    }
    if (statement.includes("WHERE id = ?")) {
      const row = agents.get(String(values[0]));
      return row ? [row] : [];
    }
    if (statement.includes("ORDER BY id ASC")) {
      return [...agents.values()].sort((a, b) => String(a.id).localeCompare(String(b.id)));
    }
    throw new Error("Unexpected SQL statement in adapter test");
  }) as AgentRegistrySql;

  return { agents, snapshots, statements, sql };
}

test("persists an agent and its version snapshot through the adapter", async () => {
  const db = createFakeDatabase();
  const registry = new PostgresAgentRegistry(() => db.sql);
  const registered = await registry.register(validAgent);

  assert.equal(registered.id, "discovery");
  assert.equal(registered.status, "active");
  assert.deepEqual(registered.capabilities, ["search", "source-review"]);
  assert.equal(db.agents.size, 1);
  assert.equal(db.snapshots.length, 1);
  assert.deepEqual(db.snapshots[0].snapshot, {
    ...validAgent, status: "active",
  });
  assert.match(db.statements[0], /WITH inserted AS/);
  assert.match(db.statements[0], /ON CONFLICT \(id\) DO NOTHING/);
});

test("retrieves an agent and returns undefined for an unknown identifier", async () => {
  const db = createFakeDatabase();
  const registry = new PostgresAgentRegistry(() => db.sql);
  await registry.register(validAgent);

  assert.equal((await registry.get("discovery"))?.name, "Discovery");
  assert.equal(await registry.get("missing"), undefined);
});

test("lists agents in stable identifier order", async () => {
  const db = createFakeDatabase();
  const registry = new PostgresAgentRegistry(() => db.sql);
  await registry.register({ ...validAgent, id: "zeta" });
  await registry.register({ ...validAgent, id: "alpha" });

  assert.deepEqual((await registry.list()).map((agent) => agent.id), ["alpha", "zeta"]);
});

test("rejects duplicate identifiers without creating another version snapshot", async () => {
  const db = createFakeDatabase();
  const registry = new PostgresAgentRegistry(() => db.sql);
  await registry.register(validAgent);

  await assert.rejects(() => registry.register(validAgent), /already registered/);
  assert.equal(db.agents.size, 1);
  assert.equal(db.snapshots.length, 1);
});

test("returns immutable definitions and capabilities", async () => {
  const db = createFakeDatabase();
  const registry = new PostgresAgentRegistry(() => db.sql);
  const agent = await registry.register(validAgent);

  assert.equal(Object.isFrozen(agent), true);
  assert.equal(Object.isFrozen(agent.capabilities), true);
});
