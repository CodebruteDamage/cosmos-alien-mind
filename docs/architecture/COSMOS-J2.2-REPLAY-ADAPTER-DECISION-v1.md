# COSMOS J2.2 — Replay Adapter Decision Record v1

**Status:** Discovery complete; implementation contract proposed; security and persistence qualification pending.  
**Branch:** `cosmos/jarvis-l4-reconciled-v1`  
**Scope:** Design decision only. No database migration, runtime write, secret change, deployment, or production activation.

## 1. Discovery evidence

The JARVIS branch already contains a Neon Postgres server-side client in `lib/db.ts`. It uses `@neondatabase/serverless` and selects `COSMOS_RUNTIME_DATABASE_URL` for production runtime access. The existing SQL schema is `db/schema.sql`.

The repository contains a Neon-backed WARP GATE grant/nonce replay store (`lib/cosmos/warp-gate-neon-replay-store.ts`) and its dedicated migration (`db/migrations/20261220_004_warp_gate_grant_replay_protection.sql`). This protects single-use signed authorization grants; it is not a trusted-event ingress claim adapter and must not be repurposed as one. No trusted-event replay/claim table or durable trusted-event reconciliation store was found in the inspected files. The base `db/schema.sql` defines conversations/messages only; additional schema objects are introduced through additive migrations.

Relevant existing contracts:
- `lib/db.ts`: canonical server-side Neon client and runtime environment-variable boundary.
- `db/schema.sql`: current PostgreSQL schema; no replay persistence objects.
- `lib/cosmos/trusted-event-ingress.ts`: injected `claimEvent` and `releaseEventClaim` ports using opaque claim tokens.
- `docs/architecture/COSMOS-TRUSTED-EVENT-INGRESS-v1.md`: host responsibilities and recovery requirements.

## 2. Architecture decision

Use the repository's existing Neon Postgres service as the **candidate canonical persistence backend** for J2.2. Do not introduce another database, replay engine, broker, or persistence client.

This is a backend-selection decision, not authorization to write to a database. The adapter must use the existing server-only database access boundary and must not expose database credentials or add a public unauthenticated endpoint.


## 2A. Existing persistence patterns and canonical-service boundary

Further branch inspection found existing Neon-backed stores:
- `lib/continuity/neon-store.ts` uses `getSql().transaction([...])` for fixed, predetermined query batches, with tenant/subject session settings and database-enforced constraints.
- `lib/neural-link/neon-store.ts` uses the same transaction pattern for memory capture and retrieval.
- `lib/cosmos/warp-gate-neon-replay-store.ts` delegates atomic single-use grant consumption to the database function `cosmos_consume_warp_gate_grant`; its scope is signed WARP GATE grant/nonce replay protection, not trusted-event replay claims.
- `lib/canonical-evidence-adapter.ts` defines a B06 `append_verified` host port, but explicitly provides only an interface. It is not a concrete transport or audit append service.

**Decision refinement:** J2.2 should follow the established server-side Neon access boundary and fixed-batch transaction pattern where applicable, but create a separate trusted-event claim contract. Do not reuse the WARP GATE grant replay function/table because its identity, lifecycle, and authorization semantics differ.

**Unresolved blocker:** The inspected branch does not expose a concrete canonical audit append service for the `appendAudit` port in trusted-event ingress. B06 evidence append is a separate evidence capability and must not be silently treated as the trusted-event audit authority. Identify the canonical audit owner and contract before implementing the ingress adapter.

## 3. Required additive persistence contract

A future migration may introduce a dedicated replay-claim table with, at minimum:
- tenant, source, and event identity;
- opaque claim-token digest (never persist or log the raw token);
- lifecycle state distinguishing pending, accepted, rejected, released, and reconciliation-required;
- lease expiry and creation/update timestamps;
- uniqueness on the tenant/source/event identity;
- indexes supporting expiry scans and reconciliation.

A separate durable reconciliation/dead-letter record may be required if lifecycle history cannot be represented safely in the claim row. Avoid duplicating audit authority: accepted/rejected event audit remains owned by the existing canonical audit service once identified. Do not create a competing audit log.

## 4. Atomicity requirements

The production adapter must prove, through database-backed concurrency tests:
1. Only one concurrent claimant wins for a tenant/source/event tuple.
2. A release succeeds only when the supplied token matches the active, uncommitted claim.
3. A stale token cannot release a newer lease.
4. Accepted/rejected finalization and claim state transition cannot produce a replay window.
5. Expired claims enter a recoverable state without silently permitting duplicate processing.
6. Audit-append success followed by ATTENTION failure enters durable reconciliation; it must not be treated as a fresh event.
7. Database errors fail closed and do not disclose SQL, connection strings, or provider internals.

The implementation must select and document a transaction strategy supported by the installed Neon driver/runtime. Do not assume multi-statement atomicity from independent HTTP queries.


