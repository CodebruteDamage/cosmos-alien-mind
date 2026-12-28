import { createHash } from "node:crypto";
import type {
  EngineAuthorizationDecision,
  EngineAuthorizationRequest,
  EngineLifecycleAuthorization,
} from "./engine-registry";

export const COSMAXX_SHADOW_ENVIRONMENT = "isolated-shadow" as const;
const FIXTURE_KEY = "cosmaxx.shadow.fixture";
const BASELINE_VALUE = "baseline:v1";
const MUTATED_VALUE = "shadow-write:v1";

export type ShadowExecutionInput = {
  engine_id: string;
  qualification_evidence_ref: string;
  scope_evidence_ref: string;
};

export type ShadowEvidence = {
  id: string;
  source: string;
  digest: string;
};

export type ShadowExecutionResult = {
  status: "completed" | "blocked" | "failed";
  environment: typeof COSMAXX_SHADOW_ENVIRONMENT;
  engine_id: string;
  execution_performed: boolean;
  rollback_verified: boolean;
  baseline_digest: string;
  mutated_digest?: string;
  restored_digest?: string;
  authorization_decision_id?: string;
  evidence: ShadowEvidence[];
  errors: string[];
};

function digest(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validDecision(value: unknown): value is EngineAuthorizationDecision {
  if (typeof value !== "object" || value === null) return false;
  const decision = value as Record<string, unknown>;
  return typeof decision.allowed === "boolean" &&
    nonEmpty(decision.decision_id) && nonEmpty(decision.policy_version) &&
    (decision.reason === undefined || typeof decision.reason === "string");
}

/**
 * Deterministic in-memory fixture only. No network, filesystem, database,
 * arbitrary adapter loading, registry mutation, or production target exists.
 * The injected authorization port must be backed by canonical WARP GATE
 * outside tests; this runner does not provide an allow-all implementation.
 */
export class CosmaxxShadowExecutionRunner {
  constructor(private readonly authorization: EngineLifecycleAuthorization) {}

  async run(input: ShadowExecutionInput): Promise<ShadowExecutionResult> {
    const engineId = nonEmpty(input?.engine_id) ? input.engine_id : "";
    const baselineDigest = digest(BASELINE_VALUE);
    const errors: string[] = [];

    if (!nonEmpty(engineId) || !nonEmpty(input?.qualification_evidence_ref) ||
        !nonEmpty(input?.scope_evidence_ref)) {
      return this.result("blocked", engineId, false, false, baselineDigest, [], [
        "Engine ID, qualification evidence and scope evidence are required.",
      ]);
    }

    const request: EngineAuthorizationRequest = {
      subject: engineId,
      action: "engine.integration.shadow_execute",
      evidence_refs: [
        { id: input.qualification_evidence_ref, source: "cosmaxx.phase-02.qualification" },
        { id: input.scope_evidence_ref, source: "cosmaxx.authorized-isolated-scope" },
      ],
    };

    let decision: unknown;
    try {
      decision = await this.authorization.authorize(request);
    } catch {
      return this.result("blocked", engineId, false, false, baselineDigest, [], [
        "WARP GATE unavailable; isolated execution denied by fail-closed policy.",
      ]);
    }

    if (!validDecision(decision)) {
      return this.result("blocked", engineId, false, false, baselineDigest, [], [
        "WARP GATE returned a malformed decision; execution denied.",
      ]);
    }
    if (!decision.allowed) {
      return this.result("blocked", engineId, false, false, baselineDigest, [], [
        decision.reason?.trim() || "WARP GATE denied isolated execution.",
      ], decision.decision_id);
    }

    // A private, in-memory fixture is the entire execution surface.
    const fixture = new Map<string, string>([[FIXTURE_KEY, BASELINE_VALUE]]);
    const before = fixture.get(FIXTURE_KEY) ?? "";
    let mutatedDigest: string | undefined;
    let restoredDigest: string | undefined;
    let executionPerformed = false;
    let rollbackVerified = false;

    try {
      fixture.set(FIXTURE_KEY, MUTATED_VALUE);
      executionPerformed = true;
      mutatedDigest = digest(fixture.get(FIXTURE_KEY) ?? "");
      if (fixture.get(FIXTURE_KEY) !== MUTATED_VALUE) {
        errors.push("Isolated fixture write did not produce the expected value.");
      }
    } catch {
      errors.push("Isolated fixture operation failed.");
    } finally {
      fixture.set(FIXTURE_KEY, before);
      restoredDigest = digest(fixture.get(FIXTURE_KEY) ?? "");
      rollbackVerified = fixture.get(FIXTURE_KEY) === BASELINE_VALUE &&
        restoredDigest === baselineDigest;
    }

    if (!rollbackVerified) errors.push("Rollback failed to restore the exact fixture baseline.");

    const evidence: ShadowEvidence[] = [
      { id: "shadow-baseline", source: "in-memory-fixture", digest: baselineDigest },
      ...(mutatedDigest ? [{ id: "shadow-mutation", source: "in-memory-fixture", digest: mutatedDigest }] : []),
      ...(restoredDigest ? [{ id: "shadow-rollback", source: "in-memory-fixture", digest: restoredDigest }] : []),
    ];

    return this.result(
      errors.length === 0 ? "completed" : "failed",
      engineId,
      executionPerformed,
      rollbackVerified,
      baselineDigest,
      evidence,
      errors,
      decision.decision_id,
      mutatedDigest,
      restoredDigest,
    );
  }

  private result(
    status: ShadowExecutionResult["status"],
    engineId: string,
    executionPerformed: boolean,
    rollbackVerified: boolean,
    baselineDigest: string,
    evidence: ShadowEvidence[],
    errors: string[],
    authorizationDecisionId?: string,
    mutatedDigest?: string,
    restoredDigest?: string,
  ): ShadowExecutionResult {
    return {
      status,
      environment: COSMAXX_SHADOW_ENVIRONMENT,
      engine_id: engineId,
      execution_performed: executionPerformed,
      rollback_verified: rollbackVerified,
      baseline_digest: baselineDigest,
      ...(mutatedDigest ? { mutated_digest: mutatedDigest } : {}),
      ...(restoredDigest ? { restored_digest: restoredDigest } : {}),
      ...(authorizationDecisionId ? { authorization_decision_id: authorizationDecisionId } : {}),
      evidence,
      errors,
    };
  }
}
