# WARP GATE Production Trust Boundary v1

Status: Reference implementation added; production activation remains blocked.

## Trust boundary

1. Better Auth establishes the human/service session and tenant context.
2. The COSMOS host constructs the execution envelope from trusted server-side identity and task state.
3. WARP GATE issues a compact JWS grant. The model and caller never supply signing keys or trusted identity claims.
4. The executor validates the grant with an Ed25519 public key pinned in server configuration.
5. The executor compares the complete signed payload with the expected normalized v1.2 claim set.
6. The executor atomically consumes both grant ID and tenant-bound request nonce in durable storage before returning authorization success.
7. Only then may the separately registered bounded capability handler run.

## Implemented in this candidate

- Ed25519 compact JWS verifier accepting EdDSA/JWT only.
- Strict full-payload equality against expected normalized claims.
- Issuer and audience pinning.
- Issue/expiry validation with bounded clock skew.
- Replay-store interface and Neon-backed implementation.
- SQL migration with unique grant ID and tenant+nonce constraints and an atomic single-use function.
- Adversarial unit tests for untrusted keys, algorithm downgrade, expiry, issuer/audience drift and duplicate consumption.

## Deployment requirements

- WARP_GATE_ED25519_PUBLIC_KEY: PEM-encoded Ed25519 public key supplied through the deployment secret manager.
- WARP_GATE_ISSUER: exact trusted issuer identifier.
- WARP_GATE_AUDIENCE: exact executor audience identifier.
- DATABASE_URL: server-only Neon connection string.
- Least-privilege database role with EXECUTE on cosmos_consume_warp_gate_grant; no direct table write access.

The Python WARP GATE issuer must emit the same compact JWS payload representation and Ed25519 algorithm. Cross-language compatibility must be tested using a non-production fixture. The migration has not been applied and database permissions have not been provisioned.

## Remaining limitations

Key rotation/JWKS, KMS/HSM signing, distributed rate limiting, approval consumption, durable tamper-evident audit anchoring, and independent security review remain outstanding. This code is not wired into the production execution path. Passing unit tests do not establish production trust or L4 certification.

## Fail-closed rule

Missing configuration, signature failure, claim mismatch, expiry, database failure, replay, or unknown issuer/audience must deny execution. No local allow fallback is permitted.
