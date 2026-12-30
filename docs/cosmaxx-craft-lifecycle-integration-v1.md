# COSMAXX + CRAFT Reusable Lifecycle Integration v1

## Scope
This integration reuses the existing CRAFT deterministic blocker assessor and the existing COSMAXX Engine Registry. It adds no second scoring engine, registry, or policy authority.

## Flow
1. Caller supplies a blocker and provenance-backed evidence references.
2. `assessWithCraft` invokes the canonical CRAFT implementation.
3. The adapter translates the assessment into the existing COSMAXX recommendation contract.
4. The recommendation remains approval-required and recommendation-only.
5. The existing Engine Registry governs metadata lifecycle transitions.
6. The registry delegates lifecycle authorization to the injected WARP GATE port.

## Authority
- CRAFT owns blocker scoring and next-step recommendations.
- COSMAXX owns capability integration and Engine lifecycle metadata.
- WARP GATE is the sole lifecycle authorization authority.
- Human approval is required before transition to ACTIVE.
- This integration does not execute remediation or activate an Engine.

## Evidence and limitations
The adapter requires at least one evidence reference. The caller remains responsible for authenticating the source and verifying evidence contents; a non-empty reference alone is not proof of evidence validity.
The existing Engine Registry still uses in-memory state. A Neon persistence adapter has now been added as a separate foundation: it reuses `cosmos_system_state` for a versioned canonical snapshot and `cosmos_audit_events` for durable write events. Compare-and-swap writes reject stale versions and the audit insert is coupled to a successful state write. The adapter is not yet wired into the Engine Registry, and end-to-end restart recovery has not yet been demonstrated. Production WARP GATE wiring and deployment wiring remain unimplemented.

## Validation
Run `npm run test:cosmaxx`, `npm run test:craft`, `npm run typecheck`, `npm run lint`, and `npm run build`.

## Release gate
Do not activate or deploy to production until durable registry storage, real WARP GATE integration, security review, rollback evidence, CI success, and explicit production authorization are verified.
