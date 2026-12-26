# COSMOS JARVIS — Implementation Profile v1.0

**Status:** Build plan and first capability integration; not a production-readiness claim.  
**Canonical application repository:** `CodebruteDamage/cosmos-alien-mind`  
**Integration base:** `cosmos/l4-continuity-purify-implementation-v1`  
**Purpose:** Deliver a JARVIS-inspired experience by composing existing COSMOS capabilities under the existing governance architecture.

## 1. Architecture decision

COSMOS JARVIS is an experience and capability profile over the existing COSMOS unified runtime. It is not a new core, parallel orchestrator, authorization engine, memory system, or competing agent framework.

The existing unified L4/L5 flagship blueprint remains the canonical architecture. This profile maps its capabilities to the JARVIS interaction objective:

| JARVIS capability | Existing COSMOS responsibility | Current evidence/status |
|---|---|---|
| Understand intent and reason | Alien Brain / THINK | Architecture defined; live inference is not connected in this application branch |
| Maintain context | Neural Link / KNOW | Contracts, persistence adapters and migration exist on the L4 continuity branch; end-user runtime wiring is incomplete |
| Notice what matters | ATTENTION ENGINE | Deterministic engine and tests integrated by this change; live event feed remains disconnected |
| Anticipate and prepare | COSMAXX / Compiler / Discovery | Existing contracts and architecture; complete end-to-end live integration not verified |
| Coordinate work | ORCH / Task Provider / Task Owner | Architecture and partial runtime slices exist; production host dependencies remain incomplete |
| Execute safely | Bounded Runtime | Local runtime slice exists; durable host integration and production activation are not established |
| Authorize actions | WARP GATE | Sole authority; adapters and grant-verification contracts exist, but protected operations fail closed until the trusted host adapter is connected |
| Preserve and verify outcomes | Evidence / Audit / Validation | Contracts and adapters exist; durable production audit and independent qualification remain gates |
| Present the system | Next.js experience / Office | Existing dashboard and separate Office preview; Office preview is not a live autonomous control plane |

## 2. First integration: ATTENTION

The ATTENTION ENGINE is a deterministic, stateless signal triage capability. It scores structured signals using relevance, urgency, impact, risk and input confidence, then recommends one of four routes:

- `FOCUS`
- `MONITOR`
- `SUPPRESS`
- `ESCALATE`

The engine does not infer truth, invoke tools, persist memory, grant permissions, authorize access or execute work. Scores are triage heuristics, not probabilities.

The COSMAXX bridge converts eligible, evidence-backed attention items into recommendations. It rejects stale reports, omits suppressed signals, requires evidence references and marks recommendations as approval-required. It returns `executionAuthorized: false`.

## 3. Mandatory data path

1. A trusted connector or COSMOS subsystem produces a structured event.
2. Identity, tenant, scope and source provenance are validated by the host.
3. PURIFY evaluates data quality, trust and sensitivity.
4. ATTENTION ranks and routes the validated signal.
5. KNOW may retrieve permitted context through Neural Link.
6. THINK and COSMAXX analyze context and prepare recommendations.
7. The Compiler and ORCH prepare bounded work.
8. WARP GATE independently authorizes each protected action.
9. The bounded runtime executes only the exact authorized work package.
10. Evidence, Audit and Validation verify the outcome.
11. ADAPT/EVOLVE may propose improvements from validated outcomes; governance changes remain human-reviewed.

No stage may infer authorization from an attention score, memory record, model output, user-interface state or task ownership.

## 4. Current blockers and constraints

