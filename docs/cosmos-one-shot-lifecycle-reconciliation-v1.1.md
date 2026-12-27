# COSMOS Unified One-Shot Lifecycle — Repository Reconciliation v1.1

## Mission contract
One mission input is processed through one governed lifecycle and returns one consolidated result. Internal phases run autonomously within authorized scope; security blockers, authorization boundaries, and scope expansion remain hard stops.

## Component ownership
- COSMOS Core: mission interpretation and coordination.
- SKYDIVE: the single permanent lifecycle orchestrator.
- CRLL: reusable mission configuration, not a second lifecycle.
- WARP GATE: authoritative authorization and policy enforcement.
- Existing adapters: perform approved actions.
- Existing Task Ledger and persistence: mission state and audit history.
- VER: evidence registration and provenance.
- VBR and MBE: board registry and presentation, only when discovered and verified.

## Lifecycle
INITIATE → PERCEIVE → INTERPRET → PLAN → GOVERN → EXECUTE → OBSERVE → VERIFY → RECOVER → LEARN → CLOSE.
The executable state vocabulary must remain aligned with the repository MissionStatus contract, including exception and terminal states.

## Execution contract
1. Discover existing capabilities and registries before adding components.
2. Assemble a mission loadout from verified capabilities.
3. Purify duplication and conflicts without deleting working components absent impact analysis.
4. Reconcile interface, dependency, ownership, and version contracts.
5. Validate against the actual adapter registry.
6. Obtain mission-bound WARP GATE authorization.
7. Execute only explicitly permitted actions in an isolated target.
8. Observe, independently verify, record evidence, and recover or close.
9. Return one consolidated result with evidence and blockers.

## Qualification
- AMBER: required registry, integration, test, or evidence remains unverified.
- Pre-build GREEN: prerequisites pass; authorizes only the isolated build.
- Post-build GREEN: implementation passes required tests and independent verification.
- Production release: separate authorization.

## Repository findings
- SKYDIVE mission controller and lifecycle types exist.
- CRLL loadout contract exists.
- No adapter registry was found in the inspected lib directory; adapter IDs are therefore intentionally unconfigured.
- Lifecycle catalogue is aligned with MissionStatus, including escalated and rejected.
- The prior placeholder adapter ID was removed because a name is not proof of registration.
- Qualification workflow now targets the active feature branch and supports manual dispatch.
- Master Analyzer remains AMBER until a real isolated adapter and remaining integration dependencies are discovered and verified.

## Non-goals of this change
No autonomous executor, live WARP GATE service connection, persistence implementation, Master Analyzer domain implementation, VER/VBR/MBE adapter registration, branch merge, or production deployment.
