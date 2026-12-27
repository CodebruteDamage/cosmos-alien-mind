export const COSMAXX_ENGINE_CONTRACT_VERSION = "1.0" as const;

export const ENGINE_LIFECYCLE_STATES = [
  "DISCOVERED",
  "QUALIFIED",
  "REGISTERED",
  "ACTIVE",
  "SUSPENDED",
  "RETIRED",
] as const;

export type EngineLifecycleState = (typeof ENGINE_LIFECYCLE_STATES)[number];

export type EngineManifest = {
  engine_id: string;
  name: string;
  version: string;
  contract_version: typeof COSMAXX_ENGINE_CONTRACT_VERSION;
  capabilities: string[];
  dependencies: string[];
  description: string;
};

export type EngineEvidenceReference = {
  id: string;
  source: string;
  digest?: string;
};

export type EngineAuthorizationRequest = {
  subject: string;
  action: string;
  evidence_refs: EngineEvidenceReference[];
  approval_ref?: string;
};

export type EngineAuthorizationDecision = {
  allowed: boolean;
  decision_id: string;
  policy_version: string;
  reason?: string;
};

/**
 * This port must be backed by the canonical WARP GATE integration.
 * A local allow-all implementation is forbidden outside isolated tests.
 */
export interface EngineLifecycleAuthorization {
  authorize(request: EngineAuthorizationRequest): Promise<EngineAuthorizationDecision>;
}

export type RegisteredEngine = {
  manifest: EngineManifest;
  state: EngineLifecycleState;
  registered_at: string;
  updated_at: string;
  last_decision_id?: string;
};

export type RegistrationAssessment = {
  accepted: boolean;
  errors: string[];
};

export type LifecycleTransitionResult = {
  accepted: boolean;
  engine?: RegisteredEngine;
  decision?: EngineAuthorizationDecision;
  errors: string[];
};

const ENGINE_ID_PATTERN = /^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/;
const SEMVER_PATTERN = /^\\d+\\.\\d+\\.\\d+(?:-[0-9A-Za-z.-]+)?(?:\\+[0-9A-Za-z.-]+)?$/;

