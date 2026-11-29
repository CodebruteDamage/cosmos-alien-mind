# COSMOS Neural Link — Persistence and Threat/Privacy Design v1

- **Status:** Proposed; design only, not an executable migration
- **Workstream:** M6 — L4/L5 Autonomous Task Orchestration
- **Repository:** CodebruteDamage/cosmos-alien-mind
- **Target branch:** `cosmos/m6-governed-provisioning-integration-v1`
- **Related:** ADR `docs/architecture/cosmos-neural-link-adr-v1.md`; issue #24
- **Prerequisite:** NL1 contracts and pure-policy tests pass CI
- **Approval state:** No database or runtime approval granted

## 1. Purpose and boundary

Define a storage design for Neural Link's versioned, provenance-preserving memory records. This document is a proposal for review. It does not create or alter database objects, run SQL, configure credentials, or enable retrieval.

Neural Link remains advisory context. It is not an identity provider, WARP GATE policy engine, approval authority, task owner registry, or dispatcher. Every protected operation must independently obtain and verify a current WARP GATE decision at the point of action.

## 2. Persistence decision proposal

Use the existing PostgreSQL/Neon platform only after schema, privacy, and operational review. Keep memory data in dedicated tables; do not overload conversation, message, task, task-event, authorization-decision, or outbox tables.

Proposed logical tables:

### 2.1 `cosmos_neural_memory_records`

One immutable row per record version.

| Column | Proposed type | Requirement |
|---|---|---|
| `tenant_id` | TEXT | Required; trusted server context |
| `subject_id` | TEXT | Required; trusted server context |
| `record_id` | UUID | Immutable primary identifier |
| `schema_version` | INTEGER | Must equal supported schema version |
| `objective_id` | TEXT | Nullable only for approved user-level knowledge |
| `memory_class` | TEXT | Check against four contract classes |
| `content` | JSONB | Bounded typed payload; no credentials/secrets |
| `provenance` | JSONB | Required source identity/version/time/digest |
| `trust_state` | TEXT | Check against supported trust states |
| `confidence` | JSONB | Optional calibrated score and method/version |
| `observed_at` | TIMESTAMPTZ | Required |
| `expires_at` | TIMESTAMPTZ | Optional |
| `retention_class` | TEXT | Required policy key |
| `created_at` | TIMESTAMPTZ | Server timestamp |
| `created_by` | TEXT | Trusted actor reference |
| `record_version` | INTEGER | Positive monotonic version per logical record |
| `supersedes_record_id` | UUID | Optional prior record reference |
| `sensitivity_label` | TEXT | Check public/internal/confidential/restricted |

Proposed primary key: `(tenant_id, subject_id, record_id)`. Enforce uniqueness for a logical record version using a separately defined stable logical key plus `record_version`; the exact logical-key strategy must be confirmed before SQL is authored. Use a composite foreign key for supersession so a record cannot supersede another tenant's record.

### 2.2 `cosmos_neural_memory_events`

Append-only lifecycle events: captured, reviewed, approved, rejected, superseded, withdrawn, expired, and deletion-requested. Each event records tenant/subject scope, record ID, actor, event type, reason, timestamp, correlation ID, policy version, and evidence references. The table must not permit application-level UPDATE or DELETE. Corrections append a new record version and event; they do not rewrite prior content.

### 2.3 Optional derived-index store — deferred

Embeddings, search vectors, cached summaries, and ranking features are derived data, not authoritative memory records. Do not add them in the first persistence migration. If later required, store source record/version references, model/provider/version, creation time, and deletion linkage. Derived data inherits source trust and sensitivity restrictions.

## 3. Tenant and subject isolation

- Derive tenant and subject identifiers from the authenticated server-side principal; never trust identifiers supplied by model output or a caller-controlled retrieval query.
- Every read and write query must include tenant and subject predicates. Objective scope is an additional exact-match constraint.
- Filter scope before full-text search, vector ranking, pagination, or relevance scoring.
- Use composite keys and foreign keys to prevent cross-tenant supersession or event references.
- Evaluate PostgreSQL row-level security (RLS) as defense in depth. Do not treat RLS as a replacement for application authorization. Before enabling it, prove that the pooled Neon connection reliably sets and clears transaction-local tenant/subject context and cannot leak context across pooled requests.
- Cross-subject sharing is out of initial scope. A later design must define a separate, verified sharing-grant model; no implicit team or household visibility.

## 4. Indexing and query shape

Initial indexes should support isolation-first retrieval:
1. B-tree on `(tenant_id, subject_id, objective_id, memory_class, trust_state, observed_at DESC)`.
2. B-tree on `(tenant_id, subject_id, record_id, record_version DESC)` for version history.
3. B-tree on `(tenant_id, subject_id, expires_at)` for retention processing, with an appropriate partial predicate for non-null expiry.
4. Unique/indexed event lookup on `(tenant_id, subject_id, record_id, created_at, event_id)`.

Do not add vector indexes until a measured retrieval workload and privacy review justify them. Bound query length, result count, page size, and execution time. Avoid logging memory content or raw search queries by default.

## 5. Retention, correction, and deletion

Retention is class-specific and must be configured by an approved policy schedule before production use. This proposal intentionally does not invent retention durations.

- `APPROVED_KNOWLEDGE`: retain while purpose and approval remain valid; support explicit withdrawal.
- `TASK_CONTEXT`: retain according to task/audit requirements; expire ephemeral session context.
- `EXTERNAL_EVIDENCE`: retain only permitted source references, digests, metadata, and excerpts.
- `UNTRUSTED_INPUT`: shortest practical retention; avoid retaining sensitive raw content.

