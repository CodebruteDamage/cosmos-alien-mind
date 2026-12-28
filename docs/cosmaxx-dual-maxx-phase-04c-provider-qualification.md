# COSMOS Dual MAXX — Phase 04C Provider Qualification Gate

## Purpose

Define the evidence required before adding the first provider-specific inference telemetry mapper. This phase is intentionally provider-neutral until the target runtime is verified from the operator's environment.

## Entry criteria — all required

A Phase 04A discovery record must identify:

- Runtime product and exact version.
- Execution location: local workstation, container, or remote service.
- Evidence that the runtime is actually installed/running; command output or process metadata is sufficient when safely redacted.
- The exact read-only metrics endpoint, sourced from runtime documentation or the operator's existing configuration.
- The endpoint's authentication mode, without recording credentials or tokens.
- A redacted response fixture captured from that exact endpoint.
- Field definitions, units, timestamp semantics, model/provider identity semantics, and sampling interval.
- Host telemetry permission and source, if CPU/GPU/memory metrics are proposed.

No endpoint discovery by port scanning, URL guessing, or broad network probing is permitted. Do not start a runtime, load a model, change configuration, or expose a service to the network to satisfy discovery.

## Implementation boundary

Once entry criteria are met:

1. Add one provider-specific mapper for the verified response schema.
2. Keep transport in `ReadOnlyRuntimeHttpSource`; do not duplicate HTTP transport.
3. Keep the mapper pure: payload + observation timestamp in, contract snapshot out.
4. Preserve provider/model identity, source timestamp, units, metric semantics, and evidence references.
5. Omit unsupported metrics; never coerce missing values to zero.
6. Keep runtime metrics and host metrics separately sourced.
7. Pass the mapped snapshot through the existing `InferenceMaxxAdapter` and independent report validator.
8. Do not combine inference telemetry with Intelligence MAXX quality scores.

## Required test matrix

- Valid redacted fixture maps to expected contract fields.
- Missing optional metric remains absent.
- Missing required identity or timestamp fails closed.
- Unknown or changed schema fails closed.
- Numeric values reject NaN, Infinity, negative values where invalid, and wrong types.
- Units and aggregation semantics are preserved exactly.
- Source timestamp parsing, timezone, future timestamp, and staleness behavior are tested.
- Provider/model identity is retained without inference or substitution.
- Evidence references identify the source and observation interval.
- Transport timeout, caller cancellation, HTTP failure, redirect rejection, and origin allowlist remain covered.
- No prompts, completions, secrets, or unrelated process data enter the report or logs.

## Intelligence MAXX dependency

A live Intelligence MAXX adapter is a separate qualification track. It requires an approved evaluation-set ID, versioned rubric, evaluator identity/version, sample size, scoring scale, denominator, aggregation rules, missing-data behavior, privacy review, and reproducible redacted evidence. No dataset or rubric may be silently selected.

## Exit criteria

Phase 04C can be considered implementation-complete only when:

- Runtime identity/version and endpoint are verified by evidence.
- A redacted provider response fixture is checked in without secrets or user content.
- Provider-specific mapper and tests pass.
- Full COSMAXX tests, typecheck, lint, and production build pass in CI.
- Independent validation confirms provenance, freshness, and metric semantics.
- WARP GATE records the scope and authorization for the read-only integration.

## Current status

**BLOCKED — external evidence required.** The generic transport and test foundation are implemented, but no runtime/provider, endpoint, or real response fixture has been verified. This document does not claim a provider integration, live telemetry, runtime activation, or Green Card approval.

The next operator action is to reconnect the authorized workstation through RDC and provide the redacted Phase 04A discovery record. If workstation discovery is unavailable, provide equivalent verified runtime documentation and a redacted response fixture from the actual target environment.