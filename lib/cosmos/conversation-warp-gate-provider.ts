import { createHash, randomUUID } from "node:crypto";
import {
  authorizeWithWarpGateV12,
  type WarpGateV12Port,
  type WarpGateV12RequestContext,
} from "@/lib/canonical-warp-gate-v12-adapter";
import type { AuthenticatedPrincipal } from "./identity";
import type { ProtectedOperation, WarpGateProvider } from "./authorization";
import { createTrustedWarpGateV12Port } from "./trusted-warp-gate-port";

type RuntimeConfig = {
  authorizeUrl: string;
  serviceToken: string;
  issuer: string;
  audience: string;
  policyVersion: string;
};

function digest(value: unknown): string {
  return `sha256:${createHash("sha256").update(JSON.stringify(value), "utf8").digest("hex")}`;
}

function parseConfig(env: NodeJS.ProcessEnv): RuntimeConfig | undefined {
  const authorizeUrl = env.WARP_GATE_AUTHORIZE_URL;
  const serviceToken = env.WARP_GATE_SERVICE_TOKEN;
  const issuer = env.WARP_GATE_ISSUER;
  const audience = env.WARP_GATE_AUDIENCE;
  const policyVersion = env.WARP_GATE_POLICY_VERSION;
  if (!authorizeUrl || !serviceToken || serviceToken.length < 32 ||
      !issuer || !audience || !policyVersion || !env.WARP_GATE_ED25519_PUBLIC_KEY ||
      !env.COSMOS_RUNTIME_DATABASE_URL) return undefined;
  try {
    const url = new URL(authorizeUrl);
    if (url.protocol !== "https:" && !(env.NODE_ENV !== "production" && url.hostname === "localhost" && url.protocol === "http:")) {
      return undefined;
    }
    if (url.username || url.password || url.hash) return undefined;
    return { authorizeUrl: url.toString(), serviceToken, issuer, audience, policyVersion };
  } catch {
    return undefined;
  }
}

/**
 * Calls the trusted WARP GATE issuer over a server-only authenticated channel.
 * The service must return the normalized v1.2 grant including its compact JWS.
 * All grant verification and single-use consumption remain executor-side.
 */
export function createWarpGateV12HttpPort(
  config: RuntimeConfig,
  verifier: WarpGateV12Port["verifyAndConsume"],
  fetchImpl: typeof fetch = fetch,
): WarpGateV12Port {
  return {
    async authorize({ request }) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5_000);
      try {
        const response = await fetchImpl(config.authorizeUrl, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${config.serviceToken}`,
          },
          body: JSON.stringify({ request }),
          cache: "no-store",
          redirect: "error",
          signal: controller.signal,
        });
        const declaredLength = Number(response.headers.get("content-length"));
        if (!response.ok || (Number.isFinite(declaredLength) && declaredLength > 16_384)) {
          throw new Error("WARP GATE issuer rejected the request or returned an oversized response.");
        }
        const body = await response.text();
        if (body.length > 16_384) throw new Error("WARP GATE response exceeded the size limit.");
        return JSON.parse(body) as unknown;
      } finally {
        clearTimeout(timer);
      }
    },
    verifyAndConsume: verifier,
  };
}

export function createConversationWarpGateProvider(
  gate: WarpGateV12Port,
  config: Pick<RuntimeConfig, "issuer" | "audience" | "policyVersion">,
  now: () => number = Date.now,
): WarpGateProvider {
  return {
    async authorize({ principal, operation, resource }) {
      if (resource !== "conversation") return { allow: false, reason: "RESOURCE_NOT_SUPPORTED" };
      const requestId = randomUUID();
      const requestNonce = randomUUID();
      const executionId = randomUUID();
      const correlationId = randomUUID();
      const traceId = randomUUID();
      const actionVerb = operation === "conversation.read" ? "read" : "write";
      const parameters = { operation, resource, actor: principal.subject, tenant: principal.tenantId };
      const current = now();
      const deadline = new Date(current + 30_000).toISOString();
      const envelope = {
        schemaVersion: "1.0",
        identity: {
          actorId: principal.subject,
          tenantId: principal.tenantId,
          subjectId: principal.subject,
          identityProvider: principal.issuer,
          authenticatedAt: principal.issuedAt,
          sessionReference: principal.authorizationRef,
        },
        objective: {
          description: `Authorize ${operation} for the authenticated conversation scope.`,
          owner: principal.subject,
          acceptanceCriteria: ["A matching, signed, single-use WARP GATE grant is verified."],
        },
        execution: {
          taskId: correlationId,
          workflowId: "cosmos-api-conversation-v1",
          stepId: operation,
          correlationId,
          idempotencyKey: randomUUID(),
          capability: "conversation",
          action: actionVerb,
          scope: [`tenant:${principal.tenantId}`, `subject:${principal.subject}`, "conversation"],
          parametersDigest: digest(parameters),
        },
        classification: {
          taskRisk: operation === "conversation.read" ? "read_only" : "side_effect",
          authorizationRisk: operation === "conversation.read" ? "low" : "moderate",
        },
        evidence: [],
        governance: { policyVersion: config.policyVersion },
        lifecycle: { state: "created", version: 1 },
      };
      const context: WarpGateV12RequestContext = {
        executionId,
        requestId,
        requestNonce,
        traceId,
        deadline,
        actionId: operation,
        excludedScope: [],
        issuer: config.issuer,
        audience: config.audience,
      };
      const decision = await authorizeWithWarpGateV12({ envelope, context }, gate, now);
      return decision.allowed
        ? { allow: true, decisionId: decision.grantId, reason: decision.reason }
        : { allow: false, reason: decision.reason };
    },
  };
}

/** Returns no provider unless every trusted runtime dependency is configured. */
export function getConversationWarpGateProvider(
  env: NodeJS.ProcessEnv = process.env,
): WarpGateProvider | undefined {
  const config = parseConfig(env);
  if (!config) return undefined;
  try {
    const verifierPort = createTrustedWarpGateV12Port(async () => {
      throw new Error("WARP GATE HTTP transport is configured separately.");
    }, env);
    const httpPort = createWarpGateV12HttpPort(config, verifierPort.verifyAndConsume);
    return createConversationWarpGateProvider(httpPort, config);
  } catch {
    return undefined;
  }
}
