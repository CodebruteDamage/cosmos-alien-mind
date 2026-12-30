import { getSql } from "../db";

export type CosmaxxRegistrySnapshot = {
  engines: Array<{
    manifest: {
      engine_id: string;
      name: string;
      version: string;
      contract_version: string;
      capabilities: string[];
      dependencies: string[];
      description: string;
    };
    state: string;
    registered_at: string;
    updated_at: string;
    last_decision_id?: string;
  }>;
};

export type VersionedRegistrySnapshot = {
  version: number;
  snapshot: CosmaxxRegistrySnapshot;
};

/**
 * Durable COSMAXX registry persistence over the existing Cosmos state and audit
 * tables. A single versioned state row is the canonical snapshot; CAS prevents
 * lost updates across concurrent writers. The audit insert is part of the same
 * SQL statement and therefore commits only when the snapshot write succeeds.
 */
export class NeonCosmaxxRegistryStore {
  private readonly stateKey = "cosmaxx.engine-registry.v1";

  async load(): Promise<VersionedRegistrySnapshot | null> {
    const sql = getSql();
    const rows = await sql`
      SELECT version, state_value
      FROM public.cosmos_system_state
      WHERE state_key = ${this.stateKey}
      LIMIT 1
    `;
    if (rows.length === 0) return null;

    const row = rows[0] as { version: number | string; state_value: unknown };
    const snapshot = typeof row.state_value === "string"
      ? JSON.parse(row.state_value) as CosmaxxRegistrySnapshot
      : row.state_value as CosmaxxRegistrySnapshot;

    if (!snapshot || !Array.isArray(snapshot.engines)) {
      throw new Error("Stored COSMAXX registry snapshot has an invalid shape.");
    }

    return { version: Number(row.version), snapshot };
  }

  /**
   * expectedVersion=0 creates the initial snapshot only if no registry row
   * exists. Later writes update only the exact observed version.
   */
  async compareAndSwap(
    expectedVersion: number,
    snapshot: CosmaxxRegistrySnapshot,
    actor = "cosmaxx-registry",
  ): Promise<number | null> {
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0) {
      throw new Error("expectedVersion must be a non-negative safe integer.");
    }
    if (!snapshot || !Array.isArray(snapshot.engines)) {
      throw new Error("Registry snapshot must contain an engines array.");
    }

    const sql = getSql();
    const serialized = JSON.stringify(snapshot);
    const rows = await sql`
      WITH inserted AS (
        INSERT INTO public.cosmos_system_state
          (state_key, state_value, version, updated_at)
        SELECT ${this.stateKey}, ${serialized}::jsonb, 1, now()
        WHERE ${expectedVersion} = 0
        ON CONFLICT (state_key) DO NOTHING
        RETURNING version
      ),
      updated AS (
        UPDATE public.cosmos_system_state
        SET state_value = ${serialized}::jsonb,
            version = version + 1,
            updated_at = now()
        WHERE state_key = ${this.stateKey}
          AND version = ${expectedVersion}
          AND ${expectedVersion} > 0
        RETURNING version
      ),
      persisted AS (
        SELECT version FROM inserted
        UNION ALL
        SELECT version FROM updated
      ),
      audited AS (
        INSERT INTO public.cosmos_audit_events
          (event_type, actor, resource_type, resource_id, details)
        SELECT
          'cosmaxx.registry.snapshot.persisted',
          ${actor},
          'cosmaxx_registry',
          ${this.stateKey},
          jsonb_build_object('version', persisted.version, 'engine_count', ${snapshot.engines.length})
        FROM persisted
        RETURNING id
      )
      SELECT version FROM persisted
    `;

    if (rows.length === 0) return null;
    return Number((rows[0] as { version: number | string }).version);
  }
}
