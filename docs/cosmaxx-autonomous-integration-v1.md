# COSMAXX Autonomous Integration Framework v1

## Status
Implementation candidate on an isolated branch. Not production integrated, not Green Card certified, and not authorized for deployment.

## Existing architecture reused
- The existing COSMAXX recommendation-only runtime adapter and shared contract remain intact.
- The existing seven-domain identifier contract remains canonical.
- WARP GATE remains the sole authorization authority for lifecycle changes.
- This phase adds a metadata-only Engine registry and governed lifecycle transitions. It does not create a second policy engine.

## What this slice implements
1. Engine manifest validation and stable identity.
2. Duplicate Engine ID detection.
3. Duplicate active capability ownership detection.
4. Explicit dependency metadata and self-dependency rejection.
5. Lifecycle states: DISCOVERED, QUALIFIED, REGISTERED, ACTIVE, SUSPENDED, RETIRED.
6. Evidence required for every lifecycle transition.
7. WARP GATE authorization required before every lifecycle transition.
8. Human approval reference required before ACTIVE.
9. Fail-closed handling for authorization errors and malformed decisions.
10. Defensive copies from registry reads to reduce accidental in-memory mutation.

## Deliberate non-goals
- No dynamic code loading, Engine execution, plugin installation, deployment, or production writes.
- No local allow-all WARP GATE implementation.
- No persistence or distributed locking in this in-memory reference implementation.
- No automatic human-approval fabrication.
- No claim of L5 autonomy or production readiness.

## Lifecycle
DISCOVERED -> QUALIFIED -> REGISTERED -> ACTIVE
Any non-terminal state may be retired. REGISTERED and ACTIVE may be suspended. SUSPENDED may return to REGISTERED or ACTIVE only after WARP GATE authorization. RETIRED is terminal.

## Integration contract
The `EngineLifecycleAuthorization` port must be implemented by a trusted server-side adapter to the canonical WARP GATE service. The registry fails closed when that adapter is unavailable or returns malformed data. The adapter must bind the authorization decision to the exact Engine ID, lifecycle action, evidence references, and approval reference.

## Validation
Run:
- `npm run test:cosmaxx`
- `npm run typecheck`
- `npm run lint`
- `npm run build`

Passing local tests is necessary but insufficient for Green Card. CI evidence, canonical WARP GATE adapter verification, regression results, rollback procedure, and human review are still required.

## Rollback
The feature is additive and isolated under `lib/cosmaxx/engine-registry.ts`. Revert the isolated branch commit or remove the registry export and its tests/docs. No database schema, production configuration, deployment, or existing runtime adapter changes are required for rollback.


Validation note: GitHub Actions is the authoritative CI evidence source for this isolated branch. No local execution or production integration is implied by this specification.
