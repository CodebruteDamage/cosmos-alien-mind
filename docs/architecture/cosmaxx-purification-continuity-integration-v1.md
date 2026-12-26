# COSMOS L4 Flagship — COSMAXX, PURIFICATION and Continuity Integration

Status: isolated implementation increment; draft PR; no production activation.
Date: 2026-12-26
Base: `integration/l4-flagship-candidate-v1`

## Decision

Keep one COSMOS runtime and one authorization authority. Reuse the existing COSMAXX contracts/runtime adapter, Neural Link contracts, task ledger and task ownership policy. Add only bounded PURIFICATION, continuity and persistence capabilities. Do not add another orchestrator, task owner, identity provider or authorization engine.

## Canonical responsibility boundaries

| Capability | Canonical responsibility | Explicit non-responsibility |
|---|---|---|
| COSMAXX | Compare plans and return evidence-linked recommendations | No execution, permission grants, owner reassignment, or policy changes |
| PURIFICATION | Inspect provenance, digest validity, trust state, duplicates and possible secret exposure | No deletion, silent redaction, rewriting, approval, or authorization |
| Neural Link | Store/retrieve versioned, provenance-linked memory under authenticated tenant/subject scope | No identity, approval, task ownership, or dispatch |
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
- Events and checkpoints are sequence-numbered per tenant, subject and session. Database triggers enforce contiguous sequence numbers under transaction-scoped advisory locks.
- Checkpoints record completed/pending steps, evidence references and source event IDs. The persistence adapter verifies source events belong to the same tenant, subject and session.
- Resume reconstructs state from persisted events/checkpoints, then revalidates current evidence and obtains fresh WARP GATE authorization.
- A checkpoint never carries forward an authorization grant or approval as reusable permission.
- Task ownership remains with the existing task-owner registry and lifecycle model.

## Persistence implementation

Migration `20261226_005_neural_link_continuity_purification.sql` creates:
- Versioned Neural Link records and append-only lifecycle events.
- Append-only session continuity events and checkpoints.
- Append-only PURIFICATION scan evidence.

The migration includes:
- Tenant/subject RLS for the existing conversation/message store as well as the five new evidence tables.
- Text storage for contract-defined record/event/checkpoint identifiers and memory content.
- Version-chain enforcement: version 1 is the initial record; each later version must directly supersede the prior version of the same logical key.
- Immutable-row triggers and contiguous continuity sequence triggers.
- Tenant/subject RLS policies with `FORCE ROW LEVEL SECURITY`.
- A fail-closed database-role assertion rejecting superuser or `BYPASSRLS` application connections.

Server-side adapters are implemented for Neural Link capture/retrieval, continuity event/checkpoint persistence and PURIFICATION scan-and-persist. Each adapter starts a Neon transaction, asserts a non-bypass database role, and sets `app.tenant_id` and `app.subject_id` transaction-locally from the verified server principal. Neural Link captures start unverified; memory content must exactly match the digest that passed PURIFICATION (derived summaries are not accepted by this first contract); supersession emits an immutable lifecycle event; retrieval excludes superseded versions. PURIFICATION computes results server-side, loads duplicate digests within the tenant/subject scope, stores only source digest/disposition/findings—not inspected content—and applies a database duplicate guard. Neural Link capture requires a matching PASS scan for the same tenant, subject, item, source, version and digest. Checkpoints cannot restore authorization.

## Validation evidence

- GitHub Actions validation run `51903730034` passed on head `14293dddff0bb7c925458913eecc62e855d6ad8a`: typecheck, COSMOS tests, COSMAXX tests, contract tests, lint and production build.
- Vercel preview for that head reached READY: `https://cosmos-office-preview-q3ah0nnnl-franzabid01-7525.vercel.app`.
- Migration applied to isolated Neon child branch `br-weathered-haze-b3smgq9f` in project `rough-rain-21444203`, parent `br-little-water-b3c9yc6o`.
- Database probes verified identifier/content types, append-only rejection, contiguous event/checkpoint sequences, valid memory version chaining, supersession lifecycle events, checkpoint-to-event binding, conversation/message tenant isolation, and rollback of all probe rows.
- RLS probes using a non-BYPASSRLS test role verified same-scope reads, denial of cross-tenant reads/writes, denial of unscoped reads for conversations/messages and new evidence tables, and rejection of BYPASSRLS database roles.
- Historical test branch `br-bitter-smoke-b3gx2jje` is retained for the first append-only migration iteration.

## Runtime integration increment

