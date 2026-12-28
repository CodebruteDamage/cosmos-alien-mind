# COSMAXX Phase 04 — Isolated Shadow Execution and Rollback

## Scope
Adds a deterministic, in-memory fixture runner for one fixed shadow write and exact restoration. It does not load candidate Engine code or execute arbitrary adapters. It has no filesystem, network, database, production credentials, production target, or registry access.

## Authorization
The runner requires an injected `EngineLifecycleAuthorization` port. It requests exactly `engine.integration.shadow_execute` with the Engine ID and qualification/scope evidence references. Missing, malformed, denied, or unavailable authorization fails closed before fixture mutation. No allow-all implementation is supplied by production code.

The current `cosmos-cyber-sec-ops` repository contains governance policy documents but explicitly lists WARP GATE implementation as pending. Therefore, the port is an integration seam only; this phase does not claim a live or canonical WARP GATE connection. Tests use a local stub strictly as a test double.

## Execution and rollback
1. Create a private in-memory fixture with a fixed baseline.
2. Apply one fixed mutation after authorization.
3. Compute SHA-256 digests for baseline and mutation.
4. Restore the exact baseline in a `finally` block.
5. Verify restored value and digest match the original baseline.
6. Emit evidence references for baseline, mutation, and rollback.

## Green boundary
A successful test proves only the deterministic in-memory fixture path. It does not prove actual candidate adapter compatibility, canonical WARP GATE integration, durable-state rollback, or production readiness. Phase 03's complete readiness evaluator remains a separate gate.

## Rollback
The module is additive. Revert the Phase 04 commit or remove `shadow-execution.ts`, its tests, export and this document. Phase 03 remains unchanged.