const ALLOWED_TRANSITIONS: Record<EngineLifecycleState, readonly EngineLifecycleState[]> = {
  DISCOVERED: ["QUALIFIED", "RETIRED"],
  QUALIFIED: ["DISCOVERED", "REGISTERED", "RETIRED"],
  REGISTERED: ["ACTIVE", "SUSPENDED", "RETIRED"],
  ACTIVE: ["SUSPENDED", "RETIRED"],
  SUSPENDED: ["ACTIVE", "REGISTERED", "RETIRED"],
  RETIRED: [],
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validateEvidence(value: EngineEvidenceReference[]): string[] {
  if (!Array.isArray(value) || value.length === 0) return ["At least one evidence reference is required."];
  const errors: string[] = [];
  value.forEach((entry, index) => {
    if (!entry || !isNonEmptyString(entry.id) || !isNonEmptyString(entry.source)) {
      errors.push(`evidence_refs[${index}] requires non-empty id and source strings.`);
    } else if (entry.digest !== undefined && !isNonEmptyString(entry.digest)) {
      errors.push(`evidence_refs[${index}].digest must be non-empty when supplied.`);
    }
  });
  return errors;
}

function validateManifest(manifest: EngineManifest): string[] {
  if (!manifest || typeof manifest !== "object" || Array.isArray(manifest)) {
    return ["Engine manifest must be an object."];
  }
  const errors: string[] = [];
  if (!isNonEmptyString(manifest.engine_id) || !ENGINE_ID_PATTERN.test(manifest.engine_id)) {
    errors.push("engine_id must be a lowercase stable identifier.");
  }
  if (!isNonEmptyString(manifest.name)) errors.push("name is required.");
  if (!isNonEmptyString(manifest.version) || !SEMVER_PATTERN.test(manifest.version)) {
    errors.push("version must use semantic versioning.");
  }
  if (manifest.contract_version !== COSMAXX_ENGINE_CONTRACT_VERSION) {
    errors.push("Unsupported Engine contract version.");
  }
  if (!isNonEmptyString(manifest.description)) errors.push("description is required.");
  if (!Array.isArray(manifest.capabilities) || manifest.capabilities.length === 0 ||
      !manifest.capabilities.every(isNonEmptyString)) {
    errors.push("At least one non-empty capability is required.");
  } else if (new Set(manifest.capabilities).size !== manifest.capabilities.length) {
    errors.push("Manifest capabilities must be unique.");
  }
  if (!Array.isArray(manifest.dependencies) ||
      !manifest.dependencies.every((dependency) => isNonEmptyString(dependency))) {
    errors.push("dependencies must be an array of non-empty Engine IDs.");
  } else if (new Set(manifest.dependencies).size !== manifest.dependencies.length) {
    errors.push("Manifest dependencies must be unique.");
  }
  return errors;
}

/**
 * Metadata-only registry. It never imports, initializes, executes, or deploys Engines.
 * Lifecycle changes are authorized by the injected WARP GATE boundary.
 */
export class CosmaxxEngineRegistry {
  private readonly engines = new Map<string, RegisteredEngine>();

  constructor(private readonly authorization: EngineLifecycleAuthorization) {}

  assessRegistration(manifest: EngineManifest): RegistrationAssessment {
    const errors = validateManifest(manifest);
    if (errors.length) return { accepted: false, errors };

    if (this.engines.has(manifest.engine_id)) {
      errors.push(`Engine ID already registered: ${manifest.engine_id}`);
    }

    for (const capability of manifest.capabilities) {
      const owner = [...this.engines.values()].find((entry) =>
        entry.state !== "RETIRED" && entry.manifest.capabilities.includes(capability),
      );
      if (owner) errors.push(`Capability "${capability}" already owned by ${owner.manifest.engine_id}.`);
    }

    for (const dependency of manifest.dependencies) {
      if (dependency === manifest.engine_id) errors.push("An Engine cannot depend on itself.");
    }

    return { accepted: errors.length === 0, errors };
  }

  register(manifest: EngineManifest, evidenceRefs: EngineEvidenceReference[]): RegisteredEngine {
    const assessment = this.assessRegistration(manifest);
    const evidenceErrors = validateEvidence(evidenceRefs);
    const errors = [...assessment.errors, ...evidenceErrors];
    if (errors.length) throw new Error(errors.join(" "));
    const now = new Date().toISOString();
    const entry: RegisteredEngine = {
      manifest: structuredClone(manifest),
      state: "DISCOVERED",
      registered_at: now,
      updated_at: now,
    };
    this.engines.set(manifest.engine_id, entry);
    return structuredClone(entry);
  }

  get(engineId: string): RegisteredEngine | undefined {
    const entry = this.engines.get(engineId);
    return entry ? structuredClone(entry) : undefined;
  }

  list(): RegisteredEngine[] {
    return [...this.engines.values()].map((entry) => structuredClone(entry));
  }

  async transition(
    engineId: string,
    target: EngineLifecycleState,
    evidenceRefs: EngineEvidenceReference[],
    approvalRef?: string,
  ): Promise<LifecycleTransitionResult> {
    const current = this.engines.get(engineId);
    if (!current) return { accepted: false, errors: [`Unknown Engine: ${engineId}`] };

    const evidenceErrors = validateEvidence(evidenceRefs);
    if (evidenceErrors.length) return { accepted: false, errors: evidenceErrors };

    if (!ALLOWED_TRANSITIONS[current.state].includes(target)) {
      return {
        accepted: false,
        errors: [`Invalid lifecycle transition: ${current.state} -> ${target}.`],
      };
    }

    if (target === "ACTIVE" && !isNonEmptyString(approvalRef)) {
      return { accepted: false, errors: ["Activation requires an explicit human approval reference."] };
    }

    let decision: EngineAuthorizationDecision;
    try {
      decision = await this.authorization.authorize({
        subject: engineId,
        action: `engine.lifecycle.${target.toLowerCase()}`,
        evidence_refs: evidenceRefs,
        ...(approvalRef ? { approval_ref: approvalRef } : {}),
      });
    } catch {
      return { accepted: false, errors: ["WARP GATE authorization unavailable; lifecycle change failed closed."] };
    }

    if (!decision || typeof decision.allowed !== "boolean" ||
        !isNonEmptyString(decision.decision_id) || !isNonEmptyString(decision.policy_version)) {
      return { accepted: false, errors: ["WARP GATE returned a malformed authorization decision."] };
    }
    if (!decision.allowed) {
      return { accepted: false, decision, errors: [decision.reason || "WARP GATE denied lifecycle change."] };
    }

    const updated: RegisteredEngine = {
      ...current,
      state: target,
      updated_at: new Date().toISOString(),
      last_decision_id: decision.decision_id,
    };
    this.engines.set(engineId, updated);
    return { accepted: true, engine: structuredClone(updated), decision, errors: [] };
  }
}
