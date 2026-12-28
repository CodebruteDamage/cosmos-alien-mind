# COSMOS M1.3 — WARP GATE / CLC Integration Contract Reconciliation

Status: RECONCILED DESIGN — NOT RUNTIME INTEGRATED
Scope: Existing `feature/cosmos-five-hq-shell-v1` branch only
Authority: WARP GATE remains the authorization authority; CLC remains the lifecycle authority.
Production authorization: NOT GRANTED

## 1. Purpose and boundary

This document reconciles the existing Alien Mind application adapter with the pinned upstream WARP GATE Core v1.1 and CLC B07 contracts. It is a contract and boundary specification only. It does not add a transport, endpoint, credential provider, persistence adapter, event bus, migration, or executor.

Alien Mind owns application composition and UI presentation. It must not copy or fork WARP GATE policy logic or CLC lifecycle logic into a competing implementation.

## 2. Pinned upstream references

| Component | Repository | Ref | File |
|---|---|---|---|
| WARP GATE Core v1.1 | `CodebruteDamage/cosmos-cyber-sec-ops` | `feature/warp-gate-core-v1` | `warp_gate/core_v11.py` |
| WARP GATE request contracts | `CodebruteDamage/cosmos-cyber-sec-ops` | `feature/warp-gate-core-v1` | `warp_gate/contracts.py` |
| CLC B07 lifecycle | `CodebruteDamage/cosmos-cyber-sec-ops` | `feature/clc-lifecycle-foundation-b07` | `cosmos_foundation/lifecycle.py` |
| Alien Mind WARP GATE adapter | `CodebruteDamage/cosmos-alien-mind` | current M1.2 feature head | `lib/governance/warp-gate-adapter.ts` |
| Alien Mind lifecycle coordinator | `CodebruteDamage/cosmos-alien-mind` | current M1.2 feature head | `lib/governance/lifecycle-coordinator.ts` |
| Alien Mind control-plane schemas | `CodebruteDamage/cosmos-alien-mind` | current M1.2 feature head | `contracts/control-plane/v1.ts` |

The upstream branch names are source references, not authorization to merge, copy, or modify those repositories. Re-fetch and pin exact commit SHAs before any future implementation work.

## 3. WARP GATE contract mapping

The existing `LifecycleAuthorizationRequest` is an application-level intent. It is not the upstream `RequestEnvelope` and must not be sent directly as though it were one.

| Alien Mind intent | WARP GATE v1.1 request | Mapping rule |
|---|---|---|
| `requestId` | `request_id` | Preserve exact request correlation. |
| `executionId` | `execution_id` | Preserve exact execution correlation. |
| Trusted context tenant | Authenticated principal `tenant_id` | Derive from verified server-side identity; never trust client JSON. |
| Trusted context subject | Authenticated principal `subject` | Derive from verified credential claims; never trust client JSON. |
| `capability` | `capability` | Use registered capability `cosmos.lifecycle`; no implicit wildcard. |
| `action` | `action` | Map only the explicit lifecycle actions `create` and `advance`. |
| `targetScope` | `target_scope` | Exact resource scope; upstream grant store must authorize every target. |
| Not currently represented | `excluded_scope` | Default empty; any non-empty exclusions must narrow target scope and be validated upstream. |
| Not currently represented | `risk` | Server-side policy classification; never accept caller-supplied risk as authoritative. |
| `policyVersion` | `policy_version` | Must exactly match active WARP GATE policy version. |
| Not currently represented | `nonce` | Fresh, unique request nonce; claimed atomically by the upstream replay store. |
| Not currently represented | `idempotency_key` | Stable per logical operation; generated/validated by trusted server workflow. |
| `traceId` | `trace_id` | Preserve end-to-end trace correlation. |
| Not currently represented | `deadline` | Explicit timezone-aware deadline; bounded by server policy. |
| Server-only credential | `credential` | Inject only inside trusted server-side WARP GATE transport; never in browser state, UI payloads, logs, or evidence records. |

The adapter's `tenantId` and `subjectId` are context values for application correlation. They do not authenticate a principal. The server transport must obtain the credential from a trusted session/identity boundary and WARP GATE must independently verify it.

## 4. Decision and execution-grant contract

The upstream decision enum is `ALLOW | DENY | REQUIRE_APPROVAL | BLOCKED`.

- `ALLOW` is necessary but not sufficient for lifecycle mutation.
- `DENY`, `REQUIRE_APPROVAL`, `BLOCKED`, malformed responses, transport failures, and missing dependencies are non-authorizing.
- A successful authorization must include a short-lived signed execution grant.
- The grant must be independently verified and atomically consumed against the exact tenant, execution, capability, action, target scope, policy version, issuer, audience, expiry, and single-use state.
- Approval is a separate, exact-request-bound verification/consumption step. It must not override a policy denial.
- Audit append failure must prevent a grant from being returned.

