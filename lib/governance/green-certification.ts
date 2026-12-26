export const CUGC_VERSION = "1.0" as const;

export const INPUT_DIMENSIONS = [
  "clarity",
  "relevance",
  "evidence",
  "feasibility",
  "governance",
  "value",
] as const;

export type InputDimension = (typeof INPUT_DIMENSIONS)[number];
export type InputScores = Record<InputDimension, number>;
export type BlockClass =
  | "scope"
  | "evidence"
  | "validation"
  | "authorization";
export type BlockStatus = "OPEN" | "RELEASED";

export type InputAssessment = {
  scores: InputScores;
  evidenceRefs: string[];
  governanceAcceptable: boolean;
  scopeDefined: boolean;
};

export type InputAssessmentResult =
  | {
      status: "GREY";
      score: number | null;
      reasons: string[];
      refinementRequired: true;
    }
  | {
      status: "AMBER";
      score: number;
      reasons: string[];
      refinementRequired: true;
    }
  | {
      status: "RED";
      score: number;
      reasons: string[];
      refinementRequired: true;
    }
  | {
      status: "READY";
      score: number;
      reasons: [];
      refinementRequired: false;
    };

export type ImplementationAssessment = {
  scopeId: string;
  scopeComplete: boolean;
  acceptanceCriteria: Array<{ id: string; met: boolean }>;
  evidenceRefs: string[];
};

export type ImplementationResult =
  | {
      status: "AMBER";
      certificate: null;
      reasons: string[];
    }
  | {
      status: "GREEN";
      certificate: {
        standard: typeof CUGC_VERSION;
        scopeId: string;
        status: "IMPLEMENTATION_GREEN";
        evidenceRefs: string[];
        acceptanceCriteria: string[];
      };
      reasons: [];
    };

export type LifecycleControls = {
  validation: "PENDING" | "PASS" | "FAIL";
  authorization: "NOT_REQUESTED" | "PENDING" | "GRANTED" | "DENIED";
};

export type ProgressionResult = {
  implementation: "AMBER" | "GREEN";
  validation: LifecycleControls["validation"];
  authorization: LifecycleControls["authorization"];
  permittedNextStage: "REFINE" | "IMPLEMENT" | "VALIDATE" | "REQUEST_AUTHORIZATION" | "AUTHORIZED_ACTION";
  blocked: boolean;
  reasons: string[];
};

export type BlockRecord = {
  id: string;
  kind: BlockClass;
  condition: string;
  owner: string;
  releaseCriteria: string[];
  evidenceRefs: string[];
  status: BlockStatus;
};

const SCORE_THRESHOLD = 4;
const DIMENSION_FLOOR = 3;

function isNonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function uniqueNonEmpty(values: unknown): values is string[] {
  return Array.isArray(values) &&
    values.length > 0 &&
    values.every(isNonEmpty) &&
    new Set(values.map((value) => value.trim())).size === values.length;
}

function validScores(scores: InputScores): boolean {
  return INPUT_DIMENSIONS.every((dimension) =>
    Number.isFinite(scores[dimension]) &&
    scores[dimension] >= 0 &&
    scores[dimension] <= 5
  );
}

/**
 * Scores proposal quality, not implementation completion.
 * Governance failure is a hard stop and cannot be averaged away.
 */
export function assessInput(input: InputAssessment): InputAssessmentResult {
  if (!input || !validScores(input.scores)) {
    return {
      status: "GREY",
      score: null,
      reasons: ["All six input dimensions require numeric scores from 0 to 5."],
      refinementRequired: true,
    };
  }

  const score = Number(
    (INPUT_DIMENSIONS.reduce((sum, key) => sum + input.scores[key], 0) /
      INPUT_DIMENSIONS.length).toFixed(2),
  );
  const reasons: string[] = [];

  if (!input.governanceAcceptable) {
    return {
      status: "RED",
      score,
      reasons: ["Mandatory governance or safety condition failed."],
      refinementRequired: true,
    };
  }
  if (!input.scopeDefined) reasons.push("Objective and scope boundary are not defined.");
  if (!uniqueNonEmpty(input.evidenceRefs)) reasons.push("Evidence references are missing or invalid.");
  if (INPUT_DIMENSIONS.some((key) => input.scores[key] < DIMENSION_FLOOR)) {
    reasons.push(`Every input dimension must score at least ${DIMENSION_FLOOR}/5.`);
  }
  if (score < SCORE_THRESHOLD) {
    reasons.push(`Average input score must reach ${SCORE_THRESHOLD}/5.`);
  }

  return reasons.length
    ? { status: "AMBER", score, reasons, refinementRequired: true }
    : { status: "READY", score, reasons: [], refinementRequired: false };
}

