# COSMOS ATTENTION ENGINE v1.0

**Status:** Implementation candidate on isolated feature branch.  
**Mode:** Deterministic, stateless attention scoring and routing.  
**Position:** Capability module under COSMOS Core; not a separate agent.

## Responsibility

The engine evaluates structured signals and recommends FOCUS, MONITOR, SUPPRESS or ESCALATE. It does not invoke tools, execute tasks, grant capabilities, authorize access or persist memory.

## Scoring and routing

The deterministic 0–100 score weights relevance 30%, urgency 25%, impact 20%, risk 15% and input confidence 10%. Risk mapping is low=10, moderate=35, high=70 and critical=100. FOCUS begins at 65; critical risk always escalates; high risk escalates when urgency is at least 60. Unavailable sources remain MONITOR unless a higher-risk escalation rule applies. Degraded sources cannot be promoted to FOCUS. Duplicate route precedence is ESCALATE, FOCUS, MONITOR, SUPPRESS.

Scores are triage heuristics, not probabilities of truth. Upstream systems must ground all inputs in verified evidence.

## COSMAXX runtime integration boundary

lib/cosmos/attention-cosmaxx-optimizer.ts implements the existing CosmaxxOptimizer interface using a trusted host-supplied AttentionSignalSource. The existing CosmaxxRuntimeAdapter calls its authorization provider before invoking the optimizer. The optimizer requests signals, evaluates them, prepares recommendations and returns recommendation data only. It does not authorize, persist, invoke executors or perform actions.

## Task lifecycle signal source

lib/cosmos/task-lifecycle-attention-source.ts adapts task lifecycle transition events to Attention signals through a read-only TaskLifecycleEventReader interface.

- Uses task ID and version only to derive a stable, hashed signal identifier; raw task IDs are not exposed in signal IDs.
- Maps lifecycle state, task risk and source health to relevance, urgency, impact, confidence and Attention risk.
- Carries through source-provided evidence references exactly; it does not manufacture evidence.
- An event without evidence can be scored for triage, but the recommendation bridge refuses to create a COSMAXX recommendation without evidence references.
- Validates event state, risk, source status, version, timestamp and evidence shape at runtime.
- Respects abort signals and performs no task-ledger writes.

The reader is an interface, not a connected production event store. Its implementation must authenticate the caller, enforce tenant scoping, bound query freshness and verify event integrity. No persistent task-event feed has been wired into the application yet.

## Recommendation provenance and GOVERN routing

OptimizationRecommendation.origin is an optional, backward-compatible provenance field. Attention recommendations populate it with engine, route and signal identity. The COSMAXX runtime validator permits a cross-domain route to GOVERN only when the recommendation carries valid COSMOS ATTENTION ENGINE provenance and route ESCALATE. FOCUS and MONITOR must remain in the request domain. Invalid or absent provenance cannot authorize cross-domain routing.

This metadata is routing provenance only. It is not a WARP GATE grant, permission, or approval. Every recommendation still requires approval.

## Sequential cloud pipeline

Workflow: .github/workflows/cosmos-phase-pipeline.yml

| Phase | Automated gate |
|---|---|
| 2 — Benchmark | Typecheck, full tests, 31-sample benchmark, retained JSON artifact |
| 3 — COSMAXX | Recommendation bridge, cycle composition, optimizer and task lifecycle source tests |
| 4 — WARP GATE | Canonical authorization and grant contract suite |
| 5 — Evidence | Canonical evidence adapter contract suite |
| 6 — Pilot | Synthetic non-production mixed-signal workload |
| Final | Lint and production build |

The workflow is sequential: any failed step stops later phases. The benchmark artifact is retained for 30 days. This pipeline validates code and contracts; it does not deploy or activate a live signal provider.

## Governance and release gates

- WARP GATE remains the sole authorization authority.
- The existing COSMAXX runtime authorization check runs before optimizer invocation.
- Consequential actions require human approval.
- No permission grants, database migrations, production activation, PR merge or deployment are performed by this workflow.
- Phase 7 remains a human-reviewed release-readiness gate.
- CI success is not proof of L4 qualification or production readiness.
- No production traffic, live telemetry or real-world action is part of the synthetic pilot.

## Validation commands

- npm run typecheck
- npm run test:all
- npm run benchmark:attention
- npx tsx --test test/cosmos/attention-cosmaxx-adapter.test.ts
- npx tsx --test test/cosmos/attention-runtime.test.ts
- npx tsx --test tests/cosmaxx/attention-optimizer.test.ts
- npx tsx --test tests/cosmos/task-lifecycle-attention-source.test.ts
- npx tsx --test test/cosmos/attention-pilot.test.ts
- npm run lint
- npm run build
