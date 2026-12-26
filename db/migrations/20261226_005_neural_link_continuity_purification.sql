-- COSMOS L4 continuity + Neural Link persistence + purification evidence ledger.
-- PREPARATION ONLY: do not apply to production without an approved environment,
-- backup/restore test, authenticated tenant-context design, and security review.
-- All source content remains evidence; this migration does not delete or rewrite it.

BEGIN;

CREATE TABLE IF NOT EXISTS cosmos_neural_memory_records (
  tenant_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  record_id TEXT NOT NULL,
  logical_record_key TEXT NOT NULL,
  schema_version INTEGER NOT NULL CHECK (schema_version = 1),
  objective_id TEXT,
  memory_class TEXT NOT NULL CHECK (memory_class IN (
    'APPROVED_KNOWLEDGE', 'TASK_CONTEXT', 'EXTERNAL_EVIDENCE', 'UNTRUSTED_INPUT'
  )),
  content TEXT NOT NULL,
  provenance JSONB NOT NULL CHECK (jsonb_typeof(provenance) = 'object'),
  trust_state TEXT NOT NULL CHECK (trust_state IN (
    'unverified', 'reviewed', 'approved', 'superseded', 'rejected'
  )),
  confidence JSONB,
  observed_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  retention_class TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL,
  record_version INTEGER NOT NULL CHECK (record_version > 0),
  supersedes_record_id TEXT,
  sensitivity_label TEXT NOT NULL CHECK (sensitivity_label IN (
    'public', 'internal', 'confidential', 'restricted'
  )),
  PRIMARY KEY (tenant_id, subject_id, record_id),
  UNIQUE (tenant_id, subject_id, logical_record_key, record_version),
  FOREIGN KEY (tenant_id, subject_id, supersedes_record_id)
    REFERENCES cosmos_neural_memory_records (tenant_id, subject_id, record_id)
);

CREATE INDEX IF NOT EXISTS cosmos_neural_memory_scope_idx
  ON cosmos_neural_memory_records
  (tenant_id, subject_id, objective_id, memory_class, trust_state, observed_at DESC);

CREATE INDEX IF NOT EXISTS cosmos_neural_memory_versions_idx
  ON cosmos_neural_memory_records
  (tenant_id, subject_id, logical_record_key, record_version DESC);

CREATE TABLE IF NOT EXISTS cosmos_neural_memory_events (
  tenant_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  event_id UUID NOT NULL DEFAULT gen_random_uuid(),
  record_id TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'captured', 'reviewed', 'approved', 'rejected', 'superseded',
    'withdrawn', 'expired', 'deletion_requested'
  )),
  actor_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  policy_version TEXT NOT NULL,
  evidence_refs JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(evidence_refs) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, subject_id, event_id),
  FOREIGN KEY (tenant_id, subject_id, record_id)
    REFERENCES cosmos_neural_memory_records (tenant_id, subject_id, record_id)
);

CREATE INDEX IF NOT EXISTS cosmos_neural_memory_events_record_idx
  ON cosmos_neural_memory_events (tenant_id, subject_id, record_id, created_at, event_id);

CREATE TABLE IF NOT EXISTS cosmos_session_continuity_events (
  tenant_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  sequence BIGINT NOT NULL CHECK (sequence > 0),
  event_id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'SESSION_STARTED', 'CHECKPOINTED', 'PAUSED', 'RESUMED',
    'RECOVERY_STARTED', 'COMPLETED', 'CANCELLED'
  )),
  occurred_at TIMESTAMPTZ NOT NULL,
  correlation_id TEXT NOT NULL,
  evidence_refs JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(evidence_refs) = 'array'),
  schema_version INTEGER NOT NULL CHECK (schema_version = 1),
  PRIMARY KEY (tenant_id, subject_id, session_id, sequence),
  UNIQUE (tenant_id, subject_id, event_id)
);