/**
 * Implementation GREEN is scope-bound. It does not imply validation,
 * security certification, production readiness, or execution authorization.
 */
export function certifyImplementation(
  input: ImplementationAssessment,
): ImplementationResult {
  const reasons: string[] = [];
  if (!isNonEmpty(input?.scopeId)) reasons.push("A stable approved scope ID is required.");
  if (input?.scopeComplete !== true) reasons.push("Approved implementation scope is incomplete.");
  if (!Array.isArray(input?.acceptanceCriteria) || input.acceptanceCriteria.length === 0) {
    reasons.push("At least one acceptance criterion is required.");
  } else {
    const ids = input.acceptanceCriteria.map((criterion) => criterion?.id);
    if (ids.some((id) => !isNonEmpty(id)) || new Set(ids).size !== ids.length) {
      reasons.push("Acceptance criteria must have unique, non-empty IDs.");
    }
    if (input.acceptanceCriteria.some((criterion) => criterion?.met !== true)) {
      reasons.push("One or more mandatory acceptance criteria remain unmet.");
    }
  }
  if (!uniqueNonEmpty(input?.evidenceRefs)) {
    reasons.push("Traceable implementation evidence is required.");
  }

  if (reasons.length) return { status: "AMBER", certificate: null, reasons };

  return {
    status: "GREEN",
    certificate: {
      standard: CUGC_VERSION,
      scopeId: input.scopeId,
      status: "IMPLEMENTATION_GREEN",
      evidenceRefs: [...input.evidenceRefs],
      acceptanceCriteria: input.acceptanceCriteria.map((criterion) => criterion.id),
    },
    reasons: [],
  };
}

/**
 * Enforces lifecycle separation. A GREEN implementation may proceed to
 * validation while validation or authorization remain pending. Protected
 * actions require both successful validation and granted authorization.
 */
export function evaluateProgression(
  implementation: ImplementationResult["status"],
  controls: LifecycleControls,
): ProgressionResult {
  const reasons: string[] = [];
  if (implementation !== "GREEN") {
    return {
      implementation,
      ...controls,
      permittedNextStage: "IMPLEMENT",
      blocked: true,
      reasons: ["Implementation GREEN has not been achieved."],
    };
  }
  if (controls.validation === "FAIL") {
    return {
      implementation,
      ...controls,
      permittedNextStage: "VALIDATE",
      blocked: true,
      reasons: ["Mandatory validation failed; remediate and repeat validation."],
    };
  }
  if (controls.validation !== "PASS") {
    return {
      implementation,
      ...controls,
      permittedNextStage: "VALIDATE",
      blocked: false,
      reasons: ["Implementation is GREEN; independent validation remains pending."],
    };
  }
  if (controls.authorization === "DENIED") {
    return {
      implementation,
      ...controls,
      permittedNextStage: "REQUEST_AUTHORIZATION",
      blocked: true,
      reasons: ["Authorization was denied; protected execution is blocked."],
    };
  }
  if (controls.authorization !== "GRANTED") {
    return {
      implementation,
      ...controls,
      permittedNextStage: "REQUEST_AUTHORIZATION",
      blocked: false,
      reasons: ["Validation passed; protected execution still requires authorization."],
    };
  }
  return {
    implementation,
    ...controls,
    permittedNextStage: "AUTHORIZED_ACTION",
    blocked: false,
    reasons: [],
  };
}

/** A block is released only when every defined release criterion has evidence. */
export function releaseBlock(
  block: BlockRecord,
  completedCriteria: string[],
  releaseEvidenceRefs: string[],
): BlockRecord {
  if (!isNonEmpty(block?.id) || !isNonEmpty(block?.condition) ||
      !isNonEmpty(block?.owner) || !uniqueNonEmpty(block?.releaseCriteria)) {
    throw new Error("Block record is incomplete; it cannot be released.");
  }
  const criteriaMet = block.releaseCriteria.every((criterion) =>
    completedCriteria.includes(criterion)
  );
  if (!criteriaMet || !uniqueNonEmpty(releaseEvidenceRefs)) {
    throw new Error("Block remains OPEN until all release criteria and evidence are present.");
  }
  return { ...block, evidenceRefs: [...releaseEvidenceRefs], status: "RELEASED" };
}
