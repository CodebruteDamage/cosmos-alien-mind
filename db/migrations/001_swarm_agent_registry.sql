-- COSMOS Swarm persistent agent registry. Apply only to the intended Neon database after review.
CREATE TABLE IF NOT EXISTS swarm_agents (
  id TEXT PRIMARY KEY CHECK (id ~ '^[a-z][a-z0-9-]{1,62}$'),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  version TEXT NOT NULL CHECK (version ~ '^[0-9]+\\.[0-9]+\\.[0-9]+$'),
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  capabilities JSONB NOT NULL CHECK (jsonb_typeof(capabilities) = 'array' AND jsonb_array_length(capabilities) > 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS swarm_agent_versions (
  agent_id TEXT NOT NULL REFERENCES swarm_agents(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (agent_id, version)
);
CREATE INDEX IF NOT EXISTS swarm_agents_status_idx ON swarm_agents (status);
CREATE INDEX IF NOT EXISTS swarm_agent_versions_created_idx ON swarm_agent_versions (agent_id, created_at DESC);
