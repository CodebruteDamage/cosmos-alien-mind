import type { AgentDefinition, RegisterAgentInput } from "./types";

const AGENT_ID_PATTERN = /^[a-z][a-z0-9-]{1,62}$/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

function requiredText(value: string, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Agent ${field} must be a non-empty string.`);
  }
  return value.trim();
}

function normalizeAgent(input: RegisterAgentInput): AgentDefinition {
  const id = requiredText(input.id, "id");
  const name = requiredText(input.name, "name");
  const version = requiredText(input.version, "version");
  const description = requiredText(input.description, "description");

  if (!AGENT_ID_PATTERN.test(id)) {
    throw new Error("Agent id must start with a lowercase letter and contain only lowercase letters, numbers, or hyphens.");
  }
  if (!VERSION_PATTERN.test(version)) {
    throw new Error("Agent version must use the MAJOR.MINOR.PATCH format.");
  }
  if (!Array.isArray(input.capabilities) || input.capabilities.length === 0) {
    throw new Error("Agent must declare at least one capability.");
  }

  const capabilities = input.capabilities.map((capability) =>
    requiredText(capability, "capability"),
  );
  if (new Set(capabilities).size !== capabilities.length) {
    throw new Error("Agent capabilities must not contain duplicates.");
  }

  const status = input.status ?? "active";
  if (status !== "active" && status !== "disabled") {
    throw new Error("Agent status must be active or disabled.");
  }

  return Object.freeze({
    id,
    name,
    version,
    description,
    capabilities: Object.freeze([...capabilities]),
    status,
  });
}

/**
 * Deterministic process-local registry.
 *
 * This first foundation patch intentionally has no persistence, model calls,
 * tool execution, delegation, or authorization side effects.
 */
export class AgentRegistry {
  private readonly agents = new Map<string, AgentDefinition>();

  register(input: RegisterAgentInput): AgentDefinition {
    const agent = normalizeAgent(input);
    if (this.agents.has(agent.id)) {
      throw new Error(`Agent already registered: ${agent.id}`);
    }
    this.agents.set(agent.id, agent);
    return agent;
  }

  get(id: string): AgentDefinition | undefined {
    return this.agents.get(id);
  }

  list(): AgentDefinition[] {
    return [...this.agents.values()];
  }

  get size(): number {
    return this.agents.size;
  }
}
