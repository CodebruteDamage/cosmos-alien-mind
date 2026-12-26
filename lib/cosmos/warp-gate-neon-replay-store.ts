import { createHash } from "node:crypto";
import { getSql } from "@/lib/db";
import type { WarpGateReplayStore } from "@/lib/cosmos/warp-gate-ed25519-verifier";

/** Neon-backed durable replay store. The SQL function enforces atomic single-use. */
export class NeonWarpGateReplayStore implements WarpGateReplayStore {
  async consumeOnce(input: { grantId: string; tenantId: string; requestNonce: string; expiresAt: string }): Promise<boolean> {
    if (!input.grantId || !input.tenantId || !input.requestNonce) return false;
    const expiresAt = Date.parse(input.expiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false;
    const nonceDigest = createHash("sha256").update(input.requestNonce, "utf8").digest("hex");
    const sql = getSql();
    const rows = await sql`
      SELECT cosmos_assert_tenant_rls_role() AS role_valid,
        cosmos_consume_warp_gate_grant(
        ${input.grantId}, ${input.tenantId}, ${nonceDigest},
        ${new Date(expiresAt).toISOString()}::timestamptz
      ) AS consumed
    `;
    return rows[0]?.consumed === true;
  }
}