CREATE TABLE IF NOT EXISTS cosmos_session_checkpoints (
  tenant_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  session_id TEXT NOT NULL,
  sequence BIGINT NOT NULL CHECK (sequence > 0),
  checkpoint_id TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  status TEXT NOT NULL CHECK (status IN (
    'ACTIVE', 'PAUSED', 'WAITING', 'RECOVERING', 'COMPLETED', 'CANCELLED'
  )),
  objective TEXT NOT NULL,
  completed_step_ids JSONB NOT NULL CHECK (jsonb_typeof(completed_step_ids) = 'array'),
  pending_step_ids JSONB NOT NULL CHECK (jsonb_typeof(pending_step_ids) = 'array'),
  evidence_refs JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(evidence_refs) = 'array'),
  source_event_ids JSONB NOT NULL CHECK (jsonb_typeof(source_event_ids) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  schema_version INTEGER NOT NULL CHECK (schema_version = 1),
  PRIMARY KEY (tenant_id, subject_id, session_id, sequence),
  UNIQUE (tenant_id, subject_id, checkpoint_id)
);

CREATE TABLE IF NOT EXISTS cosmos_purification_scans (
  tenant_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  scan_id UUID NOT NULL DEFAULT gen_random_uuid(),
  item_id TEXT NOT NULL,
  source_id TEXT NOT NULL,
  source_version TEXT,
  content_digest TEXT NOT NULL CHECK (content_digest ~ '^sha256:[a-fA-F0-9]{64}$'),
  disposition TEXT NOT NULL CHECK (disposition IN ('PASS', 'REVIEW_REQUIRED', 'QUARANTINE')),
  findings JSONB NOT NULL CHECK (jsonb_typeof(findings) = 'array'),
  CONSTRAINT cosmos_purification_pass_no_findings CHECK (disposition <> 'PASS' OR jsonb_array_length(findings) = 0),
  contract_version TEXT NOT NULL,
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, subject_id, scan_id)
);

DO $cosmos$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'cosmos_purification_pass_no_findings'
      AND conrelid = 'public.cosmos_purification_scans'::regclass
  ) THEN
    ALTER TABLE cosmos_purification_scans
      ADD CONSTRAINT cosmos_purification_pass_no_findings
      CHECK (disposition <> 'PASS' OR jsonb_array_length(findings) = 0);
  END IF;
END;
$cosmos$;

CREATE INDEX IF NOT EXISTS cosmos_purification_item_history_idx
  ON cosmos_purification_scans (tenant_id, subject_id, item_id, scanned_at DESC);

-- Append-only enforcement for memory content and continuity evidence.
CREATE OR REPLACE FUNCTION cosmos_reject_immutable_evidence_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'COSMOS evidence records are append-only; write a superseding version or lifecycle event';
END;
$$;

DROP TRIGGER IF EXISTS cosmos_neural_memory_records_immutable ON cosmos_neural_memory_records;
CREATE TRIGGER cosmos_neural_memory_records_immutable
  BEFORE UPDATE OR DELETE ON cosmos_neural_memory_records
  FOR EACH ROW EXECUTE FUNCTION cosmos_reject_immutable_evidence_mutation();

DROP TRIGGER IF EXISTS cosmos_neural_memory_events_immutable ON cosmos_neural_memory_events;
CREATE TRIGGER cosmos_neural_memory_events_immutable
  BEFORE UPDATE OR DELETE ON cosmos_neural_memory_events
  FOR EACH ROW EXECUTE FUNCTION cosmos_reject_immutable_evidence_mutation();

DROP TRIGGER IF EXISTS cosmos_session_continuity_events_immutable ON cosmos_session_continuity_events;
CREATE TRIGGER cosmos_session_continuity_events_immutable
  BEFORE UPDATE OR DELETE ON cosmos_session_continuity_events
  FOR EACH ROW EXECUTE FUNCTION cosmos_reject_immutable_evidence_mutation();

DROP TRIGGER IF EXISTS cosmos_session_checkpoints_immutable ON cosmos_session_checkpoints;
CREATE TRIGGER cosmos_session_checkpoints_immutable
  BEFORE UPDATE OR DELETE ON cosmos_session_checkpoints
  FOR EACH ROW EXECUTE FUNCTION cosmos_reject_immutable_evidence_mutation();

DROP TRIGGER IF EXISTS cosmos_purification_scans_immutable ON cosmos_purification_scans;
CREATE TRIGGER cosmos_purification_scans_immutable
  BEFORE UPDATE OR DELETE ON cosmos_purification_scans
  FOR EACH ROW EXECUTE FUNCTION cosmos_reject_immutable_evidence_mutation();


-- Enforce version-chain integrity for immutable Neural Link records.
CREATE OR REPLACE FUNCTION cosmos_validate_neural_memory_version()
RETURNS TRIGGER LANGUAGE plpgsql AS $cosmos$
DECLARE
  previous_key TEXT;
  previous_version INTEGER;
