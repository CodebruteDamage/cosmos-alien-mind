import { createHash } from "node:crypto";
import { getSql } from "@/lib/db";
import type { AuthenticatedPrincipal } from "@/lib/cosmos/identity";
import {
  PURIFICATION_CONTRACT_VERSION,
  purifyEvidence,
  type PurificationInput,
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

/**
 * Computes and persists a deterministic PURIFICATION result on the server.
 * Duplicate digests are loaded from the tenant/subject-scoped ledger.
 * Only digest, disposition and findings are stored; inspected content is not.
 */
export class NeonPurificationStore {
  async scanAndPersist(
    input: PurificationInput,
    source: PurificationSourceScope,
    principal: AuthenticatedPrincipal,
  ): Promise<{ scanId: string; result: PurificationResult }> {
    if (source.tenantId !== principal.tenantId || source.subjectId !== principal.subject) {
      throw new PurificationStoreError("PURIFICATION scan scope does not match the authenticated principal.");
    }
    if (input.sourceId !== source.sourceId ||
        input.sourceVersion !== source.sourceVersion ||
        typeof input.itemId !== "string" || !input.itemId.trim() ||
        typeof source.sourceId !== "string" || !source.sourceId.trim() ||
        typeof input.content !== "string" || input.content.length > 1_000_000 ||
        !/^sha256:[a-f0-9]{64}$/i.test(input.contentDigest) ||
        `sha256:${createHash("sha256").update(input.content).digest("hex")}` !== input.contentDigest ||
        !["unverified", "reviewed", "approved", "rejected", "superseded"].includes(input.trustState) ||
        !["public", "internal", "confidential", "restricted"].includes(input.sensitivity) ||
        (input.content !== undefined && (typeof input.content !== "string" || input.content.length > 1_000_000)) ||
        Number.isNaN(Date.parse(input.capturedAt))) {
      throw new PurificationStoreError("PURIFICATION source provenance or digest is invalid.");
    }

    try {
      const sql = getSql();
      const lookup = await sql.transaction([
        sql`SELECT cosmos_assert_tenant_rls_role(), set_config('app.tenant_id', ${principal.tenantId}, true), set_config('app.subject_id', ${principal.subject}, true)`,
        sql`
          SELECT content_digest
          FROM cosmos_purification_scans
          WHERE tenant_id = ${principal.tenantId}
            AND subject_id = ${principal.subject}
            AND content_digest = ${input.contentDigest}
          LIMIT 1
        `,
      ]);
      const knownDigests = (lookup[1] as unknown as Array<{ content_digest: string }>)
        .map((row) => row.content_digest);
      const result = purifyEvidence(input, knownDigests, new Date().toISOString());

      const persisted = await sql.transaction([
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
            ${PURIFICATION_CONTRACT_VERSION}, NOW()
          )
          RETURNING scan_id, disposition, findings
        `,
      ]);
      const rows = persisted[1] as unknown as Array<{ scan_id: string; disposition: PurificationResult["disposition"]; findings: PurificationResult["findings"] }>;
      if (!rows[0]?.scan_id) throw new PurificationStoreError("PURIFICATION scan was not persisted.");
      const persistedResult: PurificationResult = { ...result, disposition: rows[0].disposition, findings: rows[0].findings };
      return { scanId: String(rows[0].scan_id), result: persistedResult };
    } catch (error) {
      if (error instanceof PurificationStoreError) throw error;
      throw new PurificationStoreError("PURIFICATION scan persistence failed.");
    }
  }
}
