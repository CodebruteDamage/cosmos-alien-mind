# COSMOS Dual MAXX — Phase 03 Adapter Boundary

## Implemented
- Inference MAXX adapter accepts an injected telemetry source and emits a validated runtime-only report.
- Intelligence MAXX adapter accepts an evaluation-set/rubric request and emits a validated quality-only report.
- Both adapters support AbortSignal cancellation, injected report-ID generation, and injected clocks for deterministic tests.
- Invalid source output is rejected; no partial report is promoted as completed.

## Deliberate limitations
- No host-specific GPU/CPU collector is wired in.
- No model provider is invoked.
- No evaluation dataset is created or loaded.
- No persistence, optimization, automatic remediation, engine activation, or production integration is performed.
- Intelligence adapter does not accept raw prompts, completions, credentials, or personal content; evaluator implementations must keep dataset handling behind the injected port and provide redacted evidence references.

## Next qualification work
1. Implement environment-specific read-only telemetry sources.
2. Select and version an approved, privacy-reviewed evaluation set and rubric.
3. Add adapter integration tests against those sources.
4. Verify cancellation, timeouts, sampling cadence, redaction, and source provenance.
5. Re-run full regression and review WARP GATE authorization before any activation.
