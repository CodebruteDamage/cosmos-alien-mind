# Database migrations

## Ownership boundaries

- This directory owns application tables in the `public` schema.
- Neon Auth owns the `neon_auth` schema. Do not hand-create, alter, or migrate Neon-managed authentication tables from these files.
- Identity and tenant authorization must be enforced by server-side application code. Database columns and indexes alone do not provide authorization.

## Migration contract

1. Every schema change is a new, ordered, immutable SQL file.
2. Never edit a migration after it has been applied to any shared environment.
3. Apply migrations only through a reviewed, isolated Neon branch first.
4. Verify the resulting schema and the `public.schema_migrations` record.
5. Apply to production only after the auth integration, tenant scoping, and deployment connection target have been verified and explicitly approved.
6. Do not put credentials, tokens, or private user data in migration files.

## Initial baseline

`0001_conversation_baseline.sql` creates the application-owned conversation persistence baseline with tenant and owner subject fields. It deliberately does not create or modify authentication tables.

## Current limitations

- No automated migration runner is configured yet.
- No authentication middleware is implemented in the current application.
- The existing conversation API is not tenant-scoped and must not be exposed as a production multi-user API.
- This baseline is a migration candidate, not authorization to apply it to production.
