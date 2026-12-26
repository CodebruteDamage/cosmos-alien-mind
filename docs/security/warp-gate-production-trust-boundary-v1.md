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

## Application issuer transport contract

The conversation API uses `lib/cosmos/conversation-warp-gate-provider.ts` to call the authoritative WARP GATE v1.2 issuer. This adapter is fail-closed and returns no provider unless every required server-side setting is present.

Required server-only settings:
- `WARP_GATE_AUTHORIZE_URL`: HTTPS endpoint implementing the request contract below. HTTP is accepted only for localhost outside production.
- `WARP_GATE_SERVICE_TOKEN`: server-only bearer credential, at least 32 characters.
- `WARP_GATE_ED25519_PUBLIC_KEY`: pinned Ed25519 public key used by the executor verifier.
- `WARP_GATE_ISSUER`, `WARP_GATE_AUDIENCE`: exact issuer and executor audience.
- `WARP_GATE_POLICY_VERSION`: policy version bound into the request and signed grant.
- `COSMOS_RUNTIME_DATABASE_URL`: dedicated least-privilege Neon connection for application data and atomic replay consumption. In production this is required; the legacy `DATABASE_URL` fallback is development-only.
- `AUTH_DATABASE_URL`: separate Better Auth database connection for authentication tables. Production authentication does not reuse the COSMOS runtime role.

The executor sends `POST {request: WarpGateV12Request}` with JSON content type and a server-only bearer token. Redirects are rejected, the request times out after five seconds, and the response is limited to 16 KiB. The issuer must return the normalized `WarpGateGrantBindingV12` object, including the compact Ed25519 JWS in `signedGrant`. The executor independently verifies every claim and atomically consumes the grant and tenant-bound nonce before allowing the API operation.

This is an explicit integration contract, not evidence that an issuer endpoint or credentials have been provisioned. Until the issuer implements this exact contract and its non-production signature/replay tests pass, protected API operations remain denied.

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
