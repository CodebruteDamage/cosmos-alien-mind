# Database migrations

## Ownership boundaries

- This directory owns application tables in the `public` schema.
- Neon Auth owns the `neon_auth` schema. Do not hand-create, alter, or migrate those tables from these files.
- Identity and tenant authorization must be enforced by server-side application code. Database columns and indexes alone do not provide authorization.

## Migration contract

1. Every schema change is a new, ordered, immutable SQL file.
2. Never edit a migration after it has been applied to any shared environment.
3. Apply migrations only through a reviewed, isolated Neon branch first.
4. Verify the resulting schema and the `public.schema_migrations` record.
5. Apply to production only after authentication, tenant scoping, and deployment connection target have been verified and explicitly approved.
6. Do not put credentials, tokens, or private user data in migration files.

## Initial baseline

`0001_conversation_baseline.sql` creates the application-owned conversation persistence baseline with tenant and owner subject fields. It deliberately does not create or modify authentication tables.

## Current implementation status

- Managed Neon Better Auth server integration is implemented on the feature branch using `@neon/auth`.
- Conversation GET/POST endpoints require a server-validated session and filter/insert by authenticated user identity.
- P7 uses a personal tenant boundary: `tenant_id = authenticated user id`. Organization membership is not yet used for resource authorization.
- A separate Neon development branch hosts the isolated auth integration. The application migration has not been applied to that branch.
- No automated migration runner is configured yet.
- Production authentication and production migration remain unconfigured and unauthorized.