A retention worker, if approved later, must be idempotent, tenant-scoped, auditable, and dry-run capable. It must not delete legally required audit evidence. Define whether content is hard-deleted, cryptographically erased, or minimized while preserving required audit metadata only after legal/privacy review. Deletion requests require a documented conflict-resolution path where retention obligations apply.

## 6. Security and privacy threat assessment

| Threat | Impact | Proposed control | Residual concern |
|---|---|---|---|
| Cross-tenant query or IDOR | Disclosure across tenants | Trusted scope injection, tenant-first predicates, composite keys/FKs, isolation tests, evaluate RLS | Connection-pool context correctness |
| Cross-subject leakage | Disclosure of another subject's memory | Exact subject predicate; no sharing by default | Delegated access requires separate design |
| Prompt injection in stored content | Unsafe instructions influence model/tool behavior | Treat all retrieved content as data; preserve source trust; never feed as policy; no tool permission from memory | Model may still over-trust summarized context |
| Forged provenance | False facts appear authoritative | Server-created provenance, source verification, digest, immutable event trail | External source authenticity/freshness remains domain-specific |
| Stale or conflicting memory | Incorrect decisions | Explicit freshness state, conflict visibility, authoritative revalidation | Freshness thresholds need policy owners |
| Secret/PII over-collection | Exposure and retention risk | Content schema limits, secret scanning/redaction, sensitivity labels, minimum collection | False negatives in detection |
| Privilege escalation through memory | Memory becomes shadow authorization | No grants/approvals/ownership/dispatch fields; WARP GATE check at action time | Integration review must enforce boundary |
| Database compromise/backups | Bulk disclosure | TLS, provider encryption at rest, least-privilege DB roles, backup controls, key management review | Provider-level and operational access |
| Malicious or accidental mutation | Loss of audit integrity | Append-only event table, restricted DB role, mutation guards, versioned correction | Privileged DB operators remain trusted |
| Resource exhaustion | Cost/availability degradation | Bounded content/query/result size, indexes, timeouts, quotas | Workload limits need measurement |
| Retention worker defect | Premature deletion or indefinite retention | Dry-run, idempotency, policy version, audit events, staged rollout | Requires operational runbook |

## 7. Data minimization and operational controls

- Prohibit passwords, API keys, access tokens, private keys, recovery codes, and other authentication secrets in content.
- Collect only information necessary for the declared objective and purpose.
- Apply sensitivity labels and enforce class/purpose-specific retrieval restrictions.
- Encrypt in transit and use the database provider's encryption at rest; separately review field-level encryption/key ownership for restricted content before enabling that class.
- Separate application read/write roles from migration/owner roles. Runtime role must not own tables or bypass RLS.
- Keep content out of logs, metrics labels, exception messages, and analytics events. Use opaque IDs and correlation IDs.
- Establish backup retention, restore testing, incident response, access review, and data-subject request procedures before production.
- Do not use memory content for model training or unrelated secondary purposes without a separate legal basis and explicit governance decision.

## 8. Migration sequencing and rollback

A future migration should be additive and limited to the two authoritative tables and required indexes/constraints. It must not create principals, grants, WARP GATE decisions, providers, outbox rows, or dispatch triggers.

Before any migration:
1. Confirm target Neon project/environment and schema ownership.
2. Obtain schema review and privacy/security sign-off.
3. Confirm logical record identity/versioning and retention schedule.
4. Confirm role grants, RLS design, pooled-connection behavior, and isolation tests.
5. Produce an executable migration plus rollback/forward-fix plan.
6. Run against disposable test database and inspect query plans.
7. Obtain explicit approval for the target environment and execution window.

Rollback must disable new writes first, preserve audit evidence, and avoid destructive table drops where records may exist. A forward fix or controlled quarantine is preferred over destructive rollback after data capture.

## 9. Required NL2 acceptance evidence

- [ ] Logical key and record-version uniqueness finalized.
- [ ] Retention durations and deletion/withdrawal semantics approved per class.
- [ ] RLS decision documented and pooled-connection isolation proven.
- [ ] Database role matrix and least-privilege grants reviewed.
- [ ] Content limits, secret/PII handling, and sensitivity policy specified.
- [ ] Threat model reviewed by an independent reviewer.
- [ ] Additive migration and rollback plan reviewed (proposal only).
- [ ] Isolation, append-only, retention, concurrency, and query-bound tests specified.
- [ ] No WARP GATE authority, task ownership, approval, or dispatch behavior added.
- [ ] Explicit migration approval remains a separate gate.

## 10. Open decisions

1. What is the stable logical memory key distinct from immutable record ID?
2. What exact retention durations apply to each memory class and sensitivity label?
3. Is restricted content excluded from v1 persistence pending field-level encryption?
4. Is RLS required for v1, and what transaction-local context mechanism is safe with Neon pooling?
5. Which roles may approve, withdraw, correct, or request deletion of approved knowledge?
6. What source types are permitted for external evidence, and what excerpt/license constraints apply?

## 11. Status

NL2 is a design proposal only. No SQL migration is included in this file, no database objects have been created, and no Neon environment has been accessed or modified. Progress to executable migration authoring requires closure of the open decisions and independent security/privacy review. Migration application requires separate explicit approval.
