# COSMOS One-Shot Build Orchestration (OSBO) v1.0

Status: implementation increment; non-production; not a production activation grant.

## Purpose

OSBO coordinates one approved build campaign across existing COSMOS capabilities. It is not a new task ledger, execution engine, authorization authority, evidence store, benchmark implementation, or certification authority.

Existing ownership remains authoritative:
- Task Ledger: task lifecycle and persistence.
- Task Ownership: owner/provider assignment.
- CRAFT: blocker diagnosis and remediation routing.
- WARP GATE: authorization authority.
- Evidence Engine: evidence provenance and integrity.
- METR: benchmark methodology and measurements.
- CUGC: certification assessment.
- Human Gate: final qualification decision.

## Campaign

Campaign ID: COSMOS-GREEN-INTEGRATION-OSBO-001

| Order | Work package | Exit evidence |
|---|---|---|
| 00 | Repository and environment prescan | Commit, branch, dependency inventory and duplicate scan |
| 01 | Trusted issuer and signing-key provisioning | Verified issuer, audience, key provenance, rotation and revocation process |
| 02 | Identity and tenant binding | Authenticated actor, active membership, tenant context and role evidence |
| 03 | Approval, revocation and audit integration | Authoritative approval lookup, revocation behavior and durable audit reference |
| 04 | Replay store and persistence qualification | Isolated migration test, runtime-role test and atomic single-use proof |
| 05 | Provider registry and dispatch binding | Attested provider and grant-bound dispatch proof |
| 06 | GREEN Card lifecycle integration | Existing Task Ledger and CUGC contracts reused; no parallel registry |
| 07 | Adversarial and recovery verification | Deny-path, expiry, replay, tenant-isolation, outage, retry and rollback results |
| 08 | METR and CUGC assessment | Versioned measurements and evidence-backed assessment |
| 09 | Human Gate | Consolidated GREEN / AMBER / RED / GREY decision |

## Orchestration contract

The implementation validates dependency graphs and identifies scheduling candidates. It does not mutate state, authorize, persist or dispatch tasks. Callers must persist lifecycle transitions through the existing Task Ledger and resolve ownership through Task Ownership.

A task is a scheduling candidate only when every dependency is passed. Failed, blocked, running, skipped or absent dependencies do not satisfy the dependency gate. Scheduling eligibility is not execution permission.

The planner deliberately cannot accept authorization objects. Protected operations (database migrations, protected merges and production deployments) always remain blocked at this layer. A trusted execution host must independently verify the exact operation-, task-, actor-, tenant-, scope- and parameter-bound WARP GATE grant immediately before execution, including issuer/signature, expiry, revocation and replay controls. Approval for one operation is not reusable for another.

## State and recovery

The planner is stateless. Durable campaign state remains in the existing Task Ledger and event persistence. Resume from the last committed event/checkpoint; never replay a side effect without checking idempotency and current authorization.

- Missing, denied, expired, revoked or mismatched authorization: block.
- Execution failure: route diagnosis through CRAFT.
- Verification failure: task remains non-passed until correction and re-verification.
- Benchmark regression: block promotion.
- Provider outage: fail closed; no local policy fallback.
- Recovery: reconcile persisted state and obtain fresh authorization where required.

## Acceptance criteria

- [ ] Dependency graph has no duplicate IDs, unknown dependencies or cycles.
- [ ] Every task has observable acceptance criteria.
- [ ] Existing task lifecycle and persistence remain authoritative.
- [ ] Client/model input cannot provide authorization grants.
- [ ] Protected operations require separate trusted-host authorization.
- [ ] Tenant isolation and least-privilege database role are tested in the intended non-production environment.
- [ ] Replay prevention is proven against the actual database adapter, not only an in-memory fake.
- [ ] Every passed task has evidence references and source commit/version.
- [ ] METR and CUGC claims are supported by reproducible results.
- [ ] Human Gate records qualification; it does not silently authorize deployment.

## External prerequisites

