import { getSql } from "@/lib/db";
import type { AuthenticatedPrincipal } from "@/lib/cosmos/identity";
import {
  validateContinuityCheckpoint,
  validateContinuityEvent,
  type ContinuityCheckpointV1,
  type ContinuityEventV1,
} from "./contracts";

export class ContinuityStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContinuityStoreError";
  }
}

function scopeMatches(
  principal: AuthenticatedPrincipal,
  value: { tenantId: string; subjectId: string },
): boolean {
  return principal.tenantId === value.tenantId && principal.subject === value.subjectId;
}

/**
 * Server-side append-only continuity adapter.
 * Principal must come from a verified server session, never request/model fields.
 * The database enforces immutable rows and contiguous per-session sequence numbers.
 * This adapter restores state only as data; it does not restore WARP GATE grants,
 * approvals, credentials, or execution authority from a checkpoint.
 */
export class NeonContinuityStore {
  async appendEvent(
    event: ContinuityEventV1,
    principal: AuthenticatedPrincipal,
  ): Promise<{ eventId: string }> {
    const validation = validateContinuityEvent(event);
    if (!validation.ok) throw new ContinuityStoreError(validation.errors.join(" "));
    if (!scopeMatches(principal, event)) {
      throw new ContinuityStoreError("Continuity event scope does not match the authenticated principal.");
    }

    try {
      const sql = getSql();
      const transaction = await sql.transaction([
        sql`SELECT cosmos_assert_tenant_rls_role(), set_config('app.tenant_id', ${principal.tenantId}, true), set_config('app.subject_id', ${principal.subject}, true)`,
        sql`
        INSERT INTO cosmos_session_continuity_events (
          tenant_id, subject_id, session_id, sequence, event_id, event_type,
          occurred_at, correlation_id, evidence_refs, schema_version
        ) VALUES (
          ${event.tenantId}, ${event.subjectId}, ${event.sessionId},
          ${event.sequence}, ${event.eventId}, ${event.eventType},
          NOW(), ${event.correlationId},
          ${JSON.stringify(event.evidenceRefs)}::jsonb, ${event.schemaVersion}
        )
        RETURNING event_id
      `,
      ]);
      const rows = transaction[1] as unknown as Array<{ event_id: string }>;
      if (!rows[0]?.event_id) throw new ContinuityStoreError("Continuity event was not persisted.");
      return { eventId: String(rows[0].event_id) };
    } catch (error) {
      if (error instanceof ContinuityStoreError) throw error;
      throw new ContinuityStoreError("Continuity event persistence failed; sequence or storage constraint rejected the write.");
    }
  }

  async appendCheckpoint(
    checkpoint: ContinuityCheckpointV1,
    principal: AuthenticatedPrincipal,
  ): Promise<{ checkpointId: string }> {
    const validation = validateContinuityCheckpoint(checkpoint);
    if (!validation.ok) throw new ContinuityStoreError(validation.errors.join(" "));
    if (!scopeMatches(principal, checkpoint)) {
      throw new ContinuityStoreError("Continuity checkpoint scope does not match the authenticated principal.");
    }

    try {
      const sql = getSql();
      const transaction = await sql.transaction([
        sql`SELECT cosmos_assert_tenant_rls_role(), set_config('app.tenant_id', ${principal.tenantId}, true), set_config('app.subject_id', ${principal.subject}, true)`,
        sql`
        WITH source_ids AS (
          SELECT jsonb_array_elements_text(${JSON.stringify(checkpoint.sourceEventIds)}::jsonb) AS event_id
        ),
        validated_sources AS (
          SELECT COUNT(DISTINCT e.event_id)::int AS found_count
          FROM source_ids s
          JOIN cosmos_session_continuity_events e
            ON e.event_id = s.event_id
           AND e.tenant_id = ${checkpoint.tenantId}
           AND e.subject_id = ${checkpoint.subjectId}
           AND e.session_id = ${checkpoint.sessionId}
        ),
        inserted AS (
          INSERT INTO cosmos_session_checkpoints (
            tenant_id, subject_id, session_id, sequence, checkpoint_id, status,
            objective, completed_step_ids, pending_step_ids, evidence_refs,
            source_event_ids, created_at, schema_version
          )
          SELECT
            ${checkpoint.tenantId}, ${checkpoint.subjectId}, ${checkpoint.sessionId},
            ${checkpoint.sequence}, ${checkpoint.checkpointId}, ${checkpoint.status},
            ${checkpoint.objective}, ${JSON.stringify(checkpoint.completedStepIds)}::jsonb,
            ${JSON.stringify(checkpoint.pendingStepIds)}::jsonb,
            ${JSON.stringify(checkpoint.evidenceRefs)}::jsonb,
            ${JSON.stringify(checkpoint.sourceEventIds)}::jsonb,
            NOW(), ${checkpoint.schemaVersion}
          FROM validated_sources
          WHERE found_count = ${checkpoint.sourceEventIds.length}
          RETURNING checkpoint_id
        )
        SELECT checkpoint_id FROM inserted
      `,
      ]);
      const rows = transaction[1] as unknown as Array<{ checkpoint_id: string }>;
      if (!rows[0]?.checkpoint_id) {
        throw new ContinuityStoreError("Checkpoint source events must exist in the same tenant, subject and session.");
      }
      return { checkpointId: String(rows[0].checkpoint_id) };
    } catch (error) {
      if (error instanceof ContinuityStoreError) throw error;
      throw new ContinuityStoreError("Continuity checkpoint persistence failed; sequence or storage constraint rejected the write.");
    }
  }

