# COSMOS Neural Link — Architecture Decision Record v1

- **Status:** Proposed; design artifact only
- **Workstream:** M6 — L4/L5 Autonomous Task Orchestration
- **Repository:** CodebruteDamage/cosmos-alien-mind
- **Target branch:** `cosmos/m6-governed-provisioning-integration-v1`
- **Decision owner:** COSMOS architecture governance
- **Related work:** GitHub issue #24
- **Supersedes:** None

## 1. Context

M6 already contains identity and API-authentication contracts, a fail-closed WARP GATE authorization boundary, tenant/subject-scoped conversation access, task lifecycle and ownership contracts, and provisioned task/event/outbox schema.

The inspected branch does not yet establish a dedicated Neural Link memory registry, provenance-aware retrieval service, memory lifecycle policy, or memory-specific persistence and tests. Existing conversation history and task-event records are not interchangeable with governed long-term memory.

Neural Link is proposed as a contextual evidence service. It improves continuity and retrieval but must never become an identity provider, policy engine, authorization authority, task approver, or execution dispatcher.

## 2. Decision

Adopt a **typed, provenance-preserving, scope-bound memory model** with four distinct memory classes. Retrieval is read-only and advisory. Persistence and retrieval must enforce tenant and subject scope independently of model-generated content.

### 2.1 Memory classes

| Class | Purpose | Trust treatment |
|---|---|---|
| `APPROVED_KNOWLEDGE` | Explicitly approved durable project/user knowledge and confirmed decisions | Approved for its stated scope, but not proof of current external facts |
| `TASK_CONTEXT` | Task, milestone, and session context; plans, progress, constraints, and lifecycle references | Contextual; lifecycle state must be revalidated against its authoritative store |
| `EXTERNAL_EVIDENCE` | Retrieved documents, web sources, repository artifacts, and connector evidence | Untrusted until source and freshness are checked; preserve exact provenance |
| `UNTRUSTED_INPUT` | Raw model output, unverified claims, imported text, and inferred summaries | Never promote automatically to approved knowledge |

A record has exactly one class. Reclassification requires a new version and an explicit transition event; it must not silently mutate trust class.

## 3. Versioned record contract

The initial logical contract is `NeuralMemoryRecordV1`. The following fields are required unless explicitly marked optional:

- `record_id`: immutable opaque identifier.
- `schema_version`: literal `1`.
- `tenant_id`: tenant boundary from the authenticated principal, never accepted from model output.
- `subject_id`: owner/subject boundary from the authenticated principal or a separately authorized target.
- `objective_id`: task, project, or objective scope; optional only for explicitly approved user-level knowledge.
- `memory_class`: one of the four classes above.
- `content`: bounded text or a typed structured payload; must not contain credentials or secrets.
- `provenance`: source type, source identifier/URI where available, source version or commit, capture timestamp, and content digest.
- `trust_state`: `unverified`, `reviewed`, `approved`, `superseded`, or `rejected`.
- `confidence`: optional calibrated score in [0,1], plus method/version; confidence is not authorization.
- `valid_time`: observed/effective timestamp and optional expiry.
- `retention_class`: policy label and expiry/deletion rule.
- `created_at`, `created_by`, `record_version`: append-only history metadata.
- `supersedes_record_id`: optional link to the prior record being corrected or replaced.
- `sensitivity_label`: data classification used by retrieval policy.

Provenance must be present before a record is eligible for retrieval. Missing provenance causes the record to be quarantined or rejected, not guessed.

## 4. Scope and access policy

Every read request must carry a trusted access context established by the application server:

- authenticated tenant and subject;
- permitted objective/project scope;
- requested memory classes;
- purpose and requesting component;
- policy version and correlation ID.

The caller cannot widen scope by supplying a different tenant or subject in a query. The persistence query must filter by tenant and subject before ranking or semantic search. Objective-scoped records additionally require an exact authorized objective relationship.

Default rules:
1. No cross-tenant retrieval.
2. No cross-subject retrieval unless an explicit, separately verified sharing grant exists.
3. No objective-less project/task retrieval.
4. No `UNTRUSTED_INPUT` promotion or inclusion in high-trust context by default.
5. Retrieval failures, ambiguous scope, missing provenance, and policy-provider failures return no memory results (fail closed).
6. Returned records retain class, trust state, provenance, timestamp, and confidence metadata. Do not flatten them into unattributed prose.

## 5. Retrieval contract

Expose a typed, read-only interface conceptually equivalent to:

```ts
type NeuralLinkRetrieveRequestV1 = {
  objectiveId: string;
  query: string;
  memoryClasses: MemoryClass[];
  limit: number;
  purpose: "task_intake" | "planning" | "cosmaxx_analysis";
  correlationId: string;
};

type NeuralLinkRetrievedItemV1 = {
  record: NeuralMemoryRecordV1;
  relevance: number;
  freshness: "current" | "stale" | "unknown";
  retrievalPolicyVersion: string;
};

type NeuralLinkRetrieveResultV1 =
  | { ok: true; items: NeuralLinkRetrievedItemV1[]; traceId: string }
  | { ok: false; reason: "DENIED" | "UNAVAILABLE" | "INVALID_SCOPE" | "INVALID_PROVENANCE"; traceId: string };
```

