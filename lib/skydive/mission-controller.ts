import type {
  AuthorizationDecision,
  AuthorizationVerifier,
  MissionEvidence,
  MissionRecord,
  MissionRequest,
  MissionStatus,
  ScopeFinding,
  ScopeFindingInput,
  TransitionContext,
} from "./types";

const TERMINAL: readonly MissionStatus[] = ["rejected", "closed"];

const ALLOWED: Record<MissionStatus, readonly MissionStatus[]> = {
  intake: ["perceiving", "rejected"],
  perceiving: ["interpreting", "rejected"],
  interpreting: ["planning", "rejected"],
  planning: ["awaiting_authorization", "rejected"],
  awaiting_authorization: ["authorized", "rejected"],
  authorized: ["executing", "rejected"],
  executing: ["observing", "recovering", "escalated"],
  observing: ["verifying", "recovering", "escalated"],
  verifying: ["closed", "recovering", "escalated"],
  recovering: ["executing", "escalated", "closed"],
  escalated: ["closed"],
  rejected: [],
  closed: [],
};

function timestamp(value?: string): string {
  return value ?? new Date().toISOString();
}

function assertText(value: string, label: string): void {
  if (!value.trim()) throw new Error(`${label} must not be empty`);
}

function transition(
  mission: MissionRecord,
  next: MissionStatus,
  context: TransitionContext,
  allowAuthorizationTransition = false,
): MissionRecord {
  if (next === "authorized" && !allowAuthorizationTransition) {
    throw new Error("Authorization transition is reserved for a WARP GATE decision");
  }
  if (TERMINAL.includes(mission.status)) {
    throw new Error(`Mission is terminal: ${mission.status}`);
  }
  if (!ALLOWED[mission.status].includes(next)) {
    throw new Error(`Invalid mission transition: ${mission.status} -> ${next}`);
  }
  const at = timestamp(context.at);
  return {
    ...mission,
    status: next,
    updatedAt: at,
    events: [...mission.events, {
      at,
      from: mission.status,
      to: next,
      actor: context.actor,
      reason: context.reason,
    }],
  };
}

export function createMission(request: MissionRequest): MissionRecord {
  assertText(request.id, "Mission id");
  assertText(request.objective, "Mission objective");
  assertText(request.requestedBy, "Requester");
  assertText(request.scope.objective, "Scope objective");
  if (!Number.isInteger(request.scope.maxSteps) || request.scope.maxSteps < 1) {
    throw new Error("Scope maxSteps must be a positive integer");
  }
  if (request.scope.allowedTargets.some((target) => request.scope.excludedTargets.includes(target))) {
    throw new Error("A target cannot be both allowed and excluded");
  }
  const at = timestamp(request.createdAt);
  return {
    id: request.id,
    objective: request.objective,
    requestedBy: request.requestedBy,
    scope: request.scope,
    status: "intake",
    createdAt: at,
    updatedAt: at,
    evidence: [],
    scopeFindings: [],
    events: [],
  };
}

export function advanceMission(
  mission: MissionRecord,
  next: MissionStatus,
  context: TransitionContext,
): MissionRecord {
  return transition(mission, next, context);
}

/**
 * WARP GATE decision is an input from the authoritative policy service.
 * This function records the decision; it does not manufacture authorization.
 */
export function recordAuthorization(
  mission: MissionRecord,
  decision: AuthorizationDecision,
  verifier: AuthorizationVerifier,
  context: TransitionContext,
): MissionRecord {
  if (mission.status !== "awaiting_authorization") {
    throw new Error("Authorization can only be recorded while awaiting authorization");
  }
  if (decision.missionId !== mission.id) {
    throw new Error("Authorization mission id does not match");
  }
  assertText(decision.decisionId, "Authorization decision id");
  assertText(decision.decidedBy, "Authorization decision actor");
  assertText(decision.issuer, "Authorization issuer");
  assertText(decision.audience, "Authorization audience");
  assertText(decision.nonce, "Authorization nonce");
  assertText(decision.signature, "Authorization signature");
  if (!verifier.verify(decision)) {
    throw new Error("Authorization rejected: WARP GATE signature verification failed");
  }
  if (!decision.approved) {
    const rejected = transition(mission, "rejected", {
      ...context,
      reason: decision.reason || "WARP GATE denied the mission",
    });
    return { ...rejected, authorization: decision, outcome: "rejected", closureSummary: decision.reason };
  }
  if (decision.permittedActions.length === 0) {
    throw new Error("Approved authorization must enumerate permitted actions");
  }
  const decidedAt = Date.parse(decision.decidedAt);
  const expiresAt = Date.parse(decision.expiresAt);
  const recordedAt = Date.parse(timestamp(context.at));
  if (![decidedAt, expiresAt, recordedAt].every(Number.isFinite) || expiresAt <= recordedAt || decidedAt > recordedAt) {
    throw new Error("Authorization timestamps are invalid, expired, or issued in the future");
  }
  const authorized = transition(mission, "authorized", context, true);
  return { ...authorized, authorization: decision };
}