## 4A. Neon driver transaction decision (verified)

The branch's `lib/db.ts` creates its client with `neon(connectionString)` from `@neondatabase/serverless`. This is the HTTP query-function path, not a `Pool` or `Client` session.

Neon's current official driver documentation distinguishes:
- HTTP `sql.transaction([...])`: multiple predetermined queries in one non-interactive transaction.
- WebSocket `Pool`/`Client`: session support and interactive transactions where application logic needs to inspect intermediate results before deciding the next query.

Therefore:
1. Do not implement claim/release as independent HTTP requests and assume they are atomic.
2. Prefer a single PostgreSQL statement for each concurrency-critical compare-and-set transition where practical (unique constraint plus conditional `INSERT ... ON CONFLICT` / `UPDATE ... WHERE ... RETURNING` semantics must be proven by tests).
3. Use HTTP `sql.transaction()` only when the complete query batch is known before execution and does not require application-side branching between statements.
4. If the adapter genuinely requires interactive transaction control, explicitly evaluate a request-scoped WebSocket `Pool`/`Client` implementation and its Vercel runtime compatibility, lifecycle cleanup, and connection behavior before changing the shared database client.
5. Verify the exact installed package version from the repository lockfile before coding. The package range alone is not an exact runtime-version guarantee.

This resolves the transport question at the API-capability level; it does not prove the repository's exact installed driver version, deployed runtime behavior, database isolation behavior, or a correct replay algorithm.

Official reference: https://neon.com/docs/serverless/serverless-driver

## 5. Security and governance gates

Before implementation:
- Identify the canonical audit append service and its idempotency contract.
- Confirm the intended Neon project/database and least-privilege runtime role through approved configuration metadata; never request or print secrets.
- Confirm schema migration ownership and rollback procedure.
- Confirm whether production authentication and tenant isolation are active. Existing repository documentation says the MVP was not yet production-ready for multi-user use; this must be reconciled before any production event ingress.
- Obtain WARP GATE authorization for protected database writes and any production activation.

## 6. Explicit non-goals

This record does not:
- apply a migration or connect to a live database;
- create a second audit system, event broker, or replay engine;
- enable live event sources;
- grant WARP GATE capabilities or action execution authority;
- authorize PR merge, production deployment, or production data mutation.

## 7. Exit criteria for J2.2 GREEN

J2.2 can be marked GREEN only after the adapter and migration are implemented on the branch, code review is complete, database-backed concurrency/recovery tests pass against an isolated test database, CI passes on the resulting commit, and security review verifies the audit and tenant boundaries. Production remains a separate authorization gate.


## 2B. Audit-owner inventory (branch-wide tree review)

A recursive inventory of the exact J2.2 head was filtered for audit, evidence, event, identity, authentication, and purification paths. The relevant persisted event/evidence structures are purpose-bound:

- `cosmos_task_events` in `db/migrations/20261128_003_cosmos_governed_task_runtime.sql` records task state transitions and is linked to `cosmos_tasks`.
- `cosmos_warp_gate_decisions` in the same migration records authorization decisions and grant references; it is not a general event audit sink.
- `cosmos_neural_memory_events`, `cosmos_session_continuity_events`, and `cosmos_purification_scans` in `db/migrations/20261226_005_neural_link_continuity_purification.sql` record memory, session, and purification lifecycle evidence respectively.
- These tables have append-only protections and tenant/subject scoping, but their schemas and ownership are specific to their respective domains. Reusing any of them for trusted-event ingress audit would conflate distinct record types and lifecycle contracts.
- `lib/canonical-evidence-adapter.ts` delegates to an injected B06 `appendVerified` port. Its source explicitly states that the port is only an interface and is not a concrete transport or verifier.
- The branch tree contains the trusted-event ingress interface and tests, but no concrete trusted-event audit append implementation, audit service client, or dedicated trusted-event audit table was identified.

**Audit-owner finding:** The canonical trusted-event audit owner remains unidentified. This is a hard J2.2 implementation dependency, not a reason to create a second audit log. The next implementation step is blocked until the owner and its append/idempotency contract are explicitly established in the architecture.

This inventory is based on the committed branch tree and inspected migration/source contents; it does not establish what may exist in an external service or an uninspected database environment.


## 2C. Cross-repository B06 evidence foundation — verified boundary

The P4.4 assessment points to the private repository `CodebruteDamage/cosmos-cyber-sec-ops` and its B06 evidence foundation. The linked repository and pull requests were inspected directly:

