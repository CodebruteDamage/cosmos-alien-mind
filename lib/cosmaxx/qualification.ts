import {
  CosmaxxEngineRegistry,
  type EngineEvidenceReference,
  type EngineManifest,
  type RegisteredEngine,
} from "./engine-registry";

export type QualificationStatus = "GREEN" | "AMBER" | "RED";

export type EngineCandidate = {
  manifest: EngineManifest;
  evidence_refs: EngineEvidenceReference[];
};

export type EngineQualification = {
  engine_id: string;
  status: QualificationStatus;
  score: number;
  gates: {
    manifest_valid: boolean;
    identity_unique: boolean;
    capabilities_unique: boolean;
    dependencies_resolved: boolean;
    dependency_graph_acyclic: boolean;
    evidence_present: boolean;
  };
  dependency_order: string[];
  blockers: string[];
  warnings: string[];
};

export type DiscoveryBatchResult = {
  discovered: string[];
  duplicate_ids: string[];
  duplicate_capabilities: string[];
  qualifications: EngineQualification[];
  activation_allowed: false;
};

function hasEvidence(candidate: EngineCandidate): boolean {
  return Array.isArray(candidate.evidence_refs) && candidate.evidence_refs.length > 0 &&
    candidate.evidence_refs.every((entry) =>
      Boolean(entry) && typeof entry.id === "string" && entry.id.trim().length > 0 &&
      typeof entry.source === "string" && entry.source.trim().length > 0 &&
      (entry.digest === undefined || (typeof entry.digest === "string" && entry.digest.trim().length > 0)),
    );
}

function findCycles(candidates: Map<string, EngineCandidate>): Set<string> {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const cyclic = new Set<string>();
  const stack: string[] = [];

  const visit = (id: string): void => {
    if (visited.has(id)) return;
    if (visiting.has(id)) {
      const start = stack.indexOf(id);
      for (const member of stack.slice(start)) cyclic.add(member);
      cyclic.add(id);
      return;
    }

    visiting.add(id);
    stack.push(id);
    const candidate = candidates.get(id);
    for (const dependency of candidate?.manifest.dependencies ?? []) {
      if (candidates.has(dependency)) visit(dependency);
    }
    stack.pop();
    visiting.delete(id);
    visited.add(id);
  };

  for (const id of candidates.keys()) visit(id);
  return cyclic;
}

function dependencyOrder(
  candidates: Map<string, EngineCandidate>,
  cyclic: Set<string>,
): string[] {
  const ordered: string[] = [];
  const visited = new Set<string>();
  const visit = (id: string): void => {
    if (visited.has(id) || cyclic.has(id)) return;
    visited.add(id);
    for (const dependency of candidates.get(id)?.manifest.dependencies ?? []) {
      if (candidates.has(dependency)) visit(dependency);
    }
    ordered.push(id);
  };
  for (const id of candidates.keys()) visit(id);
  return ordered;
}

/**
 * Discovery and qualification are metadata-only. This module does not load or execute
 * candidate code, persist records, call WARP GATE, activate Engines, or deploy anything.
 */
export class CosmaxxQualificationEngine {
  constructor(private readonly registry: CosmaxxEngineRegistry) {}

  analyze(candidates: EngineCandidate[]): DiscoveryBatchResult {
    const safeCandidates = Array.isArray(candidates) ? candidates : [];
    const byId = new Map<string, EngineCandidate>();
    const duplicateIds = new Set<string>();
    const capabilityOwners = new Map<string, string>();
    const duplicateCapabilities = new Set<string>();

    for (const candidate of safeCandidates) {
      const id = candidate?.manifest?.engine_id;
      if (typeof id !== "string" || id.trim().length === 0) continue;
      if (byId.has(id) || this.registry.get(id)) duplicateIds.add(id);
      else byId.set(id, candidate);
    }

    for (const [id, candidate] of byId) {
      for (const capability of candidate.manifest.capabilities ?? []) {
        const owner = capabilityOwners.get(capability);
        if (owner && owner !== id) {
          duplicateCapabilities.add(capability);
          duplicateIds.add(id);
          duplicateIds.add(owner);
        } else {
          capabilityOwners.set(capability, id);
        }
      }
    }

    const cycles = findCycles(byId);
    const order = dependencyOrder(byId, cycles);
    const registered = new Map<string, RegisteredEngine>(
      this.registry.list().map((entry) => [entry.manifest.engine_id, entry]),
    );

    const qualifications = [...byId.entries()].map(([id, candidate]): EngineQualification => {
      const manifestErrors = this.registry.assessRegistration(candidate.manifest).errors;
      const manifestValid = manifestErrors.length === 0;
      const identityUnique = !duplicateIds.has(id);
      const capabilitiesUnique = ![...(candidate.manifest.capabilities ?? [])].some((capability) =>
        duplicateCapabilities.has(capability),
      ) && !manifestErrors.some((error) => error.includes("already owned"));
      const dependencies = candidate.manifest.dependencies ?? [];
      const missingDependencies = dependencies.filter((dependency) => {
        const existing = registered.get(dependency);
        const proposed = byId.get(dependency);
        if (proposed) {
          const proposedErrors = this.registry.assessRegistration(proposed.manifest).errors;
          return proposedErrors.length > 0 || duplicateIds.has(dependency) ||
            cycles.has(dependency) || !hasEvidence(proposed);
        }
        return !existing || existing.state === "RETIRED" || existing.state === "SUSPENDED";
      });
      const dependenciesResolved = missingDependencies.length === 0;
      const dependencyGraphAcyclic = !cycles.has(id);
      const evidencePresent = hasEvidence(candidate);
      const blockers: string[] = [];

      if (!manifestValid) blockers.push(...manifestErrors);
      if (!identityUnique) blockers.push("Engine identity is duplicated in the registry or discovery batch.");
      if (!capabilitiesUnique) blockers.push("Capability ownership conflicts with another candidate or registered Engine.");
      if (!dependenciesResolved) blockers.push(`Unresolved dependencies: ${missingDependencies.join(", ")}.`);
      if (!dependencyGraphAcyclic) blockers.push("Candidate dependency graph contains a cycle.");
      if (!evidencePresent) blockers.push("Evidence references are missing or malformed.");

      const gates = {
        manifest_valid: manifestValid,
        identity_unique: identityUnique,
        capabilities_unique: capabilitiesUnique,
        dependencies_resolved: dependenciesResolved,
        dependency_graph_acyclic: dependencyGraphAcyclic,
        evidence_present: evidencePresent,
      };
      const passed = Object.values(gates).filter(Boolean).length;
      const score = Math.round((passed / Object.keys(gates).length) * 100);
      const nonDependencyGateFailed = !manifestValid || !identityUnique ||
        !capabilitiesUnique || !dependencyGraphAcyclic || !evidencePresent;
      const status: QualificationStatus = blockers.length === 0 && score >= 85
        ? "GREEN"
        : nonDependencyGateFailed ? "RED" : "AMBER";

      return {
        engine_id: id,
        status,
        score,
        gates,
        dependency_order: order,
        blockers,
        warnings: status === "GREEN"
          ? ["GREEN means qualification evidence is complete; it does not authorize registration or activation."]
          : [],
      };
    });

    return {
      discovered: [...byId.keys()],
      duplicate_ids: [...duplicateIds].sort(),
      duplicate_capabilities: [...duplicateCapabilities].sort(),
      qualifications,
      activation_allowed: false,
    };
  }
}
