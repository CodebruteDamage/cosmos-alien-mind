import { getSql } from "@/lib/db";
import type { AuthenticatedPrincipal } from "@/lib/cosmos/identity";
import {
  evaluateNeuralLinkRecordEligibility,
  validateNeuralLinkRetrieveRequestV1,
  validateNeuralMemoryRecordV1,
  type MemoryClass,
  type NeuralLinkAccessContextV1,
  type NeuralLinkRetrieveRequestV1,
  type NeuralLinkRetrieveResultV1,
  type NeuralMemoryRecordV1,
  type NeuralMemoryProvenanceV1,
} from "./contracts";

type MemoryRow = {
  record_id: string;
  logical_record_key: string;
  schema_version: number;
  tenant_id: string;
  subject_id: string;
  objective_id: string | null;
  memory_class: MemoryClass;
  content: string;
  provenance: NeuralMemoryProvenanceV1;
  trust_state: NeuralMemoryRecordV1["trustState"];
  confidence: NeuralMemoryRecordV1["confidence"] | null;
  observed_at: string | Date;
  expires_at: string | Date | null;
  retention_class: string;
  created_at: string | Date;
  created_by: string;
  record_version: number;
  supersedes_record_id: string | null;
  sensitivity_label: NeuralMemoryRecordV1["sensitivityLabel"];
  relevance: number;
};

export type NeuralLinkCaptureMetadata = {
  reason: string;
  correlationId: string;
  policyVersion: string;
  purificationScanId: string;
  purificationItemId: string;
  evidenceRefs?: string[];
};

export type NeuralLinkCaptureResult =
  | { ok: true; recordId: string; eventId: string }
  | { ok: false; errors: string[] };

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function iso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapRecord(row: MemoryRow): NeuralMemoryRecordV1 {
  return {
    recordId: row.record_id,
    logicalRecordKey: row.logical_record_key,
    schemaVersion: 1,
    tenantId: row.tenant_id,
    subjectId: row.subject_id,
    ...(row.objective_id ? { objectiveId: row.objective_id } : {}),
    memoryClass: row.memory_class,
    content: row.content,
    provenance: row.provenance,
    trustState: row.trust_state,
    ...(row.confidence ? { confidence: row.confidence } : {}),
    observedAt: iso(row.observed_at),
    ...(row.expires_at ? { expiresAt: iso(row.expires_at) } : {}),
    retentionClass: row.retention_class,
    createdAt: iso(row.created_at),
    createdBy: row.created_by,
    recordVersion: row.record_version,
    ...(row.supersedes_record_id ? { supersedesRecordId: row.supersedes_record_id } : {}),
    sensitivityLabel: row.sensitivity_label,
  };
}

/**
 * Server-side Neural Link persistence/retrieval adapter.
 * Callers must derive principal and access context from a verified server session.
 * Captures are always unverified; this adapter cannot approve or promote memory.
 * WARP GATE authorization and human approval remain outside this storage boundary.
 */