- The L4 branch README states that WARP GATE is not yet connected to protected conversation operations; those operations fail closed.
- Live model inference is not connected in the current application branch.
- Neural Link and PURIFY persistence work is present, but the adapters are not yet wired into end-user API routes or the full task execution path.
- Production issuer/key management, approval service, durable audit sink, runtime credentials and least-privilege database role remain unconfigured according to the continuity integration documentation.
- The canonical production Neon project/branch mapping is not established. Read-only catalog queries on the inspected branches found no enabled row-level security and no public-schema RLS policies. The inspected Cosmos Cloud B production branch has no application tables; its preview branch has Neural Link/PURIFY/continuity tables but RLS is disabled. The inspected Cosmos Cloud V1 production branch has legacy task/evidence/audit tables but RLS is disabled. No inspected branch is qualified for tenant-scoped sensitive memory. Do not connect Neural Link until authenticated database context, forced RLS, least-privilege roles and adversarial cross-tenant tests are proven. The preview health endpoint confirms connectivity only; it does not identify the Neon project/branch or prove isolation.
- The separate Office preview contains browser-local mission drafts and local checklist state. It explicitly does not provide persistent mission execution, live authorization or agent invocation.
- A separate dual-core prototype branch contains OpenAI/Claude provider adapters and an exact normalized decision-string comparison. It is not integrated; exact string equality is not semantic agreement, and the route lacks the required WARP GATE host integration and durable audit. Treat it as a provider-adapter reference, not a production-ready brain.
- Voice, multimodal perception and a true interactive 3D environment are not verified as implemented capabilities.

These are explicit blockers, not reasons to bypass governance or create duplicate services.

## 5. Build sequence

### J1 — Awareness foundation
- Integrate ATTENTION into the L4 continuity line.
- Preserve existing COSMAXX contracts and WARP GATE authority.
- Run typecheck, complete tests, benchmark, lint and production build in CI.
- Keep the live feed status explicitly disconnected until a trusted event source is integrated.

### J2 — Trusted event ingestion
- Define a versioned event envelope with actor, tenant, source, scope, timestamp, event type, risk and evidence references.
- Use existing authentication, PURIFY and audit contracts.
- Enforce tenant/subject isolation and bounded payloads.
- Read-only telemetry must still enforce identity, privacy and scope.

### J3 — Contextual awareness
- Connect the existing Neural Link retrieval adapter after host identity and access context are verified.
- Preserve memory classes, trust states, provenance, sensitivity labels, expiry and retention rules.
- Never promote unverified or external evidence directly into approved knowledge.

### J4 — Reasoning and anticipation
- Integrate a server-side model provider adapter behind the existing provider abstraction.
- Treat model output as untrusted proposals.
- Require evidence references and explicit uncertainty.
- Use COSMAXX for trade-off analysis and the Compiler for bounded plans.
- No model output can authorize itself.

### J5 — Governed execution
- Complete the trusted WARP GATE host adapter, signature verification, atomic replay protection, approval binding and durable audit.
- Connect the bounded runtime only after independent security tests pass.
- Fail closed on missing identity, policy, grants, approvals, scope or evidence.

### J6 — JARVIS experience
- Build a command center that distinguishes observed status, inferred status and unavailable status.
- Add contextual notifications, task timelines and approval surfaces.
- Add voice and multimodal input only through explicit, permission-aware adapters.
- Review the existing Office UI before selectively adopting it; do not represent local preview controls as real authorization.
- Implement a true 3D environment only as a presentation layer over real, permission-filtered system state.

### J7 — Qualification
- Evaluate repeated task success, reliability, evidence quality, attention precision/recall, false escalation and false suppression.
- Use METR-inspired task time-horizon measures, including TH50 and TH80, alongside task complexity and repeatability.
- Test deny-by-default behavior, cross-tenant isolation, replay rejection, approval binding, audit continuity, recovery and failure modes.
- L4 qualification requires reproducible evidence and independent review. L5 remains an evolutionary objective, not an assumed status.

## 6. Release boundaries

This integration branch does not authorize:
- production database migrations or schema changes;
- secret or credential provisioning;
- activation of WARP GATE production services;
- external account, device or network actions;
- merging into the protected integration or main branch;
- production deployment or traffic cutover.

Those actions require their own scope, risk assessment, rollback plan, evidence and explicit approval.

## 7. Non-negotiable invariants

1. One COSMOS CORE and one canonical runtime.
2. Reuse existing registered capabilities; never duplicate.
3. WARP GATE remains the sole authorization authority.
4. ATTENTION recommends; it never authorizes or executes.
5. COSMAXX optimizes; it never grants permissions.
6. Neural Link preserves trust, provenance and tenant boundaries.
7. PURIFY does not silently rewrite or approve source material.
8. Evidence precedes claims; absence of evidence is not proof of absence.
9. Production changes remain behind explicit approval gates.
10. Human authority remains above autonomous execution.
