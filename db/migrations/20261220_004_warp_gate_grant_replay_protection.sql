-- Durable single-use WARP GATE grant consumption.
-- Apply only to the intended database after review, backup, and explicit approval.
-- Provision a least-privilege runtime role; do not grant broad privileges to PUBLIC.

CREATE TABLE IF NOT EXISTS cosmos_warp_gate_grant_consumptions (
  grant_id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  request_nonce_digest TEXT NOT NULL CHECK (request_nonce_digest ~ '^[a-f0-9]{64}$'),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, request_nonce_digest),
  CHECK (expires_at > consumed_at)
);

CREATE INDEX IF NOT EXISTS cosmos_warp_gate_grant_consumptions_expiry_idx
  ON cosmos_warp_gate_grant_consumptions (expires_at);

CREATE OR REPLACE FUNCTION cosmos_consume_warp_gate_grant(
  p_grant_id TEXT, p_tenant_id TEXT, p_request_nonce_digest TEXT, p_expires_at TIMESTAMPTZ
)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF p_grant_id IS NULL OR length(p_grant_id) NOT BETWEEN 1 AND 160
     OR p_tenant_id IS NULL OR length(p_tenant_id) NOT BETWEEN 1 AND 160
     OR p_request_nonce_digest !~ '^[a-f0-9]{64}$'
     OR p_expires_at IS NULL OR p_expires_at <= NOW() THEN
    RETURN FALSE;
  END IF;

  BEGIN
    INSERT INTO public.cosmos_warp_gate_grant_consumptions (grant_id, tenant_id, request_nonce_digest, expires_at)
    VALUES (p_grant_id, p_tenant_id, p_request_nonce_digest, p_expires_at);
    RETURN TRUE;
  EXCEPTION WHEN unique_violation THEN
    RETURN FALSE;
  END;
END;
$$;

REVOKE ALL ON TABLE cosmos_warp_gate_grant_consumptions FROM PUBLIC;
REVOKE ALL ON FUNCTION cosmos_consume_warp_gate_grant(TEXT, TEXT, TEXT, TIMESTAMPTZ) FROM PUBLIC;
