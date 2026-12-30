# COSMOS Master Build Registry v1.0

- **Repository:** `CodebruteDamage/cosmos-alien-mind`
- **Registry status:** Initial governed inventory; not an implementation certification
- **Baseline:** `main` at registry branch creation
- **Registry branch:** `governance/master-build-registry-v1`
- **Review date:** 2026-12-29
- **Authority:** This registry governs planning and integration coordination. It does not authorize merging, production activation, credential provisioning, or L4/L5 certification.

## 1. Mission and control rules

Establish one authoritative build registry for COSMOS. Every capability has one canonical owner, one implementation path, explicit dependencies, and evidence-backed status.

1. **One source of truth:** this registry is the coordination index for flagship integration.
2. **Never duplicate:** inspect existing code, PRs, schemas, migrations, and runtime contracts before creating a new engine or service.
3. **Evidence before status:** a specification, passing unit test, or green CI check alone does not establish production readiness.
4. **Fail closed:** missing identity, policy, provenance, authorization, or persistence evidence blocks execution.
5. **Separate design from activation:** documentation and isolated tests do not authorize production credentials, migrations, deployment, or external actions.
6. **Green Card rule:** award GREEN only after the relevant implementation is integrated and its acceptance evidence is verified. A plan or specification alone cannot qualify.
7. **L4 is a governance target, not a claimed current certification.** L5 remains an evolutionary objective, not an operating authorization.

## 2. Status vocabulary

| Status | Meaning |
|---|---|
| INVENTORIED | Repository or PR identified; implementation not yet verified |
| CANDIDATE | Relevant implementation exists and is selected for deeper review |
| INTEGRATION_PENDING | Dependencies or branch reconciliation remain |
| BLOCKED | A known failed check or unmet prerequisite prevents progression |
| VERIFIED_ISOLATED | Specific isolated tests/checks passed; production readiness not implied |
| ACCEPTED | Integrated implementation meets its defined acceptance criteria |
| GREEN | Implementation integrated and all required evidence gates passed |
| DEFERRED | Not on the current integration critical path |
| REFERENCE_ONLY | Source retained for comparison; not a second production owner |

No item is GREEN or ACCEPTED solely because its PR is open, mergeable, or has successful CI.

## 3. Canonical architecture ownership