export class NeonNeuralLinkStore {
  async appendCapturedRecord(
    record: NeuralMemoryRecordV1,
    principal: AuthenticatedPrincipal,
    metadata: NeuralLinkCaptureMetadata,
  ): Promise<NeuralLinkCaptureResult> {
    const validation = validateNeuralMemoryRecordV1(record);
    const errors = validation.ok ? [] : validation.errors;
    if (record.tenantId !== principal.tenantId || record.subjectId !== principal.subject) {
      errors.push("Memory record scope does not match the authenticated principal.");
    }
    if (record.createdBy !== principal.subject) errors.push("createdBy must match the authenticated subject.");
    if (record.trustState !== "unverified") errors.push("Newly captured memory must start unverified.");
    if (!nonEmpty(metadata.reason) || !nonEmpty(metadata.correlationId) || !nonEmpty(metadata.policyVersion) ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(metadata.purificationScanId) ||
        !nonEmpty(metadata.purificationItemId)) {
      errors.push("Capture reason, correlationId, policyVersion and a valid PASS PURIFICATION scan reference are required.");
    }
    const evidenceRefs = metadata.evidenceRefs ?? [];
    if (!Array.isArray(evidenceRefs) || !evidenceRefs.every(nonEmpty)) {
      errors.push("evidenceRefs must contain only non-empty strings.");
    }
    if (errors.length) return { ok: false, errors };

    try {
      const sql = getSql();
      const transaction = await sql.transaction([
        sql`SELECT cosmos_assert_tenant_rls_role(), set_config('app.tenant_id', ${principal.tenantId}, true), set_config('app.subject_id', ${principal.subject}, true)`,
        sql`
        WITH approved_scan AS (
          SELECT scan_id
          FROM cosmos_purification_scans
          WHERE tenant_id = ${principal.tenantId}
            AND subject_id = ${principal.subject}
            AND scan_id = ${metadata.purificationScanId}::uuid
            AND item_id = ${metadata.purificationItemId}
            AND source_id = ${record.provenance.sourceId}
            AND source_version IS NOT DISTINCT FROM ${record.provenance.sourceVersion ?? null}
            AND content_digest = ${record.provenance.contentDigest}
            AND disposition = 'PASS'
        ),
        inserted_record AS (
          INSERT INTO cosmos_neural_memory_records (
            tenant_id, subject_id, record_id, logical_record_key, schema_version,
            objective_id, memory_class, content, provenance, trust_state, confidence,
            observed_at, expires_at, retention_class, created_at, created_by,
            record_version, supersedes_record_id, sensitivity_label
          ) VALUES (
            ${record.tenantId}, ${record.subjectId}, ${record.recordId},
            ${record.logicalRecordKey}, ${record.schemaVersion}, ${record.objectiveId ?? null},
            ${record.memoryClass}, ${record.content}, ${JSON.stringify(record.provenance)}::jsonb,
            'unverified', ${record.confidence ? JSON.stringify(record.confidence) : null}::jsonb,
            ${record.observedAt}::timestamptz, ${record.expiresAt ?? null}::timestamptz,
            ${record.retentionClass}, NOW(),
            ${principal.subject}, ${record.recordVersion}, ${record.supersedesRecordId ?? null},
            ${record.sensitivityLabel}
          )
          SELECT
            ${record.tenantId}, ${record.subjectId}, ${record.recordId},
            ${record.logicalRecordKey}, ${record.schemaVersion}, ${record.objectiveId ?? null},
            ${record.memoryClass}, ${record.content}, ${JSON.stringify(record.provenance)}::jsonb,
            'unverified', ${record.confidence ? JSON.stringify(record.confidence) : null}::jsonb,
            ${record.observedAt}::timestamptz, ${record.expiresAt ?? null}::timestamptz,
            ${record.retentionClass}, NOW(), ${principal.subject}, ${record.recordVersion},
            ${record.supersedesRecordId ?? null}, ${record.sensitivityLabel}
          FROM approved_scan
          RETURNING record_id
        ),
        inserted_events AS (
          INSERT INTO cosmos_neural_memory_events (
            tenant_id, subject_id, record_id, event_type, actor_id, reason,
            correlation_id, policy_version, evidence_refs
          )
          SELECT ${principal.tenantId}, ${principal.subject}, record_id, 'captured',
            ${principal.subject}, ${metadata.reason}, ${metadata.correlationId},
            ${metadata.policyVersion}, ${JSON.stringify(evidenceRefs)}::jsonb
          FROM inserted_record
          UNION ALL
          SELECT previous.tenant_id, previous.subject_id, previous.record_id, 'superseded',
            ${principal.subject}, ${metadata.reason}, ${metadata.correlationId},
            ${metadata.policyVersion}, ${JSON.stringify(evidenceRefs)}::jsonb
          FROM cosmos_neural_memory_records AS previous
          WHERE previous.tenant_id = ${principal.tenantId}
            AND previous.subject_id = ${principal.subject}
            AND previous.record_id = ${record.supersedesRecordId ?? null}
            AND EXISTS (SELECT 1 FROM inserted_record)
          RETURNING event_id, event_type
        )
        SELECT event_id FROM inserted_events WHERE event_type = 'captured' LIMIT 1
      `,
      ]);
      const rows = transaction[1] as unknown as Array<{ event_id: string }>;
      if (!rows[0]?.event_id) return { ok: false, errors: ["Memory capture was not persisted."] };
      return { ok: true, recordId: record.recordId, eventId: String(rows[0].event_id) };
    } catch {
      return { ok: false, errors: ["Neural Link persistence is unavailable or the record conflicts with an existing version."] };
    }
  }

