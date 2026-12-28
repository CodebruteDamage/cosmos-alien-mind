export type AdaAgentRole =
  | "discovery"
  | "architect"
  | "engineer"
  | "experimenter"
  | "evaluator"
  | "memory";

export type AdaTaskStatus =
  | "proposed"
  | "awaiting_approval"
  | "running"
  | "completed"
  | "failed"
  | "blocked";

export type AdaRiskLevel = "low" | "moderate" | "high" | "critical";

export type AdaActionKind =
  | "read"
  | "analyze"
  | "write_local"
  | "execute_sandbox"
  | "network_write"
  | "publish"
  | "delete"
  | "financial"
  | "identity_or_access_change";

export interface AdaAgentDefinition {
  id: AdaAgentRole;
  name: string;
  purpose: string;
  allowedCapabilities: readonly string[];
}

export interface AdaPlanRequest {
  objective: string;
  context?: string;
}

export interface AdaPlanResult {
  taskId: string;
  status: "proposed";
  objective: string;
  plan: string;
  model: string;
  executionEnabled: false;
  createdAt: string;
}

export interface AdaPolicyDecision {
  allowed: boolean;
  requiresHumanApproval: boolean;
  risk: AdaRiskLevel;
  reason: string;
}