  async getLatestCheckpoint(
    sessionId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<ContinuityCheckpointV1 | null> {
    if (!sessionId.trim()) throw new ContinuityStoreError("sessionId is required.");
    try {
      const sql = getSql();
      const transaction = await sql.transaction([
        sql`SELECT cosmos_assert_tenant_rls_role(), set_config('app.tenant_id', ${principal.tenantId}, true), set_config('app.subject_id', ${principal.subject}, true)`,
        sql`
        SELECT checkpoint_id, tenant_id, subject_id, session_id, sequence, status,
          objective, completed_step_ids, pending_step_ids, evidence_refs,
          source_event_ids, created_at, schema_version,
          (
            SELECT COUNT(DISTINCT e.event_id)::int
            FROM jsonb_array_elements_text(cosmos_session_checkpoints.source_event_ids) AS source(event_id)
            JOIN cosmos_session_continuity_events e
              ON e.event_id = source.event_id
             AND e.tenant_id = cosmos_session_checkpoints.tenant_id
             AND e.subject_id = cosmos_session_checkpoints.subject_id
             AND e.session_id = cosmos_session_checkpoints.session_id
          ) AS verified_source_count
        FROM cosmos_session_checkpoints
        WHERE tenant_id = ${principal.tenantId}
          AND subject_id = ${principal.subject}
          AND session_id = ${sessionId}
        ORDER BY sequence DESC
        LIMIT 1
      `,
      ]);
      const rows = transaction[1] as unknown as Array<Record<string, unknown>>;
      const row = rows[0] as Record<string, unknown> | undefined;
      if (!row) return null;
      if (Number(row.verified_source_count) !== (row.source_event_ids as string[]).length) {
        throw new ContinuityStoreError("Stored checkpoint references missing or out-of-scope continuity events.");
      }
      const time = row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(String(row.created_at)).toISOString();
      const checkpoint: ContinuityCheckpointV1 = {
        checkpointId: String(row.checkpoint_id),
        tenantId: String(row.tenant_id),
        subjectId: String(row.subject_id),
        sessionId: String(row.session_id),
        sequence: Number(row.sequence),
        status: row.status as ContinuityCheckpointV1["status"],
        objective: String(row.objective),
        completedStepIds: row.completed_step_ids as string[],
        pendingStepIds: row.pending_step_ids as string[],
        evidenceRefs: row.evidence_refs as string[],
        sourceEventIds: row.source_event_ids as string[],
        createdAt: time,
        schemaVersion: 1,
      };
      const validation = validateContinuityCheckpoint(checkpoint);
      if (!validation.ok) throw new ContinuityStoreError("Stored checkpoint failed contract validation.");
      return checkpoint;
    } catch (error) {
      if (error instanceof ContinuityStoreError) throw error;
      throw new ContinuityStoreError("Continuity checkpoint retrieval failed.");
    }
  }
}