- The conversation API now resolves a server-side WARP GATE v1.2 provider before protected reads or creates.
- The provider builds the canonical execution envelope from the verified Better Auth principal, creates fresh request/nonce/idempotency identifiers, binds tenant/subject/resource/action scope and a short deadline, and sends the request only to the configured trusted issuer.
- The HTTP issuer adapter uses a server-only bearer token, HTTPS outside localhost development, no redirects, a five-second timeout and a 16 KiB response limit.
- The executor reuses the existing Ed25519 verifier and atomic Neon replay-consumption store. A grant must match the complete v1.2 request and be consumed once before the API is allowed.
- Missing issuer URL/token, key, issuer/audience, policy version, or database configuration leaves the provider unavailable; the conversation API remains denied. No local allow path exists.
- This is a transport contract and application wiring, not a claim that the WARP GATE issuer service is deployed or configured. The issuer must implement `POST {request: WarpGateV12Request}` and return the normalized signed v1.2 grant object before end-to-end authorization can pass.

## Isolated runtime-role provisioning evidence

- On Neon child branch `br-weathered-haze-b3smgq9f`, created group role `cosmos_runtime_app` with `NOLOGIN`, `NOSUPERUSER`, and `NOBYPASSRLS`.
- Granted only `SELECT` and `INSERT` on conversations/messages and the five Neural Link, Continuity and PURIFICATION tables.
- Granted `EXECUTE` on the tenant-role assertion and the SECURITY DEFINER replay-consumption function. The runtime role has no direct privileges on the replay-consumption table and no UPDATE/DELETE grants on append-only data.
- Catalog inspection confirmed the role flags, table grants, function grants, pinned `pg_catalog` search path and SECURITY DEFINER property.
- The role is deliberately NOLOGIN. No login credential or secret was issued, and no production environment variable was changed. A separate non-BYPASSRLS login principal must be provisioned through the deployment secret manager and granted membership in this role before runtime-driver integration testing.

## Governed workflow runtime integration

- `runGovernedWorkflow` is the single host entrypoint over the existing sequential workflow executor; it does not create another orchestrator or task owner.
- Every step is authorized through a host-built WARP GATE v1.2 envelope. The envelope binds the verified principal, task/workflow/step, exact parameter digest, action, risk, tenant/subject, capability and capability-specific objective/session/source scope.
- The existing Ed25519 verifier and Neon single-use replay store verify and consume the signed grant before the registered handler is called.
- The workflow executor now awaits a durable event sink. If continuity event/checkpoint persistence fails, execution blocks. A persistence failure is not treated as a retryable handler failure.
- Runtime events and checkpoints are appended through the existing Continuity store. Checkpoints are written after workflow start, each verified step and terminal outcomes. Resume revalidates that every referenced source event still exists in the same tenant, subject and session.
- Built-in bounded capabilities are registered for Neural Link retrieval, Continuity resume and PURIFICATION scan. Neural Link retrieval excludes untrusted memory classes. PURIFICATION treats caller-supplied content as unverified, stores only digest/findings, and therefore cannot produce PASS or authorize memory capture.
- No Neural Link capture/promotion handler is registered. Memory capture requires a separately approved governance and trust-source design. High/critical-risk and destructive workflow steps are blocked before consuming a WARP GATE grant.
- The workflow runtime remains sequential, and only explicitly registered server-side handlers execute. There is no model-generated code execution.

## Activation gates

Before application use:
1. Confirm canonical Neon project/branch mapping with the application deployment.
2. Provision a least-privilege runtime database role without superuser or BYPASSRLS, and configure the application secret manager to use it.
3. Verify tenant/subject context propagation and reset behavior across pooled connections using the actual deployment driver.
4. Complete retention/deletion policy, backup/restore and migration rollback review.
5. Integrate adapters into server routes only behind authenticated identity and exact-scope WARP GATE authorization.
6. Complete independent security review before production migration or deployment.

## Current known blockers

- The adapters are not yet wired into end-user API routes or the full COSMOS task execution path.
- Production WARP GATE issuer/identity binding, key management, approval service, durable audit and production runtime credentials remain unconfigured.
- Production must use separate `AUTH_DATABASE_URL` and `COSMOS_RUNTIME_DATABASE_URL` credentials; the latter must map to a non-login role's scoped grants through a secret-managed login principal. The isolated branch has a NOLOGIN runtime role and catalog-verified grants, but no login credential.
- Production database role/grants and production RLS context are not provisioned.
- Canonical production Neon project mapping remains unconfirmed.
- Local workstation regression has not been run in this increment.
- This PR is still draft and unmerged. No production migration, credential activation or deployment has occurred.
- L4 certification is withheld until all seven COSMOS domains have reproducible measured evidence and independent review.
