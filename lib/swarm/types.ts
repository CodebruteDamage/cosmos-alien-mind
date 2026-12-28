export type AgentStatus = "active" | "disabled";

export interface AgentDefinition {
  id: string;
  name: string;
  version: string;
  description: string;
  capabilities: readonly string[];
  status: AgentStatus;
}

export interface RegisterAgentInput {
  id: string;
  name: string;
  version: string;
  description: string;
  capabilities: readonly string[];
  status?: AgentStatus;
}

export interface AgentStore {
  register(input: RegisterAgentInput): Promise<AgentDefinition>;
  get(id: string): Promise<AgentDefinition | undefined>;
  list(): Promise<AgentDefinition[]>;
}
