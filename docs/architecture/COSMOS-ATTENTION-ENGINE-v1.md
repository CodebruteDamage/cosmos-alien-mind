# COSMOS ATTENTION ENGINE v1.0

**Status:** Initial implementation candidate on isolated feature branch.  
**Mode:** Deterministic, stateless attention scoring and routing.  
**Position:** Capability module under COSMOS Core; not a separate agent.

## Responsibility

The Attention Engine evaluates structured signals and recommends one of four routes:

- `FOCUS` — high-priority work suitable for current attention.
- `MONITOR` — retain for context and reassessment.
- `SUPPRESS` — low-priority or duplicate signal; preserve the reason.
- `ESCALATE` — high-risk signal requiring governance review.

The engine does not invoke tools, execute tasks, grant capabilities, authorize access, or persist memory.

## Scoring model

A deterministic 0–100 triage score uses:

| Dimension | Weight |
|---|---:|
| Relevance | 30% |
| Urgency | 25% |
| Impact | 20% |
| Risk class | 15% |
| Input confidence | 10% |

Risk mapping: low=10, moderate=35, high=70, critical=100. Priority bands are LOW (<40), NORMAL (40–64.99), HIGH (65–84.99), and CRITICAL (85–100).

The score is a routing heuristic, not a probability of truth. Upstream systems must ground all input dimensions in evidence.

## Routing precedence

1. Critical risk -> ESCALATE.
2. High risk with urgency >=60 -> ESCALATE.
3. Unavailable source -> MONITOR, unless a higher-risk escalation rule already applies.
4. Degraded source with score >=65 -> MONITOR pending evidence recovery.
5. Low score, low urgency/impact and low risk -> SUPPRESS.
6. Score >=65 -> FOCUS.
7. Otherwise -> MONITOR.

Duplicate signals sharing a deduplication key retain one representative. Route precedence is ESCALATE, FOCUS, MONITOR, then SUPPRESS; score and observation time break ties within a route. This prevents a high-scoring duplicate from hiding a governance escalation. Other copies are marked SUPPRESS with a pointer to the winner. Focus-switch hysteresis retains the prior focus unless a challenger exceeds it by the configured margin.

## Integration boundaries

- **COSMOS Core:** hosts this pure capability.
- **COSMAXX:** may consume the report as a recommendation; this module does not invoke COSMAXX.
- **WARP GATE:** remains the sole authorization authority. It must independently authorize protected actions using the canonical execution contract.
- **PURIFY / Evidence:** upstream evidence must validate signal provenance and input quality.
- **Human approval:** consequential actions retain action-specific approval requirements.

A route of FOCUS or ESCALATE is never an execution grant. The report explicitly returns `executionAuthorized: false`.

## Correctness validation

Test file: `test/cosmos/attention-engine.test.ts`  
Run: `npm run test:cosmos`

Acceptance cases:
- ATT-001 relevance ranking
- ATT-002 priority classification
- ATT-003 urgency weighting
- ATT-004 duplicate suppression
- ATT-005 context/evidence reference retention
- ATT-006 focus-switch hysteresis
- ATT-007 high-risk escalation
- ATT-008 governance non-authority invariant
- ATT-009 bounded batch/resource behavior
- ATT-010 unavailable-provider recovery routing
- ATT-011 escalation preservation during duplicate suppression

## Performance benchmark

Run: `npm run benchmark:attention`

The cloud workflow benchmarks batch sizes 1, 50, 100, 200 and 500 using deterministic synthetic inputs. It performs warm-up iterations and seven measured samples per batch size, then records:

- Per-evaluation latency: min, p50, p95, p99, max and mean.
- Evaluations per second and signals per second.
- Informational process heap delta.
- Node version, runner platform, architecture and CPU model.

GitHub Actions uploads `artifacts/attention-benchmark.json` as a 30-day artifact. The benchmark is a sequential single-process microbenchmark, not a production concurrency or stress test. Heap delta is GC-sensitive. No pass/fail performance threshold is asserted until a stable baseline is collected on comparable runners.

## Limitations and release gates

- This milestone is stateless; memory, audit persistence and telemetry transport are not implemented.
- Input confidence and source status are caller-supplied and require trusted upstream provenance.
- The engine is not connected to production COSMAXX or WARP GATE adapters.
- Local Core integration and local test execution remain pending until the authorized workstation is online.
- Passing CI and a benchmark run are necessary but not sufficient for L4 qualification or production deployment.