export function startExecution(
  mission: MissionRecord,
  context: TransitionContext,
): MissionRecord {
  if (!mission.authorization?.approved) {
    throw new Error("Execution blocked: no approved WARP GATE decision");
  }
  const expiresAt = Date.parse(mission.authorization.expiresAt);
  const executionAt = Date.parse(timestamp(context.at));
  if (!Number.isFinite(expiresAt) || !Number.isFinite(executionAt) || expiresAt <= executionAt) {
    throw new Error("Execution blocked: WARP GATE authorization expired or invalid");
  }
  return transition(mission, "executing", context);
}

export function addEvidence(
  mission: MissionRecord,
  evidence: MissionEvidence,
): MissionRecord {
  if (TERMINAL.includes(mission.status)) throw new Error("Cannot add evidence to a terminal mission");
  if (evidence.missionId !== mission.id) throw new Error("Evidence mission id does not match");
  assertText(evidence.id, "Evidence id");
  assertText(evidence.description, "Evidence description");
  return {
    ...mission,
    updatedAt: evidence.observedAt,
    evidence: [...mission.evidence, evidence],
  };
}

/**
 * Out-of-scope discoveries are closed within the current mission boundary.
 * They are never silently added to the execution plan.
 */
export function closeScopeFinding(
  mission: MissionRecord,
  input: ScopeFindingInput,
  at = new Date().toISOString(),
): MissionRecord {
  if (TERMINAL.includes(mission.status)) throw new Error("Cannot add scope findings to a terminal mission");
  assertText(input.description, "Scope finding description");
  assertText(input.closureReason, "Scope closure reason");

  const finding: ScopeFinding = {
    ...input,
    missionId: mission.id,
    discoveredAt: at,
    closureStatus: input.disposition === "reject"
      ? "rejected"
      : input.disposition === "delegate"
        ? "delegated"
        : "closed_out_of_scope",
  };

  const evidence: MissionEvidence = {
    id: `scope-${input.id}`,
    missionId: mission.id,
    kind: "scope",
    description: `Out-of-scope item ${input.disposition}: ${input.description}. Closure: ${input.closureReason}`,
    observedAt: at,
    source: "SKYDIVE_SCOPE_GUARD",
    metadata: { disposition: input.disposition, closureStatus: finding.closureStatus },
  };

  return {
    ...mission,
    updatedAt: at,
    scopeFindings: [...mission.scopeFindings, finding],
    evidence: [...mission.evidence, evidence],
  };
}

export function completeObservation(
  mission: MissionRecord,
  context: TransitionContext,
): MissionRecord {
  return transition(mission, "observing", context);
}

export function beginVerification(
  mission: MissionRecord,
  context: TransitionContext,
): MissionRecord {
  return transition(mission, "verifying", context);
}

export function closeMission(
  mission: MissionRecord,
  outcome: "success" | "failed" | "cancelled",
  summary: string,
  context: TransitionContext,
): MissionRecord {
  assertText(summary, "Closure summary");
  if (outcome === "success") {
    if (mission.status !== "verifying") {
      throw new Error("Successful closure requires the verifying state");
    }
    if (!mission.evidence.some((item) => item.kind === "verification")) {
      throw new Error("Successful closure requires verification evidence");
    }
  }
  if (mission.status === "escalated" && outcome === "success") {
    throw new Error("Escalated missions cannot close as successful");
  }
  const closed = transition(mission, "closed", context);
  return { ...closed, outcome, closureSummary: summary };
}

export function escalateMission(
  mission: MissionRecord,
  reason: string,
  context: TransitionContext,
): MissionRecord {
  assertText(reason, "Escalation reason");
  const escalated = transition(mission, "escalated", { ...context, reason });
  return {
    ...escalated,
    evidence: [...escalated.evidence, {
      id: `escalation-${escalated.events.length}`,
      missionId: mission.id,
      kind: "recovery",
      description: reason,
      observedAt: escalated.updatedAt,
      source: "SKYDIVE_RECOVERY",
    }],
  };
}

export function getAllowedTransitions(status: MissionStatus): readonly MissionStatus[] {
  return ALLOWED[status];
}