- B06 PR #4, `B06 — Evidence Engine + State Engine Foundation`, describes tenant-scoped SQLite execution state, append-only evidence records, content hashes, and a per-tenant hash chain. Its stated limits are single-node reference persistence, no distributed leases/queues, no external immutable audit anchoring, and no production integration. PR #4 remains open and unmerged in the inspected state.
- B06 PR #7, `B06: Canonical evidence correlation and trusted provenance boundary`, adds correlation metadata and a trusted-host `append_verified` ingestion path. Its stated validation is 56 Python unit tests and compileall; verifier tests use test doubles. It explicitly leaves real signature verification, issuer/key management, source authentication, revocation, replay prevention, and atomicity between receipt verification and SQLite persistence to the host. PR #7 remains open and unmerged in the inspected state.
- The P4.4 assessment identifies an authenticated service/transport from the TypeScript workflow runtime to the B06 store as a required integration step, and says no P4 evidence adapter has been implemented.

**Refined ownership conclusion:** B06 is the identified canonical evidence persistence foundation for the P4 integration. It is not yet a production-qualified distributed audit service, and the available contracts do not establish that its evidence append operation is the authoritative accepted/rejected trusted-event audit sink required by J2.2. The TypeScript B06 adapter remains an injected port, not a deployed transport. Do not implement a duplicate evidence store in JARVIS, and do not silently treat B06 evidence append as trusted-event audit without an explicit cross-project contract decision.

### Required cross-project resolution

Before J2.2 adapter implementation, reconcile the following with B06/P4 owners:
1. Whether accepted and rejected trusted-event decisions are to be represented as B06 evidence records, distinct event-audit records, or both, with explicit authority and correlation semantics.
2. Authenticated, tenant-scoped TypeScript-to-B06 transport and service identity; no direct SQLite sharing across runtimes.
3. Idempotency key and receipt contract binding tenant, source, event ID, correlation, decision, evidence references, and content digest.
4. How replay-claim finalization and B06 append outcomes are reconciled across two persistence boundaries without a false exactly-once guarantee.
5. Production-grade shared persistence, backup/restore, concurrency, immutable anchoring, and cryptographic verifier requirements before live ingress.

Until those contracts are agreed and tested, J2.2 remains AMBER. This is a cross-project integration dependency, not permission to add a parallel audit/evidence engine.


## 2D. Contract-level compatibility review (exact source inspection)

The JARVIS ingress and B06 APIs were compared at source level on the inspected branch heads. They are **not directly wire-compatible**:

1. JARVIS TrustedEventIngressPorts.appendAudit supplies an accepted/rejected decision, reason, tenant/subject/source/event IDs, digest, evidence references, event time, and correlation ID. It does not supply an execution ID, raw evidence content bytes, source revision, task ID, workflow ID, or step ID.
2. B06 EvidenceStore.append_verified requires an existing tenant-scoped execution ID, source revision, content bytes, claim, evidence type, and optional-but-all-or-none correlation tuple (correlation_id, task_id, workflow_id, step_id). Its storage path checks that the referenced execution exists for the tenant.
3. B06's trusted provenance verifier binds a receipt to tenant, execution, source, source revision, SHA-256 content digest, and correlation fields. It does not accept JARVIS's event-decision tuple as a substitute for those bindings.
4. JARVIS lib/canonical-evidence-adapter.ts is a typed adapter around an injected CanonicalEvidencePort; its own documentation states it does not implement transport authentication or provenance cryptography. It cannot be treated as an operational TypeScript-to-B06 connection.
5. B06's current SQLite store is explicitly single-node reference persistence. The append_verified unit test injects a test verifier double; this is not proof of production signature verification or a distributed audit guarantee.

**Compatibility decision:** Do not wire appendAudit directly to appendCanonicalEvidence by fabricating an execution ID, evidence content, source revision, or task/workflow correlation. That would misrepresent the record and weaken provenance. The two interfaces need an explicit event-to-execution mapping and a contract for what constitutes the auditable evidence payload.

### Minimum cross-project contract proposal

Before an implementation is started, the owners must approve one of these explicit models:

- **Model A — Event decisions are B06 evidence:** define a real execution association, canonical serialized event-decision content, immutable source revision, and complete correlation tuple. Specify how rejected decisions that have no existing execution are represented without creating fake executions.
- **Model B — Separate event audit authority:** name the existing canonical audit owner/service for accepted and rejected ingress decisions. B06 remains the evidence store, referenced by evidence IDs and correlation IDs; no parallel audit service is created in JARVIS.
- **Model C — Both, with clear separation:** canonical event audit records the decision and idempotency outcome; B06 stores evidence payloads and provenance receipts. Specify ordering, idempotency, and reconciliation across both stores.

All models require authenticated service-to-service transport, tenant authorization, receipt idempotency, durable reconciliation for partial success, and explicit failure semantics. No exactly-once claim may be made across independent persistence boundaries without a demonstrated protocol.

**Current finding:** Model B or C is the safer fit to the observed interfaces; Model A is not ready because the ingress contract does not provide the required execution/evidence bindings. This is an architecture recommendation, not an implementation approval. J2.2 remains AMBER.