The existing `authorizeLifecycle` adapter already requires a matching decision record, explicit `ALLOW`, a non-empty grant, and successful `verifyAndConsumeGrant`. This fail-closed behavior is retained. No local fallback or mock-ALLOW path is permitted in runtime configuration.

## 5. CLC lifecycle contract mapping

The authoritative B07 stage progression is:

`DISCOVERY → ANALYSIS → SHAPING → OPTIMIZATION → PROVISIONING → BUILDING → TESTING → VALIDATING → CLOSED → EVOLVING → DISCOVERY`

Additional rules:

- `BLOCKED` is an interruption state, not a normal progression stage.
- A blocked lifecycle resumes only at the exact stage from which it was blocked.
- Stage skipping is rejected.
- Entering `VALIDATING` and `CLOSED` requires evidence references.
- Tenant-scoped reads/writes and optimistic version checks are mandatory.
- Lifecycle events are append-only and preserve actor, reason, evidence references, timestamp, and version.
- CLC coordinates state only; it does not execute capabilities.
- Every transition must be authorized by WARP GATE before persistence mutation.

The current Alien Mind TypeScript coordinator performs pre-authorization, subject matching, and version checks, but its `LifecycleStore` is only an interface. It does not yet enforce the complete B07 transition state machine or provide a production store. Do not claim parity with B07 until equivalent contract tests prove it.

## 6. Ownership and data-flow rules

1. WARP GATE owns identity verification, capability/target authorization, policy evaluation, approval consumption, nonce replay protection, grant issuance/verification, and authorization audit.
2. CLC owns lifecycle stage semantics, transition validation, lifecycle versions, and lifecycle history.
3. Alien Mind owns UI composition, trusted server-side adapter orchestration, board registry presentation, and correlation across the two authorities.
4. Evidence references identify provenance; they do not themselves grant permission.
5. The module registry describes ownership and capabilities; registration never grants execution authority.
6. No direct cross-domain writes. CLC state changes go through the CLC store after WARP GATE authorization.
7. No secrets or raw grants in client-visible responses, logs, fixtures, or audit payloads.
8. No browser-held service credential and no client-supplied tenant/subject authority.

## 7. Readiness gaps — implementation not yet authorized by this document

| Gap | Required evidence before runtime integration |
|---|---|
| No verified WARP GATE service endpoint established | Endpoint ownership, authenticated transport contract, health/readiness behavior, and pinned server version. |
| Trusted identity injection absent from Alien Mind runtime | Server-derived principal/session proof and credential lifecycle tests. |
| Nonce, idempotency, risk, deadline, and excluded-scope fields absent from current adapter intent | Server-side mapping tests and negative tests for replay, expired deadlines, risk escalation, and scope broadening. |
| Production grant signer/verifier not established | Vetted JOSE/KMS implementation, key rotation/revocation procedure, exact claim-binding tests. |
| Durable cross-worker replay and approval stores not established | Atomic concurrency/replay tests and exact approval-binding tests. |
| Durable tamper-evident WARP GATE audit sink not established | Append-only persistence, failure injection, and secret-redaction tests. |
| CLC production persistence adapter absent | Tenant isolation, transactionality, optimistic concurrency, append-only history, and restart tests. |
| TypeScript lifecycle parity with B07 not established | Full stage progression, block/resume, evidence gates, skip rejection, and version conflict tests. |
| Executor-side grant consumption not established for every protected handler | Per-handler integration tests proving no execution on missing, expired, replayed, or misbound grants. |

These are readiness gaps, not permission to expand the current implementation scope. Any dependency that requires a separate product, repository, branch, deployment, or production resource remains out of scope and must be separately authorized before work begins.

## 8. M1.3 acceptance gate

M1.3 contract reconciliation is complete when:

- The application intent is explicitly distinguished from the upstream WARP GATE request envelope.
- Every upstream required field has an authoritative source and mapping rule.
- Identity and credential trust boundaries are explicit.
- All four WARP GATE decisions are non-authorizing except a valid `ALLOW` accompanied by a bound, consumed grant.
- CLC stage semantics and evidence gates are documented without duplicating the CLC engine.
- Ownership, persistence, event, and audit boundaries are explicit.
- All missing runtime dependencies remain visibly AMBER and are not represented as connected.

This document satisfies the design-reconciliation deliverable only. It does not certify runtime integration, production readiness, L4 qualification, or a Green Card.

## 9. Change-control boundary

- Work remains on `feature/cosmos-five-hq-shell-v1`.
- No branch creation, branch switching, merge, pull request, deployment, database migration, or production execution.
- No source changes to the upstream WARP GATE or CLC repositories.
- No new engine, service, registry, or duplicate lifecycle implementation.
- Future runtime work requires a separate explicit scope and authorization decision after the readiness gaps are reviewed.
