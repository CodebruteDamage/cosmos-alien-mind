# COSMAXX Phase 03 — Governed Integration Readiness

## Scope
Phase 03 adds a deterministic evidence evaluator and a WARP GATE handoff payload. It does not execute adapter code or perform integration operations.

## Required gates
1. Adapter preparation evidence.
2. Compatibility test evidence.
3. Shadow execution evidence from an isolated, non-production environment.
4. Rollback validation evidence.

Each stage must have exactly one authoritative result, be marked passed, and include valid evidence references. Phase 02 qualification must be GREEN with every mandatory gate true. The target environment must be `isolated-shadow`.

## Authorization boundary
A fully evidenced request produces a `engine.integration.authorize` request payload. This is a handoff only: the module does not call WARP GATE, register an Engine, activate an Engine, write persistence, or deploy. Activation is always false. Production targets are blocked.

The canonical WARP GATE adapter remains to be connected and independently verified. A generated handoff is not an authorization decision.

## Rollback
This module is additive. Revert the Phase 03 commit or remove its module, export, tests, documentation, and workflow branch trigger. Phase 02 qualification remains unchanged.
