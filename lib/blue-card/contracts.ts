import { z } from "zod";
import { isIP } from "node:net";

export const blueRequestContextSchema = z.object({
  requestId: z.string().uuid(),
  principalId: z.string().min(1).max(200),
  sessionId: z.string().uuid(),
  policyDecisionId: z.string().min(1).max(200),
  idempotencyKey: z.string().uuid(),
  deadlineMs: z.number().int().min(250).max(30_000),
}).strict();

export const bluePolicyDecisionSchema = z.object({
  decisionId: z.string().min(1).max(200),
  principalId: z.string().min(1).max(200),
  sessionId: z.string().uuid(),
  capability: z.literal("browser.read"),
  allowedOrigins: z.array(z.string().url()).min(1).max(50),
  expiresAt: z.string().datetime({ offset: true }),
  maxActions: z.number().int().min(1).max(100),
  maxNavigationHops: z.number().int().min(0).max(20),
  maxResponseBytes: z.number().int().min(1_024).max(5_000_000),
  maxTextChars: z.number().int().min(1).max(20_000),
  maxSessionDurationSeconds: z.number().int().min(1).max(3_600),
}).strict();

export const blueOperationSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("navigate"), url: z.string().url() }).strict(),
  z.object({ kind: z.literal("snapshot"), maxChars: z.number().int().min(1).max(20_000) }).strict(),
  z.object({ kind: z.literal("screenshot"), format: z.enum(["png", "jpeg"]) }).strict(),
]);

export type BlueRequestContext = z.infer<typeof blueRequestContextSchema>;
export type BluePolicyDecision = z.infer<typeof bluePolicyDecisionSchema>;
export type BlueOperation = z.infer<typeof blueOperationSchema>;

export type BlueAuthorizationResult =
  | { allowed: true; targetOrigin?: string; boundedMaxChars?: number }
  | { allowed: false; code: "AUTH_REQUIRED" | "POLICY_DENIED" | "POLICY_EXPIRED" | "SESSION_NOT_OWNED" | "ORIGIN_NOT_ALLOWED" | "URL_BLOCKED" | "BUDGET_EXCEEDED"; reason: string };

function isDisallowedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (isIP(host) !== 0) return true; // Require DNS names; egress layer validates resolved IPs.
  return host === "localhost"
    || host.endsWith(".localhost")
    || host.endsWith(".local")
    || host.endsWith(".internal")
    || host.endsWith(".lan")
    || host === "metadata.google.internal";
}

export function validateBlueTarget(rawUrl: string, allowedOrigins: string[]): BlueAuthorizationResult {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return { allowed: false, code: "URL_BLOCKED", reason: "Malformed URL." };
  }

  if (url.protocol !== "https:" || url.username || url.password || !url.hostname || isDisallowedHostname(url.hostname)) {
    return { allowed: false, code: "URL_BLOCKED", reason: "Only public HTTPS hostnames are permitted." };
  }

  const origin = url.origin;
  const allowed = allowedOrigins.some((candidate) => {
    try { return new URL(candidate).origin === origin && new URL(candidate).protocol === "https:"; }
    catch { return false; }
  });
  if (!allowed) return { allowed: false, code: "ORIGIN_NOT_ALLOWED", reason: "Target origin is outside the policy decision." };
  return { allowed: true, targetOrigin: origin };
}

export function authorizeBlueOperation(input: {
  context: unknown;
  decision: unknown;
  operation: unknown;
  now?: number;
}): BlueAuthorizationResult {
  const contextResult = blueRequestContextSchema.safeParse(input.context);
  if (!contextResult.success) {
    return { allowed: false, code: "AUTH_REQUIRED", reason: "A valid trusted request context is required." };
  }

  const decisionResult = bluePolicyDecisionSchema.safeParse(input.decision);
  if (!decisionResult.success) {
    return { allowed: false, code: "POLICY_DENIED", reason: "A valid WARP GATE decision is required." };
  }

  const operationResult = blueOperationSchema.safeParse(input.operation);
  if (!operationResult.success) {
    return { allowed: false, code: "POLICY_DENIED", reason: "Operation is outside the read-only v0.1 allowlist." };
  }

  const context = contextResult.data;
  const decision = decisionResult.data;
  const now = input.now ?? Date.now();

  if (Date.parse(decision.expiresAt) <= now) {
    return { allowed: false, code: "POLICY_EXPIRED", reason: "WARP GATE decision has expired." };
  }
  if (decision.decisionId !== context.policyDecisionId || decision.principalId !== context.principalId || decision.sessionId !== context.sessionId) {
    return { allowed: false, code: "SESSION_NOT_OWNED", reason: "Policy decision is not bound to this principal and session." };
  }

  const operation = operationResult.data;
  if (operation.kind === "navigate") {
    return validateBlueTarget(operation.url, decision.allowedOrigins);
  }
  if (operation.kind === "snapshot") {
    if (operation.maxChars > decision.maxTextChars) {
      return { allowed: true, boundedMaxChars: decision.maxTextChars };
    }
  }
  return { allowed: true };
}
