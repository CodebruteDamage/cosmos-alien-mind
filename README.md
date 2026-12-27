# Cosmos Alien Mind

Responsive Next.js foundation for the COSMOS personal intelligence workspace.

## Existing foundation

- Responsive cosmic dashboard.
- Server-side Neon Postgres client.
- Database health and conversation persistence endpoints.
- Input validation and generic public-facing database errors.

## ADA flagship foundation

The `feat/ada-flagship-foundation` branch adds a separate ADA server-side foundation:

- ADA specialist definitions reuse the canonical COSMOS Swarm agent contract and registry.
- Shared task and risk contracts.
- Fail-closed action-policy primitive.
- Server-only OpenAI Responses API adapter.
- Token-protected plan proposal endpoint: `POST /api/ada/plan`.
- Capability status endpoint: `GET /api/ada/status`.
- Optional ADA task, evidence, and skill-proposal migration, sequenced after the Swarm registry migration.
- Architecture and security milestone documentation in `docs/ADA_FLAGSHIP_FOUNDATION.md`.

This is a bounded plan-generation foundation, not a completed autonomous swarm. Tool execution, durable orchestration, production WARP GATE integration, authentication for interactive users, and independent end-to-end evaluation remain unimplemented.

## Local setup

1. Install Node.js 20 or newer.
2. Install dependencies: `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Configure server-only environment variables.
5. Apply the existing `db/schema.sql` to the intended Neon database.
6. Review and apply `db/migrations/001_swarm_agent_registry.sql` from the Swarm Foundation.
7. Review `db/migrations/002_ada_foundation.sql` before applying it.
8. Start the app: `npm run dev`.

## ADA configuration

- `DATABASE_URL`: Neon connection string.
- `OPENAI_API_KEY`: server-side model provider secret.
- `ADA_MODEL`: model identifier enabled for the API account.
- `ADA_API_TOKEN`: long random bearer token for machine-to-machine calls to the plan endpoint.

Never use a `NEXT_PUBLIC_` prefix for secrets. Never commit real credentials.

## ADA endpoints

`GET /api/ada/status` reports configured dependencies and explicitly lists unavailable capabilities.

`POST /api/ada/plan` requires `Authorization: Bearer <ADA_API_TOKEN>` and a JSON body containing an `objective` plus optional `context`. It proposes a plan only. It does not execute tools or modify files.

## Security and production readiness

The original conversation API has no user authentication or per-user data isolation. The ADA endpoint uses a server-side bearer token but does not yet have production rate limiting, user sessions, or abuse controls. Do not expose it as a public interactive service until these controls are implemented.

WARP GATE remains the authoritative governance layer. The included policy module is only a fail-closed primitive and is not a WARP GATE integration. No autonomous tool execution is enabled.

## Validation

Run:

- `npm test` (Swarm registry suite from the base branch)
- `node --experimental-strip-types --test tests/ada/policy.test.ts`
- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`

Do not mark any ADA gate GREEN until the corresponding implementation is deployed in the target environment and its acceptance tests pass with inspectable evidence.