BEGIN
  IF NEW.record_version = 1 THEN
    IF NEW.supersedes_record_id IS NOT NULL THEN
      RAISE EXCEPTION 'Initial Neural Link memory version cannot supersede another record';
    END IF;
    IF EXISTS (
      SELECT 1 FROM cosmos_neural_memory_records
      WHERE tenant_id = NEW.tenant_id
        AND subject_id = NEW.subject_id
        AND logical_record_key = NEW.logical_record_key
    ) THEN
      RAISE EXCEPTION 'Neural Link logical record already exists; append the next version';
    END IF;
  ELSE
    IF NEW.supersedes_record_id IS NULL THEN
      RAISE EXCEPTION 'Subsequent Neural Link versions must reference the record they supersede';
    END IF;
    SELECT logical_record_key, record_version
      INTO previous_key, previous_version
      FROM cosmos_neural_memory_records
      WHERE tenant_id = NEW.tenant_id
        AND subject_id = NEW.subject_id
        AND record_id = NEW.supersedes_record_id
      FOR SHARE;
    IF NOT FOUND
       OR previous_key IS DISTINCT FROM NEW.logical_record_key
       OR previous_version <> NEW.record_version - 1 THEN
      RAISE EXCEPTION 'Neural Link version must directly supersede the prior version of the same logical record';
    END IF;
  END IF;
  RETURN NEW;
END;
$cosmos$;

DROP TRIGGER IF EXISTS cosmos_neural_memory_version_guard ON cosmos_neural_memory_records;
CREATE TRIGGER cosmos_neural_memory_version_guard
  BEFORE INSERT ON cosmos_neural_memory_records
  FOR EACH ROW EXECUTE FUNCTION cosmos_validate_neural_memory_version();

-- Enforce contiguous per-session sequences at the database boundary.
-- Advisory transaction locks serialize concurrent writers for each tenant/subject/session.
CREATE OR REPLACE FUNCTION cosmos_enforce_continuity_sequence()
RETURNS TRIGGER LANGUAGE plpgsql AS $cosmos$
DECLARE
  last_sequence BIGINT;
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.tenant_id || ':' || NEW.subject_id || ':' || NEW.session_id || ':' || TG_TABLE_NAME, 0)
  );

  EXECUTE format(
    'SELECT COALESCE(MAX(sequence), 0) FROM public.%I WHERE tenant_id = $1 AND subject_id = $2 AND session_id = $3',
    TG_TABLE_NAME
  )
  INTO last_sequence
  USING NEW.tenant_id, NEW.subject_id, NEW.session_id;

  IF NEW.sequence <> last_sequence + 1 THEN
    RAISE EXCEPTION 'COSMOS continuity sequence must be contiguous; expected %, received %',
      last_sequence + 1, NEW.sequence;
  END IF;
  RETURN NEW;
END;
$cosmos$;

DROP TRIGGER IF EXISTS cosmos_session_continuity_events_sequence_guard ON cosmos_session_continuity_events;
CREATE TRIGGER cosmos_session_continuity_events_sequence_guard
  BEFORE INSERT ON cosmos_session_continuity_events
  FOR EACH ROW EXECUTE FUNCTION cosmos_enforce_continuity_sequence();

DROP TRIGGER IF EXISTS cosmos_session_checkpoints_sequence_guard ON cosmos_session_checkpoints;
CREATE TRIGGER cosmos_session_checkpoints_sequence_guard
  BEFORE INSERT ON cosmos_session_checkpoints
  FOR EACH ROW EXECUTE FUNCTION cosmos_enforce_continuity_sequence();


-- Extend tenant/subject RLS to the existing conversation and message store.
-- Legacy conversations without tenant ownership remain invisible to tenant-scoped APIs.
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cosmos_conversations_scope ON conversations;
CREATE POLICY cosmos_conversations_scope ON conversations
  FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND owner_subject = NULLIF(current_setting('app.subject_id', true), '')
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND owner_subject = NULLIF(current_setting('app.subject_id', true), '')
  );

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cosmos_messages_scope ON messages;
CREATE POLICY cosmos_messages_scope ON messages
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM conversations AS scoped_conversation
      WHERE scoped_conversation.id = messages.conversation_id
        AND scoped_conversation.tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
        AND scoped_conversation.owner_subject = NULLIF(current_setting('app.subject_id', true), '')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations AS scoped_conversation
      WHERE scoped_conversation.id = messages.conversation_id
        AND scoped_conversation.tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
        AND scoped_conversation.owner_subject = NULLIF(current_setting('app.subject_id', true), '')
    )
  );

