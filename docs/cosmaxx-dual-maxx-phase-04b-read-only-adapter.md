# COSMOS Dual MAXX — Phase 04B Read-Only Runtime Adapter

## Implemented foundation

The branch now contains `ReadOnlyRuntimeHttpSource`, a provider-neutral HTTP telemetry transport implementing the existing `InferenceTelemetrySource` port.

Implementation:
- `lib/cosmaxx/read-only-runtime-http-source.ts`
- `tests/cosmaxx/read-only-runtime-http-source.test.ts`
- Exported through `lib/cosmaxx/index.ts`

## Safety properties

- Requires an exact operator-supplied endpoint and explicit origin allowlist.
- Allows HTTPS, or HTTP only for loopback addresses.
- Rejects URL-embedded credentials and fragments.
- Issues GET only, disables caching, and rejects redirects.
- Supports bounded request timeout and caller cancellation through AbortSignal.
- Uses an injected synchronous header provider; credentials are not stored or logged by this source.
- Requires an injected runtime-specific response mapper.
- Rejects failed HTTP responses, malformed mapper output, invalid timestamps, future samples, and stale samples.
- Regression coverage includes timeout-triggered abort, caller cancellation, future-dated samples, malformed mapper output, redirects, non-allowlisted origins, and HTTP failures.
- Does not probe endpoints, scan ports, start runtimes, load models, or modify runtime configuration.

## Evidence boundary

The mapper must preserve actual source identity, model/provider identifiers, sample timestamp, metric units/semantics, and evidence references. Unsupported metrics must remain absent. This transport cannot independently prove that a mapper's interpretation is correct; provider-specific fixtures and contract tests are required.

## Not yet implemented or verified

- No concrete runtime/provider has been detected or selected.
- No actual endpoint has been confirmed or called.
- No real runtime response fixture exists.
- No live telemetry has been collected.
- No intelligence evaluation dataset or rubric has been approved.
- No production runtime has been connected or modified.

## Next gate

1. Obtain workstation discovery evidence from the operator using the Phase 04A runbook.
2. Select one runtime only when its exact read-only API and response schema are verified.
3. Implement a provider-specific mapper using a redacted captured fixture.
4. Test unsupported metrics, provenance, timestamp semantics, cancellation, timeout, HTTP errors, malformed payloads, and stale evidence.
5. Run COSMAXX tests, typecheck, lint, and production build in CI.
6. Keep the integration read-only until WARP GATE separately authorizes any expanded capability.

## Status

The generic transport foundation and its timeout/invalid-evidence regression hardening are implemented. The prior Phase 04B commit passed GitHub Actions; the subsequent hardening commit requires its own CI result. Runtime-specific evidence integration remains blocked on verified environment discovery. This is not a Green Card or runtime activation approval.
