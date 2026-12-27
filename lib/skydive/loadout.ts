import type { MissionScope, MissionStatus } from "./types";

export const SKYDIVE_PHASES: readonly MissionStatus[] = [
  "intake", "perceiving", "interpreting", "planning", "awaiting_authorization",
  "authorized", "executing", "observing", "verifying", "recovering",
  "escalated", "rejected", "closed",
];

export type LoadoutMode = "analysis" | "integration" | "build" | "maintenance";
export type OutOfScopePolicy = "defer" | "reject" | "delegate";

export interface LifecycleLoadout {
  id: string;
  version: string;
  name: string;
  mode: LoadoutMode;
  objective: string;
  scope: MissionScope;
  purification: {
    detectDuplicates: boolean;
    detectConflicts: boolean;
    preserveWorkingComponents: boolean;
    removeUnneededDependencies: boolean;
  };
  reconciliation: {
    requireInterfaceMap: boolean;
    requireDependencyMap: boolean;
    requireOwnershipMap: boolean;
    requireVersionCompatibility: boolean;
  };
  governance: {
    authorizationAuthority: "WARP_GATE";
    requireMissionBoundDecision: true;
    requireExplicitPermittedActions: true;
    productionWritesAllowed: boolean;
  };
  execution: {
    adapterIds: string[];
    maxRetries: number;
    idempotencyRequired: boolean;
  };
  validation: {
    suites: string[];
    requireIndependentVerification: boolean;
    requireRollbackProof: boolean;
  };
  evidence: {
    registry: "VER";
    requiredKinds: Array<"architecture" | "contract" | "test" | "security" | "rollback" | "verification">;
    includeVersionAndTimestamp: true;
  };
  outOfScope: OutOfScopePolicy;
}

export interface LoadoutReadiness {
  ready: boolean;
  errors: string[];
}

/** A configured adapter ID is not proof of registration; supply the discovered host registry. */
export function validateLoadout(
  loadout: LifecycleLoadout,
  registeredAdapterIds: readonly string[] = [],
): LoadoutReadiness {
  const errors: string[] = [];
  const requiredText: Array<[string, string]> = [
    ["id", loadout.id],
    ["version", loadout.version],
    ["name", loadout.name],
    ["objective", loadout.objective],
    ["scope.objective", loadout.scope.objective],
  ];
  for (const [field, value] of requiredText) {
    if (typeof value !== "string" || !value.trim()) errors.push(`${field} must not be empty`);
  }
  if (!Number.isInteger(loadout.scope.maxSteps) || loadout.scope.maxSteps < 1) errors.push("scope.maxSteps must be a positive integer");
  if (loadout.scope.allowedTargets.some((target) => loadout.scope.excludedTargets.includes(target))) errors.push("A target cannot be both allowed and excluded");
  if (loadout.governance.authorizationAuthority !== "WARP_GATE") errors.push("WARP GATE must remain the authorization authority");
  if (loadout.execution.maxRetries < 0 || !Number.isInteger(loadout.execution.maxRetries)) errors.push("execution.maxRetries must be a non-negative integer");
  if (loadout.execution.adapterIds.length === 0) errors.push("At least one registered execution adapter must be specified");
  const missing = loadout.execution.adapterIds.filter((id) => !registeredAdapterIds.includes(id));
  if (missing.length) errors.push(`Unregistered execution adapters: ${missing.join(", ")}`);
  if (loadout.validation.suites.length === 0) errors.push("At least one validation suite must be specified");
  if (loadout.evidence.requiredKinds.length === 0) errors.push("At least one evidence kind must be required");
  if (loadout.governance.productionWritesAllowed && loadout.mode !== "maintenance") errors.push("Production writes are disabled for non-maintenance loadouts");
  return { ready: errors.length === 0, errors };
}

export const MASTER_ANALYZER_LOADOUT: LifecycleLoadout = {
  id: "cosmos.master-analyzer.integration",
  version: "1.1.0",
  name: "Master Analyzer Integration",
  mode: "integration",
  objective: "Integrate the Master Analyzer into existing COSMOS architecture without duplicating registered capabilities.",
  scope: {
    objective: "Isolated integration of analyzer modules, metric registry, and visual evidence/board interfaces.",
    allowedTargets: ["master-analyzer", "metric-registry", "ver-adapter", "vbr-adapter", "mbe-adapter"],
    excludedTargets: ["production", "production-database", "credential-store", "deployment-target"],
    maxSteps: 100,
  },
  purification: { detectDuplicates: true, detectConflicts: true, preserveWorkingComponents: true, removeUnneededDependencies: true },
  reconciliation: { requireInterfaceMap: true, requireDependencyMap: true, requireOwnershipMap: true, requireVersionCompatibility: true },
  governance: { authorizationAuthority: "WARP_GATE", requireMissionBoundDecision: true, requireExplicitPermittedActions: true, productionWritesAllowed: false },
  execution: {
    // Deliberately empty until a real adapter registry is discovered.
    adapterIds: [],
    maxRetries: 2,
    idempotencyRequired: true,
  },
  validation: { suites: ["typecheck", "unit", "contract", "integration", "security", "lifecycle", "rollback"], requireIndependentVerification: true, requireRollbackProof: true },
  evidence: { registry: "VER", requiredKinds: ["architecture", "contract", "test", "security", "rollback", "verification"], includeVersionAndTimestamp: true },
  outOfScope: "defer",
};
