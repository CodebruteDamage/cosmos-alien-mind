# COSMOS ADA — Flagship Foundation

## Product definition

ADA is COSMOS's model-driven discovery and engineering intelligence layer. It is an original implementation inspired by public agentic-system patterns; it is not the proprietary OpenAI GPT-Ada model and does not reproduce proprietary weights or internals.

## Current repository baseline

The inspected repository is a Next.js 15 / React 19 MVP with Neon persistence for conversations. Its README explicitly states that authentication, per-user isolation, live model inference, and production abuse controls were not implemented in the inspected baseline.

The existing app and conversation APIs are preserved. ADA is added as a separate server-side module.

## Current implementation in this branch

- `lib/ada/types.ts`: shared task, agent, risk, and result contracts.
- `lib/ada/agents.ts`: declarative specialist registry; not autonomous workers.
- `lib/ada/policy.ts`: fail-closed policy primitive for selected action classes.
- `lib/ada/provider.ts`: server-only OpenAI Responses API adapter.
- `lib/ada/runtime.ts`: plan proposal runtime.
- `app/api/ada/plan/route.ts`: token-protected, plan-only endpoint.
- `app/api/ada/status/route.ts`: configuration and capability status.
- `db/migrations/001_ada_foundation.sql`: optional task, evidence, and skill-proposal tables.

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

The endpoint returns a proposed plan. It does not execute tools, modify files, create autonomous agents, or persist task runs yet.

`GET /api/ada/status` reports configuration and deliberately exposes the current capability limits.

## Governance boundary

The policy module is only a local primitive. It is not a WARP GATE integration. No tool execution is enabled in this branch. Network writes, publishing, deletion, financial operations, and identity/access changes require explicit human approval in the policy contract. Sandbox execution fails closed unless a sandbox is explicitly available.

## Required next milestones

1. Add real authentication, per-user authorization, rate limiting, and abuse controls before exposing any user-facing AI endpoint.
2. Integrate the authoritative WARP GATE decision API; remove any duplicate policy authority.
3. Persist task runs and evidence using the migration after review and manual application.
4. Add bounded tool adapters with allowlists, sandboxing, timeouts, and audit records.
5. Implement durable orchestration and specialist execution only after capability and failure tests exist.
6. Add independent evaluation, benchmark fixtures, recovery tests, and regression tests.
7. Review skill proposals before activation; never permit model-generated policy or permission changes.

## Green Card acceptance

A gate is GREEN only when its implementation exists in the target environment and its acceptance tests pass with inspectable evidence. A design document, API response, or generated plan alone is not a Green Card.