| Capability / domain | Canonical ownership decision | Current status | Required evidence / boundary |
|---|---|---|---|
| Flagship integration and operator UI | `cosmos-alien-mind` | CANDIDATE | Integrate governed components; current `main` is a thin Next.js/Neon foundation, not the complete runtime |
| COSMOS Core runtime | Core runtime module within flagship until a separately versioned runtime is justified | INVENTORIED | Define stable interfaces and runtime lifecycle; avoid a parallel empty repository becoming a duplicate source |
| Alien Mind / dual-core decision coordination | One dual-core coordinator contract; PR #16 is the candidate implementation | INTEGRATION_PENDING | Provider contracts, routing, failure handling, tests, and explicit model-provider configuration |
| WARP GATE | One authorization contract and adapter, integrated with the flagship runtime | INTEGRATION_PENDING | Canonical P4/M6 lineage, signed grant verification, replay protection, issuer configuration, audit trail, fail-closed tests |
| COSMAXX | One phased qualification and integration lifecycle | INTEGRATION_PENDING | Reconcile runtime adapter, Phase 01–04, Dual MAXX, rollback, and OSBO without parallel registries |
| PURIFICATION / evidence qualification | One scan and provenance contract | CANDIDATE | Digest binding, duplicate handling, quarantine/review states, no source-content leakage, verified scan-to-memory linkage |
| Neural Link / memory persistence | One scoped memory adapter and lifecycle | CANDIDATE | Tenant/subject isolation, provenance, approval gates, supersession, retention, deletion and retrieval controls |
| Continuity / session recovery | One append-only event and checkpoint model | CANDIDATE | Sequence integrity, event-source validation, durable persistence, safe resume and recovery tests |
| Swarm / agent registry | One canonical agent registry and persistence adapter | INTEGRATION_PENDING | Registry schema, identity, lifecycle, adapter contract tests and ownership semantics |
| ADA | One task ledger and bounded retrieval layer; dependent on Swarm foundation | INTEGRATION_PENDING | Durable task state, provenance, bounded retrieval, policy checks, replay/idempotency |
| Attention / JARVIS | One attention and awareness subsystem | INTEGRATION_PENDING | Reconcile PR #34 and #37 overlapping files; PR #36 is upstream awareness work; define one owner and contract |
| CRAFT / Guidance | One decision and blocker-triage pipeline | INTEGRATION_PENDING | Reconcile PRs #8, #12, #13, #14; avoid separate competing decision engines |
| SKYDIVE | One governed mission lifecycle | BLOCKED | PR #43 lifecycle qualification test failure must be corrected and rerun before review |
| OSBO | Orchestration procedure, not a second runtime | CANDIDATE | PR #41 must orchestrate canonical components and preserve one-shot / fail-closed controls |
| Android Bridge / Termux | Separate edge connector to flagship | INTEGRATION_PENDING | Reconcile PRs #7 and #9; authenticated device identity, heartbeat, replay protection, device revocation |
| Skill ecosystem | Separate governed skill registry | DEFERRED | Manifest/schema validation, provenance, certification gate, trusted-source review |
| COSMOS Office / dashboard | Flagship presentation layer; no duplicate runtime authority | INTEGRATION_PENDING | Reconcile UI changes in PRs #1, #2, #3, #5; UI cannot bypass WARP GATE |
| Prompt Intelligence | Shared prompt utility, not an autonomous authority | DEFERRED | PR #10 requires interface and security review before reuse |
| Platform build types / Termux baseline | Shared platform contract documentation | DEFERRED | PR #9 overlaps Android Bridge; consolidate docs rather than fork platform definitions |
| Career / Job OS | Separate product/workflow boundary; use `public-careeroc` as reference only | REFERENCE_ONLY | Preserve one Job Ops instance and one source of truth; do not merge unrelated career product code into flagship runtime |
| Cyber Sec Ops | Separate defensive security application | REFERENCE_ONLY | Defensive-only scope; explicit authorization, audit and isolated integration |
| Cosmos Radar | Separate spatial/Wi-Fi intelligence application | REFERENCE_ONLY | Preserve its prototype boundary; integrate only through reviewed contracts |
| VSIM, POS, Mobility, WirelessDisplay, Local Automation | Separate application or connector projects | INVENTORIED | No consolidation without source audit, dependency mapping, security review, and a demonstrated integration need |

## 4. Open pull-request register

All entries below were open when inspected on 2026-12-29. “Draft” describes GitHub PR metadata, not readiness. Branch names are recorded as observed. The registry does not authorize merging any PR.

