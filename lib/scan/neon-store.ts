import { getSql } from "@/lib/db";
import type { AuthenticatedPrincipal } from "@/lib/cosmos/identity";
import {
  PURIFICATION_CONTRACT_VERSION,
  type PurificationFinding,
  type PurificationResult,
} from "./purification";

export type PurificationSourceScope = {
  tenantId: string;
  subjectId: string;
  sourceId: string;
  sourceVersion?: string;
};

export class PurificationStoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PurificationStoreError";
  }
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validFinding(value: unknown): value is PurificationFinding {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const finding = value as Record<string, unknown>;
  return nonEmpty(finding.code) &&
    ["info", "warning", "high"].includes(String(finding.severity)) &&
    nonEmpty(finding.evidenceRef);
}

/**
 * Persists only the deterministic PURIFICATION result and source digest.
 * It never stores inspected source content or changes the original evidence.
 * Access is scoped by a verified server principal and transaction-local RLS context.
 */
export class NeonPurificationStore {
  async appendScan(
    result: PurificationResult,
    source: PurificationSourceScope,
    principal: AuthenticatedPrincipal,
  ): Promise<{ scanId: string }> {
    if (source.tenantId !== principal.tenantId || source.subjectId !== principal.subject) {
      throw new PurificationStoreError("PURIFICATION scan scope does not match the authenticated principal.");
    }
    if (!nonEmpty(result.itemId) || !nonEmpty(source.sourceId) ||
        (source.sourceVersion !== undefined && !nonEmpty(source.sourceVersion))) {
      throw new PurificationStoreError("PURIFICATION item and source provenance are required.");
    }
    if (result.contractVersion !== PURIFICATION_CONTRACT_VERSION ||
        !/^sha256:[a-f0-9]{64}$/i.test(result.sourceDigest)) {
      throw new PurificationStoreError("PURIFICATION contract version or source digest is invalid.");
    }
    if (!["PASS", "REVIEW_REQUIRED", "QUARANTINE"].includes(result.disposition) ||
        !Array.isArray(result.findings) || !result.findings.every(validFinding)) {
      throw new PurificationStoreError("PURIFICATION disposition or findings are invalid.");
    }

    try {
      const sql = getSql();
      const transaction = await sql.transaction([
        sql`SELECT cosmos_assert_tenant_rls_role(), set_config('app.tenant_id', ${principal.tenantId}, true), set_config('app.subject_id', ${principal.subject}, true)`,
        sql`
          INSERT INTO cosmos_purification_scans (
            tenant_id, subject_id, item_id, source_id, source_version,
            content_digest, disposition, findings, contract_version, scanned_at
          ) VALUES (
            ${principal.tenantId}, ${principal.subject}, ${result.itemId},
            ${source.sourceId}, ${source.sourceVersion ?? null},
            ${result.sourceDigest}, ${result.disposition},
            ${JSON.stringify(result.findings)}::jsonb,
            ${result.contractVersion}, NOW()
          )
          RETURNING scan_id
        `,
      ]);
      const rows = transaction[1] as unknown as Array<{ scan_id: string }>;
      if (!rows[0]?.scan_id) throw new PurificationStoreError("PURIFICATION scan was not persisted.");
      return { scanId: String(rows[0].scan_id) };
    } catch (error) {
      if (error instanceof PurificationStoreError) throw error;
      throw new PurificationStoreError("PURIFICATION scan persistence failed.");
    }
  }
}
