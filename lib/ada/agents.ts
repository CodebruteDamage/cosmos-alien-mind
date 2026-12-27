import type { AdaAgentDefinition, AdaAgentRole } from "./types";

/**
 * Declarative capability registry only.
 * These entries do not create autonomous workers or grant tool permissions.
 */
export const ADA_AGENT_REGISTRY: readonly AdaAgentDefinition[] = [
  {
    id: "discovery",
    name: "Discovery",
    purpose: "Gather sources, extract claims, and distinguish evidence from inference.",
    allowedCapabilities: ["research", "source_review", "evidence_mapping"],
  },
  {
    id: "architect",
    name: "Architect",
    purpose: "Decompose objectives and propose interfaces, dependencies, and designs.",
    allowedCapabilities: ["planning", "architecture", "dependency_analysis"],
  },
  {
    id: "engineer",
    name: "Engineer",
    purpose: "Prepare implementation changes for an explicitly authorized workspace.",
    allowedCapabilities: ["code_generation", "code_review", "debugging"],
  },
  {
    id: "experimenter",
    name: "Experimenter",
    purpose: "Design bounded experiments and report reproducible observations.",
    allowedCapabilities: ["test_design", "sandbox_experiment", "benchmarking"],
  },
  {
    id: "evaluator",
    name: "Evaluator",
    purpose: "Independently assess outputs against explicit acceptance criteria.",
    allowedCapabilities: ["verification", "regression_review", "quality_assessment"],
  },
  {
    id: "memory",
    name: "Memory",
    purpose: "Prepare candidate knowledge and skills for review before persistence.",
    allowedCapabilities: ["knowledge_structuring", "skill_proposal", "provenance_tracking"],
  },
] as const;

export function getAdaAgent(role: AdaAgentRole): AdaAgentDefinition | undefined {
  return ADA_AGENT_REGISTRY.find((agent) => agent.id === role);
}
