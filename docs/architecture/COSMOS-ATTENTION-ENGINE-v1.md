# COSMOS ATTENTION ENGINE v1.0

**Status:** Implementation candidate on isolated feature branch.  
**Mode:** Deterministic, stateless attention scoring and routing.  
**Position:** Capability module under COSMOS Core; not a separate agent.

## Responsibility

The engine evaluates structured signals and recommends FOCUS, MONITOR, SUPPRESS or ESCALATE. It does not invoke tools, execute tasks, grant capabilities, authorize access or persist memory.

## Scoring and routing

The deterministic 0–100 score weights relevance 30%, urgency 25%, impact 20%, risk 15% and input confidence 10%. Risk mapping is low=10, moderate=35, high=70 and critical=100. FOCUS begins at 65; critical risk always escalates; high risk escalates when urgency is at least 60. Unavailable sources remain MONITOR unless a higher-risk escalation rule applies. Degraded sources cannot be promoted to FOCUS. Duplicate route precedence is ESCALATE, FOCUS, MONITOR, SUPPRESS.

Scores are triage heuristics, not probabilities of truth. Upstream systems must ground all inputs in verified evidence.

## Phase 3 — COSMAXX recommendation bridge

`lib/cosmos/attention-cosmaxx-adapter.ts` converts Attention Engine reports into `OptimizationRecommendation` records. It:
- Omits SUPPRESS items.
- Requires at least one evidence reference per recommendation.
- Rejects stale or malformed reports.
- Preserves ESCALATE and routes it to the GOVERN domain.
- Marks every recommendation `requires_approval: true`.
- Explicitly returns `executionAuthorized: false`; it does not call COSMAXX executors or WARP GATE.

`lib/cosmos/attention-runtime.ts` composes evaluation and recommendation preparation into one `prepareAttentionCycle` boundary. It:
- Uses one evaluation timestamp for report freshness consistency.
- Preserves focus continuity options.
- Returns the Attention report and COSMAXX recommendation bridge result with explicit governance flags.
- Rejects invalid request identity and inherits evidence/staleness validation from the bridge.

This is a composition API for a trusted host caller, not a live event subscriber or live COSMAXX runtime connection. The host must assemble signals from trusted sources, ground them in verified evidence, and separately invoke the existing authorization and execution boundaries. The cycle function itself has no persistence, network, WARP GATE, or executor side effects.

## Sequential cloud pipeline

Workflow: `.github/workflows/cosmos-phase-pipeline.yml`

| Phase | Automated gate |
|---|---|
| 2 — Benchmark | Typecheck, full tests, 31-sample benchmark, retained JSON artifact |
| 3 — COSMAXX | Recommendation bridge and cycle composition tests: route mapping, evidence, staleness, approval and authority invariants |
| 4 — WARP GATE | Canonical authorization and grant contract suite |
| 5 — Evidence | Canonical evidence adapter contract suite |
| 6 — Pilot | Synthetic non-production mixed-signal workload |
| Final | Lint and production build |

The workflow is sequential: any failed step stops later phases. The benchmark artifact is retained for 30 days. This pipeline validates code and contracts; it does not autonomously invent or implement missing future modules.

## Governance and release gates

- WARP GATE remains the sole authorization authority.
- Consequential actions require human approval.
- No permission grants, database migrations, production activation, PR merge or deployment are performed by this workflow.
- Phase 7 remains a human-reviewed release-readiness gate.
- CI success is not proof of L4 qualification or production readiness.
- No production traffic, live telemetry or real-world action is part of the synthetic pilot.

## Validation commands

- `npm run typecheck`
- `npm run test:all`
- `npm run benchmark:attention`
- `npx tsx --test test/cosmos/attention-cosmaxx-adapter.test.ts`
- `npx tsx --test test/cosmos/attention-runtime.test.ts`
- `npx tsx --test test/cosmos/attention-pilot.test.ts`
- `npm run lint`
- `npm run build`
