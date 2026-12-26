import type {
  AttentionReport,
  AttentionItem,
  AttentionRoute,
} from "./attention-engine";
import type {
  OptimizationRecommendation,
  OptimizationRequest,
} from "../cosmaxx/contracts";

export type AttentionCosmaxxBridgeResult = {
  schema: "cosmos.attention-cosmaxx-bridge.v1";
  requestId: string;
  traceId: string;
  recommendations: OptimizationRecommendation[];
  skipped: Array<{ itemId: string; reason: string }>;
  governance: {
    executionAuthorized: false;
    requiresApproval: true;
    authorizationAuthority: "WARP GATE";
  };
};

export type AttentionCosmaxxBridgeOptions = {
  now?: string | Date;
  maxReportAgeMs?: number;
};

const ROUTE_PRIORITY: Record<AttentionRoute, number> = {
  ESCALATE: 4,
  FOCUS: 3,
  MONITOR: 2,
  SUPPRESS: 1,
};

function validEvidence(item: AttentionItem): boolean {
  return item.evidenceRefs.length > 0 &&
    item.evidenceRefs.every((ref) => typeof ref === "string" && ref.trim().length > 0);
}

/**
 * Converts Attention Engine triage into COSMAXX recommendations only.
 * This adapter never executes capabilities, authorizes actions, or relaxes approval.
 */
export function buildAttentionRecommendations(
  request: OptimizationRequest,
  report: AttentionReport,
  options: AttentionCosmaxxBridgeOptions = {},
): AttentionCosmaxxBridgeResult {
  if (!request || request.schema_version !== "1.0" ||
      !request.request_id?.trim() || !request.trace_id?.trim()) {
    throw new TypeError("A valid COSMAXX request identity is required.");
  }
  if (!report || report.schema !== "cosmos.attention-report.v1" ||
      report.engine?.name !== "COSMOS ATTENTION ENGINE" ||
      report.governance?.executionAuthorized !== false ||
      report.governance?.authorizationAuthority !== "WARP GATE") {
    throw new TypeError("A valid non-authorizing Attention Engine report is required.");
  }

  const now = options.now instanceof Date ? options.now : new Date(options.now ?? Date.now());
  const evaluatedAt = Date.parse(report.evaluatedAt);
  const maxAge = options.maxReportAgeMs ?? 5 * 60 * 1000;
  if (!Number.isFinite(now.getTime()) || !Number.isFinite(evaluatedAt) ||
      !Number.isFinite(maxAge) || maxAge < 0 || evaluatedAt > now.getTime() ||
      now.getTime() - evaluatedAt > maxAge) {
    throw new TypeError("Attention report is stale or has an invalid timestamp.");
  }

  const recommendations: OptimizationRecommendation[] = [];
  const skipped: AttentionCosmaxxBridgeResult["skipped"] = [];

  for (const item of report.items) {
    if (item.route === "SUPPRESS") {
      skipped.push({ itemId: item.id, reason: "suppressed-signals-do-not-create-recommendations" });
      continue;
    }
    if (!validEvidence(item)) {
      skipped.push({ itemId: item.id, reason: "evidence-reference-required" });
      continue;
    }

    const isEscalation = item.route === "ESCALATE";
    const isConsequential = item.risk === "high" || item.risk === "critical" || isEscalation;
    const impact: OptimizationRecommendation["impact"] =
      item.risk === "critical" ? "critical" :
      item.risk === "high" ? "high" :
      item.impact >= 70 ? "high" :
      item.impact >= 35 ? "medium" : "low";

    recommendations.push({
      id: `attention:${item.id}`,
      title: item.title,
      rationale: [
        `Attention route: ${item.route}.`,
        `Score: ${item.score.toFixed(2)}; priority: ${item.priorityBand}.`,
        `Reason: ${item.reason}.`,
        `Source status: ${item.sourceStatus}.`,
        isConsequential ? "Human approval is required before any consequential action." : "Recommendation only; no execution permission is implied.",
      ].join(" "),
      domain_id: isEscalation ? "GOVERN" : request.domain_id,
      evidence_refs: item.evidenceRefs.map((source, index) => ({
        id: `${item.id}:evidence:${index + 1}`,
        source,
      })),
      confidence: item.confidence,
      impact,
      requires_approval: true,
      origin: {
        engine: "COSMOS ATTENTION ENGINE",
        route: item.route as "FOCUS" | "MONITOR" | "ESCALATE",
        signal_id: item.id,
      },
    });
  }

  // Preserve critical governance priority in the recommendation ordering.
  recommendations.sort((a, b) => {
    const aItem = report.items.find((item) => a.id === `attention:${item.id}`)!;
    const bItem = report.items.find((item) => b.id === `attention:${item.id}`)!;
    return ROUTE_PRIORITY[bItem.route] - ROUTE_PRIORITY[aItem.route] || bItem.score - aItem.score;
  });

  return {
    schema: "cosmos.attention-cosmaxx-bridge.v1",
    requestId: request.request_id,
    traceId: request.trace_id,
    recommendations,
    skipped,
    governance: {
      executionAuthorized: false,
      requiresApproval: true,
      authorizationAuthority: "WARP GATE",
    },
  };
}
