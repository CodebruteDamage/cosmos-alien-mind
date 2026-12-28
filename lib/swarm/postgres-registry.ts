import { getSql } from "../db.ts";
import type { AgentDefinition, RegisterAgentInput } from "./types.ts";

type AgentRow = {
  id: string; name: string; version: string; description: string;
  capabilities: string[] | string; status: "active" | "disabled";
};

/** Minimal tagged-query contract, injectable for deterministic adapter tests. */
export type AgentRegistrySql = (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Promise<unknown[]>;

function toAgent(row: AgentRow): AgentDefinition {
  const capabilities = typeof row.capabilities === "string"
    ? (JSON.parse(row.capabilities) as string[])
    : row.capabilities;
  return Object.freeze({
    id: row.id, name: row.name, version: row.version,
    description: row.description,
    capabilities: Object.freeze([...capabilities]), status: row.status,
  });
}

/**
 * Neon-backed persistent registry. Stores definitions and version snapshots.
 * It does not authorize, invoke models, delegate, or execute tools.
 * WARP GATE remains the sole authorization boundary.
 */
export class PostgresAgentRegistry {
  private readonly sqlFactory: () => AgentRegistrySql;

  constructor(
    sqlFactory: () => AgentRegistrySql = () =>
      getSql() as unknown as AgentRegistrySql,
  ) {
    this.sqlFactory = sqlFactory;
  }

  async register(input: RegisterAgentInput): Promise<AgentDefinition> {
    const { AgentRegistry } = await import("./registry.ts");
    const agent = new AgentRegistry().register(input);
    const sql = this.sqlFactory();
    const capabilities = JSON.stringify(agent.capabilities);
    const snapshot = JSON.stringify(agent);
    const inserted = await sql`
      WITH inserted AS (
        INSERT INTO swarm_agents (id, name, version, description, capabilities, status)
        VALUES (${agent.id}, ${agent.name}, ${agent.version}, ${agent.description}, ${capabilities}::jsonb, ${agent.status})
        ON CONFLICT (id) DO NOTHING
        RETURNING id, name, version, description, capabilities, status
      ),
      versioned AS (
        INSERT INTO swarm_agent_versions (agent_id, version, snapshot)
        SELECT id, version, ${snapshot}::jsonb FROM inserted
        RETURNING agent_id
      )
      SELECT id, name, version, description, capabilities, status FROM inserted
    `;
    if (inserted.length === 0) throw new Error(`Agent already registered: ${agent.id}`);
    return toAgent(inserted[0] as AgentRow);
  }

  async get(id: string): Promise<AgentDefinition | undefined> {
    const sql = this.sqlFactory();
    const rows = await sql`SELECT id, name, version, description, capabilities, status FROM swarm_agents WHERE id = ${id} LIMIT 1`;
    return rows[0] ? toAgent(rows[0] as AgentRow) : undefined;
  }

  async list(): Promise<AgentDefinition[]> {
    const sql = this.sqlFactory();
    const rows = await sql`SELECT id, name, version, description, capabilities, status FROM swarm_agents ORDER BY id ASC`;
    return rows.map((row) => toAgent(row as AgentRow));
  }
}
