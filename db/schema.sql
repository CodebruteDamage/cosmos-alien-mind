-- Cosmos Alien Mind MVP schema (PostgreSQL / Neon)
-- Apply this file to the intended Neon database before using conversation APIs.

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT 'New conversation',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 20000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS messages_conversation_created_idx
  ON messages (conversation_id, created_at);

CREATE INDEX IF NOT EXISTS conversations_updated_idx
  ON conversations (updated_at DESC);


-- PRIMA unified system (two branches only).
-- Additive migration: preserves the existing Cosmos conversation tables.

CREATE TABLE IF NOT EXISTS prima_applicants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL CHECK (length(full_name) BETWEEN 2 AND 160),
  email TEXT NOT NULL CHECK (length(email) <= 254),
  phone TEXT,
  resume_text TEXT NOT NULL CHECK (length(resume_text) BETWEEN 100 AND 50000),
  target_role TEXT NOT NULL,
  evidence_terms JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'INTAKE_RECEIVED',
  owner TEXT NOT NULL DEFAULT 'AI' CHECK (owner IN ('AI', 'HUMAN')),
  next_action TEXT NOT NULL,
  deadline TIMESTAMPTZ,
  blocker_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS prima_applicants_updated_idx ON prima_applicants (updated_at DESC);
CREATE INDEX IF NOT EXISTS prima_applicants_email_idx ON prima_applicants (lower(email));

CREATE TABLE IF NOT EXISTS prima_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  external_id TEXT,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT,
  employment_type TEXT,
  salary_min_php NUMERIC(12,2),
  salary_max_php NUMERIC(12,2),
  requirements JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_verified BOOLEAN NOT NULL DEFAULT FALSE,
  application_method TEXT NOT NULL DEFAULT 'UNKNOWN'
    CHECK (application_method IN ('ATS_LINK', 'EMAIL', 'API', 'UNKNOWN')),
  application_url TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_name, external_id)
);
CREATE INDEX IF NOT EXISTS prima_jobs_active_idx ON prima_jobs (active, observed_at DESC);

CREATE TABLE IF NOT EXISTS prima_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id UUID NOT NULL REFERENCES prima_applicants(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES prima_jobs(id),
  match_score NUMERIC(5,2) NOT NULL CHECK (match_score BETWEEN 0 AND 100),
  match_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'MATCH_REVIEW',
  owner TEXT NOT NULL DEFAULT 'HUMAN' CHECK (owner IN ('AI', 'HUMAN')),
  next_action TEXT NOT NULL,
  deadline TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  recruiter_response_at TIMESTAMPTZ,
  interview_at TIMESTAMPTZ,
  blocker_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (applicant_id, job_id)
);
CREATE INDEX IF NOT EXISTS prima_applications_status_idx ON prima_applications (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS micro_store_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  category TEXT NOT NULL CHECK (category IN ('SOFTDRINK', 'TUBE_ICE', 'ICE_DRINK', 'OTHER')),
  unit TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  cost_price NUMERIC(12,2) NOT NULL CHECK (cost_price >= 0),
  selling_price NUMERIC(12,2) NOT NULL CHECK (selling_price >= cost_price),
  reorder_level INTEGER NOT NULL DEFAULT 5 CHECK (reorder_level >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS micro_store_items_category_idx ON micro_store_items (category, name);

CREATE TABLE IF NOT EXISTS micro_store_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES micro_store_items(id),
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(12,2) NOT NULL,
  unit_price NUMERIC(12,2) NOT NULL,
  revenue NUMERIC(12,2) NOT NULL,
  cost_total NUMERIC(12,2) NOT NULL,
  profit NUMERIC(12,2) NOT NULL,
  sold_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS micro_store_sales_sold_at_idx ON micro_store_sales (sold_at DESC);

CREATE TABLE IF NOT EXISTS prima_audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch TEXT NOT NULL CHECK (branch IN ('PRIMA_JOB_OPS', 'MICRO_STORES', 'SHARED')),
  entity_type TEXT NOT NULL,
  entity_id UUID,
  event_type TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS prima_audit_events_created_idx ON prima_audit_events (created_at DESC);
