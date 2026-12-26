# COSMOS Trusted Event Ingress — J2 Design Slice

**Status:** Branch-only reference implementation; host integration and security qualification pending.

## Boundary

The ingress adapter composes existing authenticated-principal and ATTENTION contracts with injected host ports for source verification, atomic replay claims, PURIFY inspection, and append-only audit. It does not create a second identity provider, PURIFY engine, audit database, or event broker.

## Processing order

1. Validate the strict versioned envelope and 32 KiB JSON payload limit.
2. Match envelope tenant and subject to the already authenticated principal.
3. Enforce bounded timestamps.
4. Verify source identity and exact tenant/subject binding.
5. Atomically claim the tenant/source/event tuple to reject replay.
6. Require PURIFY approval before any signal reaches ATTENTION.
7. Append an audit record with source digest, provenance and correlation.
8. Run deterministic ATTENTION; report remains non-authorizing.

## Security constraints

- Missing or unavailable dependencies fail closed.
- Event payload is untrusted data, never executable instructions.
- A SHA-256-shaped digest is metadata only here; this adapter does not recompute or authenticate it.
- Atomic replay storage, cryptographic source authentication, PURIFY policy enforcement, and durable append-only audit must be supplied by trusted host adapters.
- No live connector, Neon write, sensitive Neural Link retrieval, WARP GATE grant, or action execution is enabled.
- The current implementation is not production-qualified until adapter contracts are bound to verified services and adversarial integration tests pass.