| PR | Title | Observed base → head | Registry disposition |
|---:|---|---|---|
| #49 | COSMAXX Phase 04: Isolated Shadow Execution and Rollback | Phase 03 → Phase 04 | INTEGRATION_PENDING; reported CI passed on inspected head |
| #48 | ADA durable task ledger and retrieval foundation | ADA foundation → durable ledger | INTEGRATION_PENDING; reported CI passed; dependent on #42 |
| #47 | COSMOS Swarm: persistent registry adapter contract tests | Swarm foundation → adapter tests | VERIFIED_ISOLATED; reported contract checks passed; depends on #40 |
| #46 | COSMOS Dual MAXX separation and validation | Phase 02 → Dual MAXX | INTEGRATION_PENDING; reconcile with single COSMAXX owner |
| #45 | COSMAXX Phase 03: Governed Integration Readiness | Phase 02 → Phase 03 | INTEGRATION_PENDING; predecessor for #49 |
| #44 | COSMAXX Phase 02: Autonomous Discovery and Qualification | Autonomous framework → Phase 02 | INTEGRATION_PENDING; verify its base and acceptance criteria |
| #43 | COSMOS SKYDIVE governed mission lifecycle v1 | main → SKYDIVE lifecycle | BLOCKED; one lifecycle test failed; lint/build skipped |
| #42 | Establish governed flagship intelligence foundation (ADA) | Swarm foundation → ADA foundation | INTEGRATION_PENDING; reported CI passed; depends on #40 |
| #41 | OSBO: one-shot governed build orchestration | L4 implementation → OSBO | INTEGRATION_PENDING; verify it orchestrates rather than duplicates runtime |
| #40 | COSMOS Swarm Foundation: agent registry and persistence adapter | main → Swarm foundation | CANDIDATE; foundational registry owner, review schema and persistence |
| #39 | COSMOS Swarm Phase 0: discovery baseline | main → Swarm discovery | INTEGRATION_PENDING; reconcile discovery artifacts with #40 |
| #38 | COSMOS Unified Green Certification v1.0 | M6 integration → Green certification | INTEGRATION_PENDING; certification must follow implementation evidence |
| #37 | COSMOS JARVIS — L4 continuity reconciliation | L4 implementation → JARVIS reconciliation | INTEGRATION_PENDING; overlapping Attention Engine files with #34 |
| #36 | COSMOS JARVIS — governed awareness foundation | L4 implementation → awareness | INTEGRATION_PENDING; reconcile with #37 before selecting one owner |
| #35 | L4 implementation increment: purification, continuity and Neural Link persistence | L4 candidate → L4 implementation | CANDIDATE; reported CI passed; isolated implementation only, production gates remain |
| #34 | COSMOS Attention Engine v1 | L4 candidate → Attention Engine | INTEGRATION_PENDING; overlapping core files with #37 |
| #33 | L4 flagship candidate: integrate P4 governance contracts on M6 baseline | M6 integration → L4 candidate | INTEGRATION_PENDING; candidate integration baseline; reconcile with #32 |
| #32 | P0 integration: layer P4 governed execution contracts onto M6 flagship baseline | M6 integration → P4 contracts | INTEGRATION_PENDING; overlaps #29 and #33 |
| #31 | P4.11: Production host dependency inventory and security gates | P4 contracts → host inventory | INTEGRATION_PENDING; production dependency/security gate documentation |
| #30 | N6 — Establish trusted RLS context before tenant isolation | Neon auth T4 → RLS foundation | INTEGRATION_PENDING; verify tenant-context trust boundary and tests |
| #29 | P4: Canonical governed execution and WARP GATE v1.2 bridge | main → P4 contracts | CANDIDATE; overlaps #32 and #33; select one canonical lineage |
| #26 | Harden conversation storage before authentication | main → storage hardening | INTEGRATION_PENDING; reconcile with newer auth/RLS work |
| #22 | Integrate COSMAXX, ownership, WARP GATE and provisioning into M6 | M6 orchestration → M6 integration | INTEGRATION_PENDING; upstream M6 foundation for later L4 work |
| #21 | Require objective-subject alignment for flagship AUTO-OWN TASK | task ownership → alignment | INTEGRATION_PENDING; dependency within M03/M04/COSMAXX ownership chain |
| #20 | Add M04 trusted runtime provisioning readiness gate | M03 → M04 | INTEGRATION_PENDING; provisioning readiness only, not production activation |
| #19 | Add M03 fail-closed WARP GATE contract and readiness gates | task ownership → M03 | INTEGRATION_PENDING; upstream governance gate |
| #18 | Add automatic task ownership and fail-closed provider routing | Phase 01 → ownership | INTEGRATION_PENDING; reconcile with #21 |
| #17 | Harden COSMAXX Phase 01 runtime adapter | runtime adapter → Phase 01 hardening | INTEGRATION_PENDING; upstream COSMAXX phase |
| #16 | Add governed COSMOS dual-core coordinator | unified runtime → dual-core | CANDIDATE; review provider and coordinator contracts |
| #15 | Integrate WARP GATE grant verification into COSMOS workflow runtime | workflow runtime → WARP GATE executor | INTEGRATION_PENDING; compare against P4 v1.2 implementation |
| #14 | Integrate blocker-first governed automation into build instructions | CRAFT integration → blocker-first cycle | INTEGRATION_PENDING; documentation/workflow integration |
| #13 | Integrate conditional CRAFT triage with Guidance Decision Engine | Guidance → CRAFT integration | INTEGRATION_PENDING; dependent on #12 |
| #12 | Add COSMOS Guidance Decision Engine v1.0 | main → Guidance | CANDIDATE; reconcile with CRAFT #8 |
| #11 | Build COSMAXX Runtime Adapter v1.0 | main → runtime adapter | CANDIDATE; baseline for Phase 01 work |
| #10 | COSMOS Prompt Intelligence Framework v1.0 | main → prompt intelligence | DEFERRED; shared utility candidate |
| #9 | COSMOS platform build types and Termux baseline | main → platform baseline | INTEGRATION_PENDING; overlaps Android Bridge documentation |
| #8 | Governed CRAFT blocker triage engine v1 | Android Bridge → CRAFT | INTEGRATION_PENDING; reconcile with Guidance #12–14 |
| #7 | COSMOS Android Bridge: Termux runtime and authenticated heartbeat | main → Android Bridge | CANDIDATE; edge connector; reconcile with #9 |
| #6 | COSMOS L4 Skill Ecosystem Foundation v1.0 | main → skill ecosystem | DEFERRED; independent registry and certification gate |
| #5 | COSMOS OFFICE: MAXX + Workforce Live prototype | main → Office prototype | INTEGRATION_PENDING; dashboard/UI scope only |
| #4 | Autonomous workflow runtime: bounded execution and verification | live-data-swarm → workflow runtime | CANDIDATE; non-draft PR; inspect integration lineage before use |
| #3 | Alien Mind Ultimate: live swarm integration UX | main → live swarm UX | CANDIDATE; non-draft PR; reconcile UI and swarm contracts |
| #2 | COSMOS live data swarm micro-sync | main → live data micro-sync | INTEGRATION_PENDING; compare with Swarm foundation #40 |
| #1 | COSMOS Reference Center | main → reference center | DEFERRED; reference UI, not runtime authority |