This repository change does not provision the WARP GATE issuer, service credential, public key, key rotation/revocation service, approval authority, production database or provider attestations. These must be supplied and independently verified. No migration, protected merge or production deployment is performed by this change.

## Implementation boundary

This increment supplies a stateless orchestration planner and tests. It is not evidence that the complete GREEN integration campaign has executed. Full campaign qualification requires the external prerequisites and runtime integration tests listed above.
## Two-line modular execution

Both build lines reuse one 15-stage lifecycle; no second lifecycle engine or authority is introduced. The canonical build-line registry and lifecycle are owned by `lib/cosmos/osbo-campaign.ts`; do not recreate them in a parallel module or registry.

### Line A — Trusted Runtime and Authorization
**Blockers:** A1 trusted issuer/key/rotation/revocation provisioning; A2 verified identity and active-membership role/scope mapping; A3 tenant/subject context and runtime-role RLS proof; A4 durable lifecycle/audit persistence and atomic replay proof; A5 provider attestation and exact grant-bound dispatch.

**Non-blocker:** A6 local adversarial fixtures for malformed claims, mismatch, expiry and replay.

### Line B — OSBO Lifecycle and Assurance
**Blockers:** B1 successful CI on the current PR head; B2 integration with the existing Task Ledger; B4 immutable evidence provenance; B5 reproducible METR-aligned results and CUGC assessment; B6 final cross-line Human Gate.

**Non-blockers:** B3 CRAFT recovery taxonomy/tests using existing CRAFT; B7 operator documentation and handoff.

### Parallelism and release rule
A6, B3 and B7 can progress independently while Line A external prerequisites are pending. Line B cannot complete certification or Human Gate until Line A supplies trusted-runtime evidence. The shared lifecycle, Task Ledger, WARP GATE, Evidence Engine, METR and CUGC remain single authorities. No migration, protected merge, production deployment or permission expansion is authorized by this plan.

## CRAFT recovery routing implementation

The OSBO layer classifies failure signals and routes them to existing governance behavior; it does not execute recovery or create a second CRAFT engine.

- Authorization denied/expired/revoked → HALT; no retry.
- Provider unavailable → FAIL_CLOSED; retry only after provider health and fresh authorization validation.
- Invalid plan → REPAIR_PLAN after correction.
- Missing dependency → WAIT_DEPENDENCY until passed evidence exists.
- Execution failure → CRAFT_DIAGNOSE; verify idempotency and authorization before any retry.
- Verification failure → REWORK_AND_REVERIFY.
- Benchmark regression → BLOCK_PROMOTION.
- Unknown failure → MANUAL_REVIEW.

Every route requires evidence appropriate to the failure. Classification is not execution permission.


## B4 canonical evidence binding increment

OSBO now exposes a narrow binding check over the existing canonical Evidence adapter's `PersistedEvidenceReceipt`. The check requires the receipt's evidence ID, task, tenant, workflow, step and immutable source revision to match the expected checkpoint, and requires verified provenance, content digest, verifier identity, verification receipt and timestamp.

The canonical Evidence adapter remains responsible for schema validation and the trusted B06 port remains responsible for authentication, WARP GATE scope enforcement and provenance verification. OSBO does not persist evidence or establish trust. The source revision supplied to the binding check must be resolved by the trusted caller from the immutable source commit/version.

Local tests cover tenant/task substitution, source-revision mismatch, missing verifier/receipt, unverified provenance and malformed digest. This is contract-level evidence binding only; B4 remains open until the trusted B06 append path, append-only audit linkage and runtime tamper/omission tests are proven in the intended non-production environment.

## A6 adversarial verifier test increment

The existing Ed25519 WARP GATE verifier test suite now additionally exercises exact claim-binding mismatch, future-issued grants, non-single-use grants and replay-store failure. These tests use generated local Ed25519 keys and a deterministic replay-store fixture. They do not provision or validate the external production issuer, nor prove atomic replay behavior against the live Neon adapter.
