import type { AgentDefinition } from "@/lib/swarm/types";
import type { AdaAgentRole } from "./types";

/**
 * ADA specialist definitions are registered through COSMOS's existing Swarm
 * registry. This module declares the ADA roles; it does not create a second
 * registry or grant runtime permissions.
 */
export const ADA_AGENT_DEFINITIONS: readonly AgentDefinition[] = [
  {
    id: "ada-discovery",
    name: "ADA Discovery",
    version: "0.1.0",
    description: "Gather sources, extract claims, and distinguish evidence from inference.",
    capabilities: ["research", "source_review", "evidence_mapping"],
    status: "active",
  },
  {
    id: "ada-architect",
    name: "ADA Architect",
    version: "0.1.0",
    description: "Decompose objectives and propose interfaces, dependencies, and designs.",
    capabilities: ["planning", "architecture", "dependency_analysis"],
    status: "active",
  },
  {
    id: "ada-engineer",
    name: "ADA Engineer",
    version: "0.1.0",
    description: "Prepare implementation changes for an explicitly authorized workspace.",
    capabilities: ["code_generation", "code_review", "debugging"],
    status: "active",
  },
  {
    id: "ada-experimenter",
    name: "ADA Experimenter",
    version: "0.1.0",
    description: "Design bounded experiments and report reproducible observations.",
    capabilities: ["test_design", "sandbox_experiment", "benchmarking"],
    status: "active",
  },
  {
    id: "ada-evaluator",
    name: "ADA Evaluator",
    version: "0.1.0",
    description: "Independently assess outputs against explicit acceptance criteria.",
    capabilities: ["verification", "regression_review", "quality_assessment"],
    status: "active",
  },
  {
    id: "ada-memory",
    name: "ADA Memory",
    version: "0.1.0",
    description: "Prepare candidate knowledge and skills for review before persistence.",
    capabilities: ["knowledge_structuring", "skill_proposal", "provenance_tracking"],
    status: "active",
  },
] as const;

export function getAdaAgent(role: AdaAgentRole): AgentDefinition | undefined {
  return ADA_AGENT_DEFINITIONS.find((agent) => agent.id === `ada-${role}`);
}