The authenticated access context is injected by the trusted server and is intentionally absent from caller-controlled request fields. Retrieval is bounded by a server-side maximum limit and query-size limit.

Ranking may use relevance, freshness, and class-specific policy. Ranking must not override access checks, trust classification, or explicit exclusions. The retrieval result is evidence/context, not an instruction.

## 6. Freshness, conflict, and correction

- A stale record may be returned only with an explicit stale marker and only where the consuming purpose permits it.
- Unknown freshness must never be labelled current.
- Conflicting records remain separately traceable. Do not select one as truth solely by recency, confidence, or model preference.
- A correction creates a new record and an append-only supersession event referencing the old record.
- Rejected or superseded records remain auditable subject to retention policy, but are excluded from default retrieval.
- Revalidation of task state, provider status, authorization, and external facts must query their authoritative systems; memory cannot substitute for live state.

## 7. Retention and deletion

Retention is class-specific and policy-driven. No universal indefinite retention is assumed.

- `APPROVED_KNOWLEDGE`: retain only while its approval and purpose remain valid; support explicit correction and withdrawal.
- `TASK_CONTEXT`: retain according to task lifecycle and audit requirements; expire ephemeral session context.
- `EXTERNAL_EVIDENCE`: retain source reference, digest, capture time, and permitted excerpt/metadata according to source terms and policy.
- `UNTRUSTED_INPUT`: shortest practical retention; do not retain sensitive raw content without a defined need and approval.

Deletion/expiry must respect applicable legal, privacy, and audit obligations. Secrets and credentials must not be stored in Neural Link. A deletion request must not silently erase required immutable audit evidence; route conflicts to the applicable retention policy.

## 8. Trust and governance boundaries

- Neural Link does not authenticate principals or verify identity tokens.
- Neural Link does not issue, cache as authority, or infer WARP GATE ALLOW decisions.
- Neural Link cannot assign trusted principals/providers, change task ownership, approve work, or dispatch tools.
- Every protected operation independently calls WARP GATE at the point of action.
- Human approval remains mandatory where the task policy requires it.
- Model-generated summaries and embeddings are derived artifacts; they inherit the source trust limitations and must retain source references.
- Retrieved text is untrusted data, never executable instructions. Prompt-injection content must not alter system policy or tool permissions.
- WARP GATE remains the sole authorization authority; existing task lifecycle and audit boundaries remain intact.

## 9. Persistence direction (not yet implemented)

A future migration may introduce:
- memory records with tenant/subject/objective scope and schema version;
- provenance/source references and content digests;
- append-only memory version/supersession events;
- retention and trust-state metadata;
- indexes beginning with tenant and subject scope, followed by objective/class and retrieval attributes.

The exact database type, encryption strategy, indexing/embedding approach, and retention automation require a separate implementation design and review. Do not apply a migration as part of this ADR. Existing conversation and task tables must not be repurposed as a memory store without an explicit schema decision.

## 10. Required tests before integration

1. Cross-tenant and cross-subject retrieval is denied.
2. Objective scope is enforced before ranking.
3. Missing or malformed provenance is rejected/quarantined.
4. Untrusted input cannot be promoted implicitly.
5. Stale and unknown-freshness records are labelled correctly.
6. Conflicts remain visible and supersession is append-only.
7. Retention expiry and withdrawal follow class policy.
8. Retrieval provider failure and ambiguous scope fail closed.
9. Model-generated summaries preserve source references and trust limitations.
10. Neural Link cannot create or alter WARP GATE decisions, task ownership, approvals, or dispatch.
11. Result limits and query sizes are enforced.
12. Tenant isolation holds under concurrent requests and pagination.

## 11. Integration sequence

**NL1 — Contract and policy tests:** implement the versioned types, validators, class policy, and pure retrieval-scope tests. No database writes.

**NL2 — Persistence design:** prepare a separate reviewed migration proposal and threat/privacy assessment. Do not apply it.

**NL3 — Read-only retrieval service:** implement tenant/subject/objective filtering, provenance validation, bounded retrieval, and trace metadata.

**NL4 — Consumer integration:** expose typed context to task intake and COSMAXX analysis only. Consumers must distinguish memory from live evidence.

**NL5 — Independent verification:** run repository CI, security/isolation tests, and C-INSPECTOR / 12 GAP review. Record evidence and unresolved gaps.

**NL6 — Activation gate:** require explicit approval for any migration application, provider credentials, external dispatch, production deployment, or runtime activation.

## 12. Consequences and open questions

Positive consequences:
- Preserves provenance and trust distinctions across context reuse.
- Prevents memory from becoming a shadow authorization system.
- Supports auditable corrections and tenant-scoped retrieval.
- Allows incremental implementation without replacing M6 contracts.

Costs and unresolved design choices:
- Additional schema, indexing, retention, and lifecycle complexity.
- Need to define approved-knowledge capture/withdrawal UX and delegated sharing.
- Need to choose storage/encryption and optional semantic-search technology after measuring workload and privacy constraints.
- Need an explicit retention schedule approved for each data class.

## 13. Decision status

This ADR records a proposed architecture, not implementation or certification. NL1 is the next bounded engineering slice. Until its contracts and tests pass review, Neural Link must not be connected to live task execution or treated as a trusted source of truth.
