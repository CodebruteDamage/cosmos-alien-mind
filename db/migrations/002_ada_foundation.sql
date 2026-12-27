-- COSMOS ADA foundation migration.
-- Review and apply manually to the intended Neon database.
-- This migration does not alter existing conversation tables.

CREATE TABLE IF NOT EXISTS ada_task_runs (
  id UUID PRIMARY KEY,
  objective TEXT NOT NULL CHECK (length(objective) BETWEEN 5 AND 12000),
  status TEXT NOT NULL CHECK (
    status IN ('proposed', 'awaiting_approval', 'running', 'completed', 'failed', 'blocked')
  ),
  model TEXT NOT NULL,
  plan TEXT NOT NULL,
  execution_enabled BOOLEAN NOT NULL DEFAULT FALSE CHECK (execution_enabled = FALSE),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ada_task_runs_created_idx
  ON ada_task_runs (created_at DESC);

CREATE TABLE IF NOT EXISTS ada_evidence_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES ada_task_runs(id) ON DELETE CASCADE,
  evidence_type TEXT NOT NULL CHECK (
    evidence_type IN ('source', 'test', 'artifact', 'observation', 'approval')
  ),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 4000),
  source_uri TEXT,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ada_evidence_task_created_idx
  ON ada_evidence_records (task_id, created_at);

CREATE TABLE IF NOT EXISTS ada_skill_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 4000),
  procedure JSONB NOT NULL,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed', 'under_review', 'approved', 'rejected', 'deprecated')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ada_skill_status_created_idx
  ON ada_skill_proposals (status, created_at DESC);
