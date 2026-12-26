# COSMOS L4 Flagship — COSMAXX, PURIFICATION and Continuity Integration

Status: implementation increment on isolated branch; not merged or production activated.
Date: 2026-12-26
Base: `integration/l4-flagship-candidate-v1`

## Decision

Keep one COSMOS runtime and one authorization authority. Reuse the existing COSMAXX contracts/runtime adapter and Neural Link contracts. Add only two missing bounded capabilities in this increment: a deterministic PURIFICATION inspection capability under the Scan Module, and session continuity contracts separate from task lifecycle ownership.

## Canonical responsibility boundaries

| Capability | Canonical responsibility | Explicit non-responsibility |
|---|---|---|
| COSMAXX | Compare plans and return evidence-linked recommendations | No execution, permission grants, owner reassignment, or policy changes |
| PURIFICATION | Inspect provenance, digest validity, trust state, duplicates and possible secret exposure | No deletion, silent redaction, rewriting, approval, or authorization |
| Neural Link | Store/retrieve versioned, provenance-linked memory under trusted tenant/subject scope | No identity, approval, task ownership, or dispatch |
| Continuity | Persist session events/checkpoints and support deterministic resume | No new task owner, provider, orchestrator, or grant authority |
| C-INSPECTOR | Independently verify code, data, tests and evidence | Must not certify its own implementation |
| WARP GATE | Sole authorization and policy enforcement authority | No model or optimizer may bypass it |

## PURIFICATION disposition

- PASS: no deterministic finding.
- REVIEW_REQUIRED: duplicate digest or superseded evidence; preserve the original.
- QUARANTINE: invalid provenance/digest/timestamp, unverified/rejected source, or possible secret pattern.
- Findings return item references and reason codes, not source content.
- A possible-secret match is heuristic and requires human/security review; it is not proof.
- The capability is read-only and cannot delete, rewrite, sanitize, or approve data.

## Continuity model

- Context windows are transient; durable session state lives in versioned checkpoints and append-only events.
- Events are sequence-numbered per tenant, subject and session.
- Checkpoints record completed/pending steps, evidence references and source event IDs.
- Resume must reconstruct state from trusted persisted events/checkpoints, then revalidate current evidence and WARP GATE authorization.
- A checkpoint never carries forward an authorization grant or approval as reusable permission.
- Task ownership remains with the existing task-owner registry and lifecycle model.

## Persistence preparation

Migration `20261226_005_neural_link_continuity_purification.sql` creates separate Neural Link records/events, session events/checkpoints and purification scan evidence. It is prepared but not applied. It intentionally does not create embeddings, provider credentials, RLS policies, runtime roles or production grants.

Before any database application:
1. Confirm the canonical Neon project and branch mapping with the application deployment.
2. Create an isolated database branch from the confirmed source branch.
3. Review schema compatibility, tenant/subject context, connection-pool reset semantics and RLS policy.
4. Run migration on the isolated branch only; validate idempotence and rollback/restore.
5. Run isolation, append-only, retention, concurrency and recovery tests.
6. Obtain independent security review before any production migration.

## Acceptance gates

- No duplicate COSMAXX or authorization engine.
- No cross-tenant or cross-subject memory retrieval.
- No memory item becomes trusted solely because it was summarized.
- No checkpoint restores expired approval or stale WARP GATE grant.
- Continuity sequence is contiguous and append-only.
- PURIFICATION preserves original evidence and emits deterministic findings.
- Every consequential action obtains a fresh exact-scope WARP GATE decision.
- Full typecheck, tests, lint, production build and independent review pass.
- L4 certification is withheld until all seven COSMOS domains have measured evidence.

## Current known blockers

- Production WARP GATE issuer/identity binding, key management, atomic grant replay store, approval service and durable audit integration remain incomplete.
- Neural Link persistence is designed but requires trusted runtime adapters and privacy/RLS review.
- The migration has not been applied.
- Local workstation regression has not been run in this increment.
- This branch is not merged; production remains unchanged.
