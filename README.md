# Cosmos Alien Mind

Responsive Next.js MVP foundation for the Cosmos AI personal assistant dashboard.

## Current functionality

- Cosmic dark dashboard, responsive for desktop and mobile.
- Server-side Neon Postgres client using `DATABASE_URL`.
- Managed Neon Better Auth server integration using `@neon/auth`.
- Sign-in and sign-up server actions; auth API proxy and session middleware.
- Conversation GET/POST endpoints require a valid session and scope records to the authenticated user's personal tenant.
- Input validation and generic public-facing errors.
- No API keys, database credentials, or cookie secrets are committed.

## Local setup

1. Install Node.js 20 or newer.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Set `DATABASE_URL` to the connection string for the isolated Neon development branch.
5. Set `NEON_AUTH_BASE_URL` to the Managed Better Auth URL for that same branch.
6. Generate a unique cookie secret with `openssl rand -base64 32` and set it as `NEON_AUTH_COOKIE_SECRET`. Never commit it.
7. Apply the reviewed application migrations from `db/migrations` to the isolated development branch only.
8. Start the app: `npm run dev`.

## Authentication and data isolation

- Neon Managed Better Auth owns the `neon_auth` schema. Application migrations must not alter it.
- Server-side session validation is mandatory. Client-supplied user or tenant identifiers are never trusted.
- P7 uses a personal tenant boundary: `tenant_id = authenticated user id`, and every conversation query also checks `owner_subject`.
- Organization-level tenant selection and membership authorization are a separate follow-on stage; do not infer organization membership from a user session alone.
- The conversation API returns JSON 401 for unauthenticated requests.
- This branch is an isolated development integration. Do not point production traffic at it.

## Database migrations

Application-owned tables live in the `public` schema and are managed by immutable, ordered SQL files in `db/migrations`. Neon Auth owns `neon_auth`. Production migration requires separate review and explicit approval.

## Deployment

Do not connect this development branch to the production Vercel deployment. Production requires a separately provisioned Neon Auth environment, verified trusted origins, email verification and provider configuration, tenant/organization authorization, abuse controls, and security testing.

## Known limitations

- Authentication UI is a minimal development surface, not a finished product experience.
- Organization membership enforcement is not yet wired into application resource access.
- Rate limiting, CSRF/abuse controls, security headers, and production email verification still require qualification.
- No production deployment or production database migration has occurred.