## 5. Dependency order

The following is the proposed review and integration order, not a claim that the branches are already merged or fully compatible.

1. **Identity and tenant boundary:** review #26, #30 and the applicable authentication/RLS foundation. Establish trusted tenant context before any multi-tenant runtime is enabled.
2. **M6 baseline:** review #22 and its predecessor chain. Identify the actual canonical M6 commit and test baseline.
3. **P4 / WARP GATE:** reconcile #29, #32 and #33 into one implementation lineage. Review #31 host dependencies and #15 adapter overlap.
4. **L4 runtime:** validate #35 on top of the selected P4/M6 baseline. Review #34/#36/#37 as one attention/awareness family, not independent parallel merges.
5. **Swarm and ADA:** #40 → #47 and #40 → #42 → #48. Review #39 discovery artifacts for reuse.
6. **COSMAXX:** #11 → #17 → #18 → #19 → #20 → #21; then qualify #44 → #45 → #49. Resolve #46 Dual MAXX and #41 OSBO against the canonical runtime.
7. **Decision and workflow subsystems:** reconcile #8 and #12 → #13 → #14; qualify #16 dual-core and #4 workflow runtime against the same WARP GATE contract.
8. **Edge and operator experience:** reconcile #7/#9, then #1/#2/#3/#5. UI and edge clients remain subordinate to flagship governance.
9. **Specialized registries and utilities:** review #6 and #10 after runtime contracts stabilize.
10. **SKYDIVE:** unblock #43, rerun full CI, then review against the accepted workflow and authorization contracts.

