# COSMOS Dual MAXX — Phase 04 Live Runtime Integration Requirements

## 1. Objective
Define the acceptance requirements for live, read-only runtime telemetry and intelligence evaluation sources. Preserve the independent Inference MAXX and Intelligence MAXX boundaries already defined by the Phase 02 contracts and Phase 03 adapters.

## 2. Architecture decision
Use provider-neutral ports as the stable integration boundary:
- `InferenceTelemetrySource.readSnapshot({ trace_id, signal })`
- `IntelligenceEvaluationSource.evaluateSet({ trace_id, model_id, evaluation_set_id, rubric_id, signal })`

Do not hard-code a runtime vendor into the core. A concrete source adapter is selected only after runtime discovery confirms the actual local or remote runtime, endpoint/API availability, authentication model, and metric coverage. The first integration must be read-only.

## 3. Inference MAXX telemetry requirements
A production-capable telemetry source MUST:
1. Identify the runtime/provider and model identifier from authoritative runtime metadata.
2. Collect only metrics actually exposed by the runtime or host; never fabricate unavailable values.
3. Record sample timestamp, source identity, collection interval, and evidence reference for each snapshot.
4. Support cancellation and bounded request timeouts.
5. Distinguish unsupported, unavailable, and measured-zero metrics.
6. Preserve units and aggregation semantics (instantaneous, average, percentile, cumulative).
7. Report throughput and latency only when the runtime provides sufficient measurement semantics; label externally measured values separately.
8. Collect CPU/GPU/memory utilization only through an explicitly authorized, read-only host telemetry provider. Runtime API data and host OS data must remain distinguishable.
9. Avoid collecting prompts, completions, tokens' text, credentials, or unrelated process contents.
10. Fail closed on malformed, stale, incomplete, or contradictory source data.

## 4. Intelligence MAXX evaluation requirements
An evaluation source MUST:
1. Use a versioned, approved evaluation-set identifier and rubric identifier.
2. Record dataset version, rubric version, sample size, evaluation timestamp, and evaluator implementation/version in evidence metadata.
3. Keep task success, factual accuracy, evidence alignment, reasoning validity, instruction adherence, calibration, and hallucination rate as separate metrics.
4. Declare denominator, scoring scale, aggregation method, and missing-data policy.
5. Support reproducible runs and deterministic fixtures where possible.
6. Redact sensitive content from logs and evidence; use synthetic or privacy-reviewed datasets by default.
7. Record evaluator limitations and uncertainty; do not infer quality from runtime speed.
8. Reject incomplete evaluations rather than marking them completed.

## 5. Correlation and governance
- Reports correlate only on a shared trace ID and compatible model/runtime identity.
- Each engine validates its own report independently.
- A missing report, mismatched trace/model, stale evidence, failed status, or validation error blocks policy review.
- Correlation does not merge, normalize, average, or rank runtime and intelligence metrics.
- `eligible_for_policy_review` is not approval to activate, tune, remediate, deploy, or modify production.
- WARP GATE remains the authorization boundary for any execution beyond read-only observation.

## 6. Security and operational requirements
- Least-privilege, read-only credentials only.
- No secrets in source, fixtures, logs, reports, or evidence payloads.
- Explicit endpoint allowlist and connection timeout.
- No network scanning, port discovery, or automatic endpoint guessing.
- No automatic runtime start/stop, model loading, parameter changes, optimization, or remediation.
- No persistence until retention, access control, encryption, and deletion requirements are approved.
- Host telemetry collection requires explicit host-level permission and documented data scope.

## 7. Runtime discovery checklist
Before choosing the first concrete runtime adapter, record:
- Runtime name and version.
- Local versus remote deployment.
- Supported read-only health/metrics endpoints and authentication.
- Model identity and provider identity availability.
- Available latency/throughput fields and exact semantics.
- GPU/CPU/memory metrics source and permissions.
- Cancellation/timeout behavior.
- Network exposure and endpoint allowlist.
- Sample response fixture with secrets and personal content removed.

Supported candidate runtimes may include LM Studio, Ollama, llama.cpp server, and vLLM. This list is a discovery shortlist, not an assertion that any one is installed or selected.

## 8. Acceptance criteria
Phase 04 is complete only when:
- A runtime is discovered and selected from verified environment evidence.
- A concrete read-only InferenceTelemetrySource passes contract and integration tests.
- An approved versioned evaluation set and rubric are selected.
- A concrete IntelligenceEvaluationSource passes reproducibility, privacy, and contract tests.
- Unsupported metrics remain absent rather than being fabricated as zero.
- Cancellation, timeout, stale-data, malformed-data, and source-failure tests pass.
- Evidence provenance is independently reviewable.
- Full COSMAXX regression, typecheck, lint, and production build pass.
- WARP GATE authorization is obtained before any non-read-only activation.

## 9. Current phase boundary
This document is a requirements baseline only. It does not claim a runtime has been detected, a provider has been selected, live telemetry has been collected, or an evaluation dataset has been approved. No production runtime is connected or modified.
