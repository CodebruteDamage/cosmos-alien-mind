import { createHmac, timingSafeEqual } from "node:crypto";

export type DbContextAction = "conversation:read" | "conversation:create" | "conversation:update" | "conversation:delete";

export interface DbContextClaims {
  iss: string;
  aud: string;
  sub: string;
  tid: string;
  act: DbContextAction;
  rsc: string;
  iat: number;
  exp: number;
  jti: string;
  pv: string;
}

export interface DbContextExpectation {
  issuer: string;
  audience: string;
  subject: string;
  tenantId: string;
  action: DbContextAction;
  resource: string;
  policyVersion: string;
}

export interface DbContextVerificationOptions {
  /** Key ring indexed by JWT kid. Keep keys server-side; never expose to clients. */
  keys: Readonly<Record<string, Buffer>>;
  nowSeconds?: number;
  maxLifetimeSeconds?: number;
  clockSkewSeconds?: number;
}

export type DbContextVerificationResult =
  | { ok: true; claims: DbContextClaims }
  | { ok: false; reason: "MALFORMED" | "UNSUPPORTED_ALGORITHM" | "UNKNOWN_KEY" | "BAD_SIGNATURE" | "INVALID_CLAIMS" | "EXPIRED" | "NOT_YET_VALID" | "LIFETIME_TOO_LONG" | "BINDING_MISMATCH" };

const ACTIONS = new Set<DbContextAction>([
  "conversation:read",
  "conversation:create",
  "conversation:update",
  "conversation:delete",
]);

function decodePart(value: string): unknown {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 512;
}

/**
 * Verifies a short-lived WARP GATE database-context assertion.
 *
 * This verifier is an application-side proof component only. PostgreSQL must
 * independently verify the same signed assertion before RLS trusts its claims.
 * Do not replace DB-side verification with caller-settable custom GUC values.
 */
export function verifyDbContextToken(
  token: string,
  expected: DbContextExpectation,
  options: DbContextVerificationOptions,
): DbContextVerificationResult {
  if (typeof token !== "string" || token.length > 8192) return { ok: false, reason: "MALFORMED" };

  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) {
    return { ok: false, reason: "MALFORMED" };
  }

  let header: unknown;
  let payload: unknown;
  try {
    header = decodePart(parts[0]);
    payload = decodePart(parts[1]);
  } catch {
    return { ok: false, reason: "MALFORMED" };
  }

  if (!isRecord(header) || header.alg !== "HS256" || header.typ !== "JWT") {
    return { ok: false, reason: "UNSUPPORTED_ALGORITHM" };
  }
  if (!isNonEmptyString(header.kid)) return { ok: false, reason: "UNKNOWN_KEY" };

  const key = options.keys[header.kid];
  if (!Buffer.isBuffer(key) || key.length < 32) return { ok: false, reason: "UNKNOWN_KEY" };

  const expectedSignature = createHmac("sha256", key)
    .update(`${parts[0]}.${parts[1]}`)
    .digest();
  let suppliedSignature: Buffer;
  try {
    suppliedSignature = Buffer.from(parts[2], "base64url");
  } catch {
    return { ok: false, reason: "BAD_SIGNATURE" };
  }
  if (suppliedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(suppliedSignature, expectedSignature)) {
    return { ok: false, reason: "BAD_SIGNATURE" };
  }

  if (!isRecord(payload)) return { ok: false, reason: "INVALID_CLAIMS" };
  const { iss, aud, sub, tid, act, rsc, iat, exp, jti, pv } = payload;
  if (
    !isNonEmptyString(iss) || !isNonEmptyString(aud) ||
    !isNonEmptyString(sub) || !isNonEmptyString(tid) ||
    !isNonEmptyString(act) || !ACTIONS.has(act as DbContextAction) ||
    !isNonEmptyString(rsc) || !isNonEmptyString(jti) ||
    !isNonEmptyString(pv) || !Number.isSafeInteger(iat) ||
    !Number.isSafeInteger(exp) || (exp as number) <= (iat as number)
  ) {
    return { ok: false, reason: "INVALID_CLAIMS" };
  }

  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  const skew = options.clockSkewSeconds ?? 5;
  const maxLifetime = options.maxLifetimeSeconds ?? 60;
  if ((iat as number) > now + skew) return { ok: false, reason: "NOT_YET_VALID" };
  if ((exp as number) <= now - skew) return { ok: false, reason: "EXPIRED" };
  if ((exp as number) - (iat as number) > maxLifetime) {
    return { ok: false, reason: "LIFETIME_TOO_LONG" };
  }

  if (
    iss !== expected.issuer || aud !== expected.audience ||
    sub !== expected.subject || tid !== expected.tenantId ||
    act !== expected.action || rsc !== expected.resource ||
    pv !== expected.policyVersion
  ) {
    return { ok: false, reason: "BINDING_MISMATCH" };
  }

  return {
    ok: true,
    claims: {
      iss, aud, sub, tid, act: act as DbContextAction,
      rsc, iat: iat as number, exp: exp as number, jti, pv,
    },
  };
}