## 6. Verified observations and known gaps

### Verified observations

- The repository had 44 open PRs at the time of inspection; 42 were marked draft.
- The default `main` branch had 20 tracked paths in the inspected tree, with no existing path matching the master build registry name.
- The inspected README describes the dashboard and Neon persistence foundation, while identifying live model inference, authentication, per-user isolation, and production abuse controls as unimplemented.
- PR #35 describes isolated purification, Neural Link persistence, continuity, workflow runtime and WARP GATE integration. Its reported CI checks passed on the inspected head.
- PR #35 explicitly states that production activation, issuer provisioning, production role configuration, independent security review and L4 certification remain outstanding.
- PR #43 had a failed lifecycle qualification test; lint and production build were skipped.
- PR #34 and #37 have overlapping Attention Engine paths.
- PR #29 and #32 have overlapping P4 paths; #33 also includes much of this implementation surface.
- PR #40, #42, #47 and #48 form the visible Swarm/ADA branch lineage.

### Gaps still requiring source-level verification

- Full semantic review of all PR diffs, including migration safety, API authorization, secrets, dependency vulnerabilities, and runtime side effects.
- Full base/head ancestry and merge-conflict review for all 44 PRs.
- Actual database migration and rollback testing in a disposable isolated environment.
- Production-like tenant/RLS tests using the intended runtime identity.
- WARP GATE issuer provisioning and end-to-end signed grant verification.
- External model-provider configuration, authentication, rate limits and abuse controls.
- Local workstation regression and reproducible end-to-end acceptance suite.
- Independent security review and L4 qualification evidence.

## 7. Integration acceptance gates

A component may advance only when all relevant gates are evidenced:

- **G0 — Ownership:** one canonical owner, no duplicate engine, known upstream dependencies.
- **G1 — Contract:** stable interfaces, schemas, versioning and explicit trust boundaries.
- **G2 — Security:** authentication, authorization, tenant isolation, secret handling, fail-closed behavior and auditability.
- **G3 — Tests:** unit, integration, contract, regression and failure-path tests pass on the exact proposed head.
- **G4 — Persistence:** migration, constraints, RLS, backup/restore and rollback are verified in an isolated environment.
- **G5 — Runtime:** execution, idempotency, retries, timeouts, resource limits and safe recovery are demonstrated.
- **G6 — Deployment:** environment mapping, secrets, health checks, rollback and operational telemetry are verified.
- **G7 — Independent qualification:** evidence review, benchmark reproducibility and human approval completed.

A PR may be merged only after its required gates are met and its dependency chain is accepted. Production activation requires separate explicit approval.

## 8. Immediate action queue

| Priority | Action | Exit evidence |
|---|---|---|
| P0 | Establish canonical M6/P4 branch ancestry | One documented integration base SHA and dependency graph |
| P0 | Reconcile #29/#32/#33 | One WARP GATE/P4 owner and conflict-free candidate |
| P0 | Verify #35 against canonical base | Full CI plus migration/security review; no production activation implied |
| P0 | Resolve #34/#36/#37 ownership | One attention/awareness implementation and tests |
| P1 | Reconcile Swarm/ADA chain | #40/#42/#47/#48 contract and persistence qualification |
| P1 | Unify COSMAXX phase chain | One phase registry, one runtime adapter, rollback evidence |
| P1 | Fix #43 lifecycle failure | Passing lifecycle tests, lint and production build |
| P2 | Consolidate CRAFT/Guidance, Android Bridge and Office UI | One owner per file group and verified integration contracts |
| P2 | Review specialized skill/prompt registries | Reuse decision and security approval |

## 9. Change-control record

- This registry was created on a dedicated branch from `main`.
- No existing PR was merged, closed, retargeted, or modified.
- No existing source file, production database, credential, or deployment was changed.
- This registry is an initial inventory and governance artifact. It must be updated as PRs are reviewed, superseded, merged, or rejected.
- Any implementation that contradicts this registry must be reconciled through a documented change rather than silently creating a second owner.


