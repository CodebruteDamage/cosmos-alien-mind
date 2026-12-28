# COSMAXX Phase 02 — Autonomous Discovery and Qualification

## Status
Implemented on an isolated branch. CI validation is required before considering this phase Green. No production changes or Engine activation are performed.

## Existing capabilities reused
- Phase 01 `CosmaxxEngineRegistry` remains the identity and capability-ownership source of truth.
- Existing Engine manifest and evidence-reference types are reused.
- WARP GATE remains the authorization boundary for lifecycle transitions.
- This phase adds a metadata-only discovery-batch analyzer and qualification report.

## Implemented behavior
1. Batch candidate discovery from explicitly supplied manifests.
2. Duplicate Engine ID detection within the registry and discovery batch.
3. Duplicate capability ownership detection within the batch and against the registry.
4. Dependency existence checks against registered Engines and candidate batches.
5. Dependency-cycle detection.
6. Dependency-first ordering for candidate batches.
7. Evidence presence and shape validation.
8. Six explicit qualification gates and a deterministic score.
9. GREEN / AMBER / RED qualification outcomes.
10. Explicit non-authorization: analysis cannot register, activate, execute, or deploy an Engine.

## Qualification semantics
- GREEN: all six gates pass and score is at least 85. This is a qualification result only.
- AMBER: no hard identity, capability, manifest, evidence-shape, or cycle failure, but dependency closure is incomplete.
- RED: invalid manifest, duplicate identity/capability, missing or malformed evidence, or dependency cycle.

No score can override a failed mandatory gate. GREEN never substitutes for WARP GATE authorization or human activation approval.

## Security boundary
Candidate code is never imported, initialized, executed, or fetched. The analyzer accepts metadata only. It does not persist candidate data or make network calls. Candidate dependency batches are topologically ordered for planning; this does not imply their registration.

## Validation
- `npm run test:cosmaxx`
- `npm run typecheck`
- `npm run lint`
- `npm run build`

## Rollback
Revert the Phase 02 branch commits or remove `lib/cosmaxx/qualification.ts`, its export, tests, documentation, and workflow trigger changes. Phase 01 registry behavior remains intact.
