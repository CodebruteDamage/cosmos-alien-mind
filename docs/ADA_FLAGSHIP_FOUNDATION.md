# COSMOS ADA — Flagship Foundation

## Product definition

ADA is COSMOS's model-driven discovery and engineering intelligence layer, inspired by the public capabilities described for OpenAI GPT-Ada. It is an original orchestration and application layer; it does not reproduce OpenAI's proprietary model weights or internal implementation. GPT-Ada itself is a limited-access OpenAI model, not something this repository can recreate by prompting.

## Repository integration baseline

The inspected repository is a Next.js 15 / React 19 MVP with Neon conversation persistence. The separate COSMOS Swarm Foundation branch already defines the canonical agent contract, deterministic registry, Neon-backed registry, migration, and registry tests.

ADA must build on that existing Swarm foundation. It must not create a second agent registry, duplicate the Swarm migration, or replace WARP GATE.

## Current implementation in this branch

- `lib/ada/types.ts`: ADA task, risk, request, and result contracts.
- `lib/ada/agents.ts`: ADA specialist definitions expressed using the existing `lib/swarm/types.ts` contract; definitions are intended for the canonical Swarm registry.
- `lib/ada/policy.ts`: fail-closed policy primitive for selected action classes.
- `lib/ada/provider.ts`: server-only OpenAI Responses API adapter.
- `lib/ada/runtime.ts`: plan proposal runtime with durable task persistence.
- `lib/ada/store.ts`: Neon task ledger and unverified generation-evidence writer/reader.
- `lib/ada/auth.ts`: shared machine-token authentication helper; this is not end-user identity.
- `app/api/ada/plan/route.ts`: token-protected, plan-only endpoint.
- `app/api/ada/status/route.ts`: configuration and capability status.
- `db/migrations/002_ada_foundation.sql`: optional task, evidence, and skill-proposal tables, sequenced after the Swarm registry migration.

## Configuration

Set these only in the server-side environment:

- `OPENAI_API_KEY`: provider secret.
- `ADA_MODEL`: an API model enabled for the account.
- `ADA_API_TOKEN`: a long random bearer token for machine-to-machine access.
- `DATABASE_URL`: existing Neon connection string.

Never use a `NEXT_PUBLIC_` prefix for secrets. Never commit real credentials.

## Endpoint

`POST /api/ada/plan`

Headers:
`Authorization: Bearer <ADA_API_TOKEN>`
`Content-Type: application/json`

Body:
```json
{
  "objective": "Design a bounded, testable software delivery plan",
  "context": "Optional task context"
}
```

The endpoint returns a proposed plan and persists it to `ada_task_runs` with an unverified generation observation in `ada_evidence_records`. It does not execute tools, modify files, or create autonomous agents.

`GET /api/ada/tasks/{taskId}` retrieves a persisted task using the same machine bearer token. Task IDs must be UUIDs. The API returns no task data without a valid token.

`GET /api/ada/status` reports configuration and deliberately exposes the current capability limits.

## Governance boundary

The policy module is only a local fail-closed primitive. It is not a production WARP GATE integration. No tool execution is enabled in this branch. The current shared bearer token is machine-to-machine access only; it does not provide user identity, per-user tenancy, or end-user session security. Network writes, local writes, publishing, deletion, financial operations, and identity/access changes require explicit human approval in the policy contract. Sandbox execution fails closed unless a sandbox is explicitly available.

WARP GATE remains the sole authorization authority. The ADA policy primitive must be replaced by or delegated to the existing WARP GATE decision interface before any real tool adapters are enabled.

## Required next milestones

1. Add real end-user authentication, per-user authorization, rate limiting, and abuse controls before exposing any user-facing AI endpoint.
2. Integrate the authoritative WARP GATE decision API; do not introduce a parallel policy authority.
3. Review and apply `db/migrations/002_ada_foundation.sql`; verify both ledger tables exist before enabling plan generation.
4. Register ADA specialist definitions through the canonical Swarm registry.
5. Add bounded tool adapters with allowlists, sandboxing, timeouts, idempotency, audit records, and rollback.
6. Implement durable orchestration and specialist execution only after capability and failure tests exist.
7. Add independent evaluation, benchmark fixtures, recovery tests, and regression tests.
8. Review skill proposals before activation; never permit model-generated policy or permission changes.

## Green Card acceptance

A gate is GREEN only when its implementation exists in the target environment and its acceptance tests pass with inspectable evidence. A design document, API response, or generated plan alone is not a Green Card.