-- Refuse application access through superuser or BYPASSRLS database roles.
CREATE OR REPLACE FUNCTION cosmos_assert_tenant_rls_role()
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY INVOKER AS $cosmos$
DECLARE
  can_bypass_rls BOOLEAN;
BEGIN
  SELECT (rolsuper OR rolbypassrls)
    INTO can_bypass_rls
    FROM pg_roles
    WHERE rolname = current_user;
  IF can_bypass_rls IS DISTINCT FROM FALSE THEN
    RAISE EXCEPTION 'COSMOS tenant isolation requires a non-superuser role without BYPASSRLS';
  END IF;
  RETURN TRUE;
END;
$cosmos$;

-- Serialize duplicate-digest checks and persist duplicate findings at the database boundary.
CREATE OR REPLACE FUNCTION cosmos_mark_duplicate_purification_digest()
RETURNS TRIGGER LANGUAGE plpgsql AS $cosmos$
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.tenant_id || ':' || NEW.subject_id || ':' || NEW.content_digest, 0)
  );
  IF EXISTS (
    SELECT 1 FROM cosmos_purification_scans
    WHERE tenant_id = NEW.tenant_id
      AND subject_id = NEW.subject_id
      AND content_digest = NEW.content_digest
  ) THEN
    IF NEW.disposition = 'PASS' THEN
      NEW.disposition := 'REVIEW_REQUIRED';
    END IF;
    IF NOT EXISTS (
      SELECT 1
      FROM jsonb_array_elements(NEW.findings) AS finding
      WHERE finding->>'code' = 'DUPLICATE_DIGEST'
    ) THEN
      NEW.findings := NEW.findings || jsonb_build_array(
        jsonb_build_object('code', 'DUPLICATE_DIGEST', 'severity', 'warning', 'evidenceRef', NEW.item_id)
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$cosmos$;

DROP TRIGGER IF EXISTS cosmos_purification_duplicate_digest_guard ON cosmos_purification_scans;
CREATE TRIGGER cosmos_purification_duplicate_digest_guard
  BEFORE INSERT ON cosmos_purification_scans
  FOR EACH ROW EXECUTE FUNCTION cosmos_mark_duplicate_purification_digest();

-- Fail-closed row-level tenant and subject isolation.
-- Trusted server adapters must set both GUCs transaction-locally from the verified session.
ALTER TABLE cosmos_neural_memory_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE cosmos_neural_memory_records FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cosmos_neural_memory_records_scope ON cosmos_neural_memory_records;
CREATE POLICY cosmos_neural_memory_records_scope ON cosmos_neural_memory_records
  FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  );

ALTER TABLE cosmos_neural_memory_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE cosmos_neural_memory_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cosmos_neural_memory_events_scope ON cosmos_neural_memory_events;
CREATE POLICY cosmos_neural_memory_events_scope ON cosmos_neural_memory_events
  FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  );

ALTER TABLE cosmos_session_continuity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE cosmos_session_continuity_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cosmos_session_continuity_events_scope ON cosmos_session_continuity_events;
CREATE POLICY cosmos_session_continuity_events_scope ON cosmos_session_continuity_events
  FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  );

ALTER TABLE cosmos_session_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE cosmos_session_checkpoints FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cosmos_session_checkpoints_scope ON cosmos_session_checkpoints;
CREATE POLICY cosmos_session_checkpoints_scope ON cosmos_session_checkpoints
  FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  );

ALTER TABLE cosmos_purification_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE cosmos_purification_scans FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cosmos_purification_scans_scope ON cosmos_purification_scans;
CREATE POLICY cosmos_purification_scans_scope ON cosmos_purification_scans
  FOR ALL
  USING (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')
    AND subject_id = NULLIF(current_setting('app.subject_id', true), '')
  );

COMMIT;

-- SECURITY GATE (deliberately not automated here):
-- Before application use, provision exact grants for the application role,
-- verify transaction-local tenant/subject context on pooled connections, define
-- retention/deletion policy, and complete independent migration review.
-- Do not expose these tables directly to model-generated SQL or client input.
