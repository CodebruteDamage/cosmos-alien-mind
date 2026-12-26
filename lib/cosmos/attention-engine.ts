import { z } from "zod";

export const ATTENTION_ENGINE_VERSION = "1.0.0" as const;
export const ATTENTION_MAX_ITEMS = 500;

export const ATTENTION_ROUTES = ["FOCUS", "MONITOR", "SUPPRESS", "ESCALATE"] as const;
export const ATTENTION_WEIGHTS = Object.freeze({ relevance: 0.30, urgency: 0.25, impact: 0.20, risk: 0.15, confidence: 0.10 });
export const ATTENTION_THRESHOLDS = Object.freeze({ focus: 65, suppress: 25, suppressUrgencyMax: 40, suppressImpactMax: 35, escalateUrgencyMin: 60, focusSwitchMargin: 8 });
export type AttentionRoute = (typeof ATTENTION_ROUTES)[number];
export type AttentionRisk = "low" | "moderate" | "high" | "critical";
export type AttentionSourceStatus = "healthy" | "degraded" | "unavailable";
export type AttentionPriorityBand = "LOW" | "NORMAL" | "HIGH" | "CRITICAL";

const AttentionSignalSchema = z.object({
  id: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(240),
  dedupeKey: z.string().trim().min(1).max(160).optional(),
  relevance: z.number().min(0).max(100),
  urgency: z.number().min(0).max(100),
  impact: z.number().min(0).max(100),
  risk: z.enum(["low", "moderate", "high", "critical"]),
  confidence: z.number().min(0).max(1),
  sourceStatus: z.enum(["healthy", "degraded", "unavailable"]).default("healthy"),
  observedAt: z.string().datetime({ offset: true }),
  contextRefs: z.array(z.string().trim().min(1).max(240)).max(50).default([]),
  evidenceRefs: z.array(z.string().trim().min(1).max(240)).max(50).default([]),
}).strict();

export type AttentionSignal = z.input<typeof AttentionSignalSchema>;

export type AttentionItem = {
  id: string;
  title: string;
  dedupeKey: string;
  score: number;
  priorityBand: AttentionPriorityBand;
  route: AttentionRoute;
  reason: string;
  relevance: number;
  urgency: number;
  impact: number;
  risk: AttentionRisk;
  confidence: number;
  sourceStatus: AttentionSourceStatus;
  observedAt: string;
  contextRefs: string[];
  evidenceRefs: string[];
  duplicateOf?: string;
  requiresHumanReview: boolean;
};

export type AttentionEvaluationOptions = {
  now?: string | Date;
  previousFocusId?: string;
  switchMargin?: number;
};

export type AttentionReport = {
  schema: "cosmos.attention-report.v1";
  engine: { name: "COSMOS ATTENTION ENGINE"; version: typeof ATTENTION_ENGINE_VERSION; mode: "deterministic-routing" };
  evaluatedAt: string;
  itemCount: number;
  focusId: string | null;
  items: AttentionItem[];
  metrics: {
    routeCounts: Record<AttentionRoute, number>;
    averageScore: number;
    suppressedDuplicates: number;
  };
  governance: {
    executionAuthorized: false;
    authorizationAuthority: "WARP GATE";
    humanApprovalRequiredForConsequentialActions: true;
  };
  limitations: string[];
};

const RISK_SCORE: Record<AttentionRisk, number> = {
  low: 10,
  moderate: 35,
  high: 70,
  critical: 100,
};

function priorityBand(score: number): AttentionPriorityBand {
  if (score >= 85) return "CRITICAL";
  if (score >= ATTENTION_THRESHOLDS.focus) return "HIGH";
  if (score >= 40) return "NORMAL";
  return "LOW";
}

function scoreSignal(signal: z.output<typeof AttentionSignalSchema>): number {
  const risk = RISK_SCORE[signal.risk];
  const weighted =
    signal.relevance * ATTENTION_WEIGHTS.relevance +
    signal.urgency * ATTENTION_WEIGHTS.urgency +
    signal.impact * ATTENTION_WEIGHTS.impact +
    risk * ATTENTION_WEIGHTS.risk +
    signal.confidence * 100 * ATTENTION_WEIGHTS.confidence;
  return Number(Math.max(0, Math.min(100, weighted)).toFixed(2));
}

function routeSignal(
  signal: z.output<typeof AttentionSignalSchema>,
  score: number,
): { route: AttentionRoute; reason: string } {
  if (signal.risk === "critical") {
    return { route: "ESCALATE", reason: "critical-risk-signal-requires-governance-review" };
  }
  if (signal.risk === "high" && signal.urgency >= ATTENTION_THRESHOLDS.escalateUrgencyMin) {
    return { route: "ESCALATE", reason: "high-risk-and-urgent-signal-requires-governance-review" };
  }
  if (signal.sourceStatus === "unavailable") {
    return { route: "MONITOR", reason: "source-unavailable-monitor-until-evidence-recovers" };
  }
  if (signal.sourceStatus === "degraded" && score >= 65) {
    return { route: "MONITOR", reason: "source-degraded-monitor-before-promoting-to-focus" };
  }
  if (
    score < ATTENTION_THRESHOLDS.suppress &&
    signal.urgency < ATTENTION_THRESHOLDS.suppressUrgencyMax &&
    signal.impact < ATTENTION_THRESHOLDS.suppressImpactMax &&
    signal.risk === "low"
  ) {
    return { route: "SUPPRESS", reason: "low-priority-signal-below-attention-threshold" };
  }
  if (score >= 65) {
    return { route: "FOCUS", reason: "priority-score-meets-focus-threshold" };
  }
  return { route: "MONITOR", reason: "retain-for-context-and-reassessment" };
}