## 10. Unified capability absorption and full-auto execution baseline

**Decision:** This section consolidates the capability comparison and the unified full-auto execution plan into this registry. It does not create a second directive, registry, task ledger, executor, evidence store, authorization authority, or certification authority. The existing Green Card / CUGC and G0–G9 standards remain the qualification authority.

### 10.1 Absorption rule

Select the strongest existing implementation by verified behavior, source quality, security boundary, tests, maintainability, and integration compatibility—not by feature count, PR title, or claimed autonomy level.

For each capability, use this order:

1. **REUSE** an existing capability when its contract and verified behavior satisfy the requirement.
2. **REPAIR** the canonical capability when a defect or missing acceptance requirement is identified.
3. **ABSORB** a non-duplicate feature or stronger implementation into the canonical owner, preserving provenance and tests.
4. **RECYCLE** redundant implementation details, documentation, or tests into the canonical path; do not preserve a second runtime owner.
5. **ISOLATE / DEFER** a capability when its trust boundary or dependency is not ready.
6. **INTRODUCE** new code only when the registry proves no existing capability can satisfy the requirement and the change is approved within scope.

No PR is selected for merge solely because its design is stronger. Branch ancestry, exact source diff, migrations, CI, security properties, and integration tests must be checked on the proposed commit.

### 10.2 Canonical capability map — candidate ownership, not acceptance

