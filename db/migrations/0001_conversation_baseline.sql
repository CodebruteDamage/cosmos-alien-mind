-- 0001_conversation_baseline
-- Application-owned schema only. Neon Auth's neon_auth schema is managed separately.
-- Apply once through the controlled migration workflow; do not run against production
-- until the authentication integration and deployment DATABASE_URL are verified.

CREATE TABLE public.schema_migrations (
  migration_id TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL DEFAULT 'New conversation',
  tenant_id TEXT NOT NULL,
  owner_subject TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 20000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX conversations_tenant_owner_updated_idx
  ON public.conversations (tenant_id, owner_subject, updated_at DESC);

CREATE INDEX messages_conversation_created_idx
  ON public.messages (conversation_id, created_at);

INSERT INTO public.schema_migrations (migration_id)
VALUES ('0001_conversation_baseline');
