import { createPublicKey, verify } from "node:crypto";
import type { WarpGateV12Port } from "@/lib/canonical-warp-gate-v12-adapter";

type VerifyInput = Parameters<WarpGateV12Port["verifyAndConsume"]>[0];

export interface WarpGateReplayStore {
  consumeOnce(input: { grantId: string; tenantId: string; requestNonce: string; expiresAt: string }): Promise<boolean>;
}

export type Ed25519VerifierOptions = {
  publicKeyPem: string;
  issuer: string;
  audience: string;
  replayStore: WarpGateReplayStore;
  now?: () => number;
  maxClockSkewMs?: number;
};

function decodeBase64Url(value: string): Buffer {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid base64url segment.");
  return Buffer.from(value, "base64url");
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(",")}}`;
}

/** Trusted executor-side verifier for compact JWS grants signed with Ed25519. */
export function createEd25519WarpGateVerifier(options: Ed25519VerifierOptions): WarpGateV12Port["verifyAndConsume"] {
  const publicKey = createPublicKey(options.publicKeyPem);
  if (publicKey.asymmetricKeyType !== "ed25519") throw new Error("WARP GATE verifier requires an Ed25519 public key.");
  const now = options.now ?? Date.now;
  const maxClockSkewMs = options.maxClockSkewMs ?? 60_000;

  return async ({ signedGrant, expected }) => {
    try {
      if (typeof signedGrant !== "string" || signedGrant.length > 16_384) return { valid: false, reason: "Grant token is missing or oversized." };
      const parts = signedGrant.split(".");
      if (parts.length !== 3) return { valid: false, reason: "Grant is not a compact JWS token." };
      const [encodedHeader, encodedPayload, encodedSignature] = parts;
      const header = JSON.parse(decodeBase64Url(encodedHeader).toString("utf8")) as Record<string, unknown>;
      // This verifier intentionally supports only the exact JOSE header profile
      // it implements. Reject crit, b64, jku, x5u, kid and all other parameters
      // until each has an explicit, pinned validation contract.
      if (!header || typeof header !== "object" || Array.isArray(header) ||
          Object.keys(header).length !== 2 || header.alg !== "EdDSA" || header.typ !== "JWT") {
        return { valid: false, reason: "Only the exact EdDSA/JWT header profile is accepted." };
      }

      const signingInput = Buffer.from(`${encodedHeader}.${encodedPayload}`, "ascii");
      if (!verify(null, signingInput, publicKey, decodeBase64Url(encodedSignature))) return { valid: false, reason: "Grant signature verification failed." };

      const payload = JSON.parse(decodeBase64Url(encodedPayload).toString("utf8")) as unknown;
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) return { valid: false, reason: "Signed grant payload must be an object." };
      const claims = payload as Record<string, unknown>;
      if (claims.issuer !== options.issuer || claims.audience !== options.audience) return { valid: false, reason: "Grant issuer or audience is not trusted." };
      if (canonicalJson(payload) !== canonicalJson(expected)) return { valid: false, reason: "Signed grant claims do not exactly match the expected binding." };

      const validity = claims.validity as { issuedAt?: unknown; expiresAt?: unknown; singleUse?: unknown } | undefined;
      const issuedAt = typeof validity?.issuedAt === "string" ? Date.parse(validity.issuedAt) : Number.NaN;
      const expiresAt = typeof validity?.expiresAt === "string" ? Date.parse(validity.expiresAt) : Number.NaN;
      const current = now();
      if (validity?.singleUse !== true || !Number.isFinite(issuedAt) || !Number.isFinite(expiresAt) ||
          issuedAt > current + maxClockSkewMs || expiresAt <= current || expiresAt <= issuedAt) {
        return { valid: false, reason: "Grant validity window is invalid or expired." };
      }

      const subject = claims.subject as { tenantId?: unknown } | undefined;
      const request = claims.request as { requestNonce?: unknown } | undefined;
      if (typeof claims.grantId !== "string" || typeof subject?.tenantId !== "string" || typeof request?.requestNonce !== "string") {
        return { valid: false, reason: "Grant replay-binding claims are incomplete." };
      }
      const consumed = await options.replayStore.consumeOnce({
        grantId: claims.grantId, tenantId: subject.tenantId, requestNonce: request.requestNonce,
        expiresAt: new Date(expiresAt).toISOString(),
      });
      if (!consumed) return { valid: false, reason: "Grant or request nonce was already consumed." };
      return { valid: true };
    } catch {
      return { valid: false, reason: "Grant verification failed closed." };
    }
  };
}

export type WarpGateExpectedGrantClaims = VerifyInput["expected"];
