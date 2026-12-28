import type { EngineEvidenceReference } from "./engine-registry";
import type { EngineQualification } from "./qualification";

export type IntegrationStage =
  | "adapter_preparation"
  | "compatibility"
  | "shadow_execution"
  | "rollback_validation";

export type StageEvidence = {
  stage: IntegrationStage;
  passed: boolean;
  evidence_refs: EngineEvidenceReference[];
  notes?: string;
};

export type GovernedIntegrationRequest = {
  engine_id: string;
  qualification: EngineQualification;
  stages: StageEvidence[];
  target_environment: "isolated-shadow" | "production";
  human_approval_ref?: string;
};

export type IntegrationReadiness = {
  engine_id: string;
  status: "BLOCKED" | "INCOMPLETE" | "READY_FOR_WARP_GATE";
  completed_stages: IntegrationStage[];
  missing_stages: IntegrationStage[];
  blockers: string[];
  evidence_refs: EngineEvidenceReference[];
  warp_gate_request?: {
    subject: string;
    action: "engine.integration.authorize";
    evidence_refs: EngineEvidenceReference[];
    approval_ref?: string;
  };
  activation_allowed: false;
};

const REQUIRED_STAGES: readonly IntegrationStage[] = [
  "adapter_preparation",
  "compatibility",
  "shadow_execution",
  "rollback_validation",
];

function validEvidence(refs: EngineEvidenceReference[]): boolean {
  return Array.isArray(refs) && refs.length > 0 && refs.every((ref) =>
    Boolean(ref) && typeof ref.id === "string" && ref.id.trim().length > 0 &&
    typeof ref.source === "string" && ref.source.trim().length > 0 &&
    (ref.digest === undefined || (typeof ref.digest === "string" && ref.digest.trim().length > 0)),
  );
}

/**
 * Phase 03 is an evidence evaluator and WARP GATE handoff builder.
 * It does not prepare adapters, execute code, mutate the registry, authorize,
 * activate, persist, or deploy anything.
 */
export class CosmaxxIntegrationReadiness {
  evaluate(request: GovernedIntegrationRequest): IntegrationReadiness {
    const blockers: string[] = [];
    const stages = Array.isArray(request?.stages) ? request.stages : [];
    const byStage = new Map<IntegrationStage, StageEvidence[]>();

    for (const stage of stages) {
      if (!stage || !REQUIRED_STAGES.includes(stage.stage)) {
        blockers.push("Unknown or malformed integration stage supplied.");
        continue;
      }
      byStage.set(stage.stage, [...(byStage.get(stage.stage) ?? []), stage]);
    }

    if (request?.qualification?.engine_id !== request?.engine_id) {
      blockers.push("Qualification identity does not match the integration target.");
    }
    if (request?.qualification?.status !== "GREEN") {
      blockers.push("Phase 02 qualification must be GREEN before integration readiness.");
    }
    const requiredGates = [
      "manifest_valid", "identity_unique", "capabilities_unique",
      "dependencies_resolved", "dependency_graph_acyclic", "evidence_present",
    ] as const;
    const qualificationGates = request?.qualification?.gates;
    if (!qualificationGates || requiredGates.some((gate) => qualificationGates[gate] !== true)) {
      blockers.push("All mandatory Phase 02 qualification gates must pass.");
    }
    if (request?.target_environment !== "isolated-shadow") {
      blockers.push("Production and unspecified environments are prohibited in Phase 03.");
    }

    const completed: IntegrationStage[] = [];
    const missing: IntegrationStage[] = [];
    const evidence: EngineEvidenceReference[] = [];

    for (const required of REQUIRED_STAGES) {
      const entries = byStage.get(required) ?? [];
      if (entries.length !== 1) {
        missing.push(required);
        blockers.push(entries.length === 0
          ? `Required stage is missing: ${required}.`
          : `Stage must have exactly one authoritative result: ${required}.`);
        continue;
      }
      const entry = entries[0];
      if (!entry.passed || !validEvidence(entry.evidence_refs)) {
        missing.push(required);
        blockers.push(`Stage ${required} is not passed with valid evidence.`);
        continue;
      }
      completed.push(required);
      evidence.push(...entry.evidence_refs);
    }

    const evidenceIds = evidence.map((ref) => ref.id);
    const evidenceIdentityCollision = new Set(evidenceIds).size !== evidenceIds.length;
    if (evidenceIdentityCollision) {
      blockers.push("Evidence reference identity collision detected.");
    }
    const uniqueEvidence = evidenceIdentityCollision
      ? evidence
      : [...new Map(evidence.map((ref) => [ref.id, ref])).values()];

    const blocked = blockers.some((item) =>
      item.includes("qualification") || item.includes("identity") ||
      item.includes("Production") || item.includes("Unknown") ||
      item.includes("authoritative") || item.includes("collision"),
    );
    const ready = blockers.length === 0 && missing.length === 0;
    const status = blocked ? "BLOCKED" : ready ? "READY_FOR_WARP_GATE" : "INCOMPLETE";

    return {
      engine_id: request?.engine_id ?? "",
      status,
      completed_stages: completed,
      missing_stages: missing,
      blockers,
      evidence_refs: uniqueEvidence,
      ...(ready ? {
        warp_gate_request: {
          subject: request.engine_id,
          action: "engine.integration.authorize" as const,
          evidence_refs: uniqueEvidence,
          ...(request.human_approval_ref?.trim()
            ? { approval_ref: request.human_approval_ref.trim() }
            : {}),
        },
      } : {}),
      activation_allowed: false,
    };
  }
}