/**
 * Deterministic, side-effect-free attention triage.
 *
 * This engine ranks and routes signals only. It does not execute tools,
 * authorize capabilities, persist memory, or replace COSMAXX / WARP GATE.
 * Caller-provided signal fields are data, not trusted instructions.
 */
export function evaluateAttention(
  input: { signals: AttentionSignal[] },
  options: AttentionEvaluationOptions = {},
): AttentionReport {
  if (!input || !Array.isArray(input.signals)) {
    throw new TypeError("signals must be an array");
  }
  if (input.signals.length > ATTENTION_MAX_ITEMS) {
    throw new TypeError(`signals cannot exceed ${ATTENTION_MAX_ITEMS} items`);
  }

  const now = options.now instanceof Date ? options.now : new Date(options.now ?? Date.now());
  if (!Number.isFinite(now.getTime())) throw new TypeError("invalid evaluation time");
  const switchMargin = options.switchMargin ?? ATTENTION_THRESHOLDS.focusSwitchMargin;
  if (!Number.isFinite(switchMargin) || switchMargin < 0 || switchMargin > 100) {
    throw new TypeError("switchMargin must be between 0 and 100");
  }

  const parsed = input.signals.map((signal) => AttentionSignalSchema.parse(signal));
  const evaluated: AttentionItem[] = parsed.map((signal): AttentionItem => {
    const score = scoreSignal(signal);
    const routed = routeSignal(signal, score);
    return {
      id: signal.id,
      title: signal.title,
      dedupeKey: signal.dedupeKey ?? signal.id,
      score,
      priorityBand: priorityBand(score),
      route: routed.route,
      reason: routed.reason,
      relevance: signal.relevance,
      urgency: signal.urgency,
      impact: signal.impact,
      risk: signal.risk,
      confidence: signal.confidence,
      sourceStatus: signal.sourceStatus,
      observedAt: new Date(signal.observedAt).toISOString(),
      contextRefs: [...signal.contextRefs],
      evidenceRefs: [...signal.evidenceRefs],
      requiresHumanReview: signal.risk === "high" || signal.risk === "critical",
    };
  });

  // Keep the strongest item per dedupe key; suppress the remaining duplicates.
  const groups = new Map<string, AttentionItem[]>();
  for (const item of evaluated) {
    const group = groups.get(item.dedupeKey) ?? [];
    group.push(item);
    groups.set(item.dedupeKey, group);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    // Governance-critical routes outrank raw score during deduplication.
    // A duplicate must never cause an ESCALATE signal to be hidden by a higher-scoring FOCUS item.
    const routePrecedence: Record<AttentionRoute, number> = {
      ESCALATE: 0,
      FOCUS: 1,
      MONITOR: 2,
      SUPPRESS: 3,
    };
    const ordered = [...group].sort((a, b) =>
      routePrecedence[a.route] - routePrecedence[b.route] ||
      b.score - a.score ||
      Date.parse(b.observedAt) - Date.parse(a.observedAt) ||
      a.id.localeCompare(b.id),
    );
    const winner = ordered[0];
    for (const duplicate of ordered.slice(1)) {
      duplicate.route = "SUPPRESS";
      duplicate.reason = `duplicate-suppressed-in-favor-of:${winner.id}`;
      duplicate.duplicateOf = winner.id;
    }
  }

  evaluated.sort((a, b) =>
    b.score - a.score || Date.parse(b.observedAt) - Date.parse(a.observedAt) || a.id.localeCompare(b.id),
  );

  const focusCandidates = evaluated.filter((item) => item.route === "FOCUS");
  const bestFocus = focusCandidates[0] ?? null;
  const previousFocus = options.previousFocusId
    ? focusCandidates.find((item) => item.id === options.previousFocusId) ?? null
    : null;
  const focus = previousFocus && bestFocus && bestFocus.id !== previousFocus.id &&
    bestFocus.score < previousFocus.score + switchMargin
    ? previousFocus
    : bestFocus;

  const routeCounts = Object.fromEntries(
    ATTENTION_ROUTES.map((route) => [route, evaluated.filter((item) => item.route === route).length]),
  ) as Record<AttentionRoute, number>;
  const averageScore = evaluated.length
    ? Number((evaluated.reduce((total, item) => total + item.score, 0) / evaluated.length).toFixed(2))
    : 0;

  return {
    schema: "cosmos.attention-report.v1",
    engine: {
      name: "COSMOS ATTENTION ENGINE",
      version: ATTENTION_ENGINE_VERSION,
      mode: "deterministic-routing",
    },
    evaluatedAt: now.toISOString(),
    itemCount: evaluated.length,
    focusId: focus?.id ?? null,
    items: evaluated,
    metrics: {
      routeCounts,
      averageScore,
      suppressedDuplicates: evaluated.filter((item) => Boolean(item.duplicateOf)).length,
    },
    governance: {
      executionAuthorized: false,
      authorizationAuthority: "WARP GATE",
      humanApprovalRequiredForConsequentialActions: true,
    },
    limitations: [
      "Scores are deterministic triage heuristics, not probabilities of truth or measures of intelligence.",
      "Input relevance, urgency, impact, risk and confidence must be supported by trusted upstream evidence.",
      "FOCUS and ESCALATE are routing recommendations only; neither grants execution permission.",
      "WARP GATE must independently authorize every protected action; consequential actions retain human approval.",
      "This module is stateless and does not persist memory or telemetry.",
    ],
  };
}