| Responsibility | Strongest existing candidate | Canonical treatment | Acceptance boundary |
|---|---|---|---|
| GREEN / BLUE policy and certification lifecycle | PR #38 CUGC | Retain as qualification-policy implementation candidate; align with existing G0–G9 and Human Gate | Certification logic must consume implementation evidence; it cannot self-certify or authorize deployment |
| Campaign planning and dependency scheduling | PR #41 OSBO | Use as orchestration planner; no separate task ledger, executor, evidence store, or authorization authority | Planner schedules only passed dependencies; protected execution is separately authorized at the trusted host |
| Bounded step execution | PR #4 workflow runtime | Reuse execution contracts and bounded retry/timeout/idempotency semantics in the canonical runtime | Add durable state, cancellation guarantees, tenant identity, host authorization, and recovery evidence before production use |
| Mission lifecycle and scope closure | PR #43 SKYDIVE | Reuse lifecycle/state-transition and out-of-scope closure contract | Repair failed lifecycle test; verify authorization provenance and evidence-backed closure |
| Agent identity and registry | PR #40 with PR #47 tests | One canonical Swarm registry; absorb #47 contract tests into its acceptance suite | Identity, version, capability, status, permissions, revocation and persistence must be verified |
| Durable task state | PR #48 ADA, dependent on #42/#40 | Reuse the existing task ledger; do not create a parallel OSBO campaign ledger | Durable transitions, event integrity, idempotency, access control and recovery tests |
| Reasoning coordination | PR #16 dual-core coordinator | Keep as one reasoning coordination subsystem | Provider contracts, routing, fallback, model identity and failure tests; no authorization role |
| Intelligence/inference measurement | PR #46 Dual MAXX | Reuse independent inference and intelligence report validation | Source provenance, trace correlation, dataset/rubric versioning, privacy controls and reproducible metrics |
| Shadow execution and rollback | PR #49 COSMAXX Phase 04 | Absorb rollback contract and evidence format into canonical recovery path | In-memory fixture is insufficient; prove rollback against isolated durable state and real adapter boundaries |
| Authorization and protected dispatch | Existing WARP GATE/P4/M6 lineage (#15, #22, #29, #32, #33, #35) | Preserve WARP GATE as the only authorization authority; select one source lineage after ancestry and security reconciliation | Trusted issuer, task/actor/tenant/scope/parameter binding, signature, expiry, revocation, atomic replay protection and exact dispatch proof |

The table records a comparative architectural decision. It does not claim that any listed PR is merged, production-integrated, or GREEN.

### 10.3 Duplicate and conflict dispositions

| Existing work | Required disposition |
|---|---|
| #29 / #32 / #33 P4 paths | Reconcile into one canonical P4/WARP GATE lineage. Do not merge duplicate paths or assume they are independent implementations. |
| #30 / #35 tenant context | Treat as a blocking trust-boundary conflict. Caller-controlled PostgreSQL custom GUC values alone do not establish authenticated tenant identity. |
| #34 / #36 / #37 Attention and awareness | Establish one canonical owner per overlapping file and contract before integration. |
| #40 / #47 Swarm registry | One registry implementation; absorb #47 tests rather than maintain a competing registry. |
| #42 / #48 ADA | One ADA task ledger lineage; verify dependency on the canonical Swarm foundation. |
| #11 / #17 / #44 / #45 / #46 / #49 COSMAXX | Reconcile into one phased COSMAXX lifecycle and one runtime/recovery contract. |
| #4 / #41 / #43 workflow, orchestration and mission lifecycle | Keep distinct responsibilities with explicit interfaces: executor, planner and mission-state controller. No duplicate execution or task authority. |
| #38 and prior G0–G9 / Human Gate | CUGC supplies certification lifecycle; existing G0–G9 and Human Gate remain qualification controls. One final qualification record. |

### 10.4 One unified full-auto campaign

The single execution loop is:

`LOAD DIRECTIVE → PRESCAN → RECONCILE → PLAN → AUTHORIZE → EXECUTE → VERIFY → REMEDIATE → QUALIFY → REPORT`

1. **Load:** read this registry, sealed directive, scope, exclusions, and current approved permissions.
2. **Prescan:** inspect all registered repositories, PRs, branches, source files, schemas, migrations, CI, test reports and existing evidence. Record exact refs and timestamps.
3. **Reconcile:** classify each item as REUSE, REPAIR, ABSORB, RECYCLE, ISOLATE or DEFER. Identify one canonical owner and dependency graph per capability.
4. **Plan:** OSBO may construct the ordered campaign from the registry and task ledger. Missing or failed dependencies are not schedulable.
5. **Authorize:** WARP GATE independently evaluates each protected operation. Authorization must be fresh and bound to the exact task, actor, tenant, action, scope and parameters.
6. **Execute:** the canonical bounded executor invokes only registered capabilities within explicit budgets, deadlines, retry policy and idempotency controls.
7. **Verify:** capture postconditions and source-linked evidence. An action response, generated plan, CI badge, mock, or documentation update is not completion proof.
8. **Remediate:** route failures to the existing canonical owner; preserve prior evidence and blocker history; rerun affected regression tests.
9. **Qualify:** CUGC evaluates implementation evidence; METR provides reproducible measurements; Human Gate records the final qualification decision.
10. **Report:** update this registry and produce one consolidated result with accepted capabilities, unresolved blockers, evidence references and authorization history.

### 10.5 Autonomous permission boundary

**Permitted within existing connected permissions:** read-only inspection, diff and dependency analysis, test execution in authorized non-production environments, documentation/evidence preparation, and changes on explicitly authorized working branches.

**Require explicit operation-specific authorization:** shared-interface changes, dependency upgrades, schema/migration changes, changes to security-sensitive code, protected branch updates, and actions with cross-repository side effects.

**Remain blocked without separate explicit approval:** production database migrations, production deployment or activation, secret/credential provisioning or rotation, destructive data changes, protected merges/releases, and disabling security controls.

A general approval to run this campaign does not constitute authorization for every protected operation. WARP GATE must independently validate each protected action. If the required authorization, trusted identity, environment, or rollback capability is unavailable, fail closed and record the blocker.

### 10.6 Mandatory execution invariants

- One master build registry; one ordered campaign queue.
- One canonical owner per capability; separate ledgers only for distinct responsibilities already established in source.
- No parallel duplicate implementation or competing authority.
- No fabricated test, benchmark, runtime, location, identity, or completion evidence.
- No GREEN status from design-only work, mocks, or isolated tests when integration is required.
- No retry of a side effect without checking durable state and idempotency.
- No automatic promotion from implementation GREEN to independent certification or production readiness.
- Preserve provenance, commit SHA, test run, evidence digest/reference, actor, authorization decision and disposition for every accepted change.
- Stop or escalate on repeated failures, unknown trust state, scope conflict, missing permissions, or unsafe recovery.
- Do not expand beyond the existing COSMOS scope.

### 10.7 Unified acceptance queue

| Order | Work package | Required exit evidence | State |
|---:|---|---|---|
| 0 | Freeze baseline and record exact repository/PR heads | Timestamped inventory and source refs | PENDING |
| 1 | Resolve tenant identity and RLS trust boundary (#30/#35) | Adversarial cross-tenant and context-forgery tests; least-privilege role proof | BLOCKED |
| 2 | Prove WARP GATE issuer-to-executor chain (#15/#22/#29/#32/#33/#35) | Signed task-bound grant, expiry/revocation, atomic replay rejection, exact dispatch and immutable audit evidence | BLOCKED |
| 3 | Reconcile P4/M6 ancestry and duplicate branches | One canonical base SHA and one P4 implementation lineage | PENDING |
| 4 | Validate migration and runtime database permissions | Disposable-database apply/rollback, RLS coverage, grants and recovery evidence | PENDING |
| 5 | Repair N6 and security workflow failures | Passing exact-head security workflow and independent trust-boundary verification | BLOCKED |
| 6 | Consolidate Swarm and ADA (#40/#42/#47/#48) | One registry and ledger; contract, persistence, authorization and recovery tests | PENDING |
| 7 | Integrate OSBO, SKYDIVE and bounded executor (#41/#43/#4) | One campaign planner, one mission lifecycle, one executor; durable state and fail-closed authorization | PENDING |
| 8 | Consolidate COSMAXX, Dual MAXX and rollback (#11/#17/#44/#45/#46/#49) | One phase lifecycle, reproducible independent measurements and isolated durable rollback proof | PENDING |
| 9 | Reconcile remaining registered capabilities | Owner, contract, dependency and acceptance evidence for each in-scope item | PENDING |
| 10 | Run integrated reliability, security and recovery suite | Exact commit-linked test reports; no unresolved critical/major blockers | PENDING |
| 11 | CUGC, METR and Human Gate qualification | Independent assessment and recorded decision against G0–G9 | NOT STARTED |

### 10.8 Completion and status rules

The campaign is complete only when every in-scope capability is accounted for, duplicate/conflicting owners are resolved, required implementation is integrated, applicable security and reliability tests pass, and independent qualification evidence is recorded.

- **RED:** failed, unsafe, missing, or blocked.
- **AMBER:** implementation or evidence is incomplete.
- **GREY:** not yet assessed or evidence unavailable.
- **GREEN — Implementation:** approved scope implemented and required implementation evidence accepted.
- **CERTIFIED GREEN:** independent CUGC/G0–G9 and Human Gate qualification completed.
- **PRODUCTION AUTHORIZED:** separate WARP GATE and human authorization for the named release/environment.

These states must never be conflated. The current campaign remains **NOT CERTIFIED GREEN** until the evidence exists.

### 10.9 Change-control record

- User authorized the unified capability comparison to be consolidated into the existing master registry and one implementation/acceptance queue.
- This update is confined to the existing registry branch and PR #50.
- No PR is merged, closed, retargeted, or approved by this update.
- No production database, credential, deployment, or external runtime is changed.
- The earlier comparison is a targeted review of selected high-value PRs; all remaining source and branch ancestry checks must be completed during P0 prescan.