  async retrieve(
    request: NeuralLinkRetrieveRequestV1,
    context: NeuralLinkAccessContextV1,
    principal: AuthenticatedPrincipal,
    now: string = new Date().toISOString(),
  ): Promise<NeuralLinkRetrieveResultV1> {
    const validation = validateNeuralLinkRetrieveRequestV1(request);
    if (!validation.ok) return { ok: false, reason: "INVALID_SCOPE", traceId: request?.correlationId ?? "invalid" };
    if (context.tenantId !== principal.tenantId || context.subjectId !== principal.subject ||
        context.purpose !== request.purpose || context.correlationId !== request.correlationId ||
        !context.objectiveIds.includes(request.objectiveId) ||
        request.memoryClasses.some((memoryClass) => !context.allowedMemoryClasses.includes(memoryClass))) {
      return { ok: false, reason: "DENIED", traceId: request.correlationId };
    }

    try {
      const sql = getSql();
      const transaction = await sql.transaction([
        sql`SELECT cosmos_assert_tenant_rls_role(), set_config('app.tenant_id', ${principal.tenantId}, true), set_config('app.subject_id', ${principal.subject}, true)`,
        sql`
        SELECT
          record_id, logical_record_key, schema_version, tenant_id, subject_id, objective_id,
          memory_class, content, provenance, trust_state, confidence,
          observed_at, expires_at, retention_class, created_at, created_by,
          record_version, supersedes_record_id, sensitivity_label,
          ts_rank(to_tsvector('simple', content), plainto_tsquery('simple', ${request.query})) AS relevance
        FROM cosmos_neural_memory_records
        WHERE tenant_id = ${principal.tenantId}
          AND subject_id = ${principal.subject}
          AND (objective_id = ${request.objectiveId}
            OR (objective_id IS NULL AND memory_class = 'APPROVED_KNOWLEDGE'))
          AND NOT EXISTS (
            SELECT 1
            FROM cosmos_neural_memory_records AS newer
            WHERE newer.tenant_id = cosmos_neural_memory_records.tenant_id
              AND newer.subject_id = cosmos_neural_memory_records.subject_id
              AND newer.supersedes_record_id = cosmos_neural_memory_records.record_id
          )
          AND (
            to_tsvector('simple', content) @@ plainto_tsquery('simple', ${request.query})
            OR memory_class = 'APPROVED_KNOWLEDGE'
          )
        ORDER BY relevance DESC, observed_at DESC
        LIMIT 200
      `,
      ]);
      const rows = transaction[1] as unknown as MemoryRow[];

      const items: Extract<NeuralLinkRetrieveResultV1, { ok: true }>["items"] = [];
      for (const raw of rows) {
        if (!request.memoryClasses.includes(raw.memory_class)) continue;
        const record = mapRecord(raw);
        const recordValidation = validateNeuralMemoryRecordV1(record);
        if (!recordValidation.ok) return { ok: false, reason: "INVALID_PROVENANCE", traceId: request.correlationId };
        const eligibility = evaluateNeuralLinkRecordEligibility(record, context, now);
        if (!eligibility.eligible) continue;
        items.push({
          record,
          relevance: Number(raw.relevance) || 0,
          freshness: eligibility.freshness,
          retrievalPolicyVersion: "1.0",
        });
      }
      items.sort((a, b) => b.relevance - a.relevance);
      return { ok: true, items: items.slice(0, request.limit), traceId: request.correlationId };
    } catch {
      return { ok: false, reason: "UNAVAILABLE", traceId: request.correlationId };
    }
  }
}
