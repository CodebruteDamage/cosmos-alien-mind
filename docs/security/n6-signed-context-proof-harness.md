# N6 Build — Signed Database Context Proof Harness

This milestone adds an application-side cryptographic verification component and unit tests. It does **not** establish production database isolation by itself.

## Files

- `lib/cosmos/db-context-token.ts`: strict HS256 compact-token verifier with key ID selection, constant-time signature comparison, issuer/audience/subject/tenant/action/resource/policy binding, expiry, future-issued checks, and a maximum 60-second lifetime.
- `test/cosmos/db-context-token.test.ts`: positive and negative tests for signature forgery, unknown key, expiry, excessive lifetime, claim substitution, clock skew, and algorithm downgrade.

## Security boundaries

- The signing key must be held by WARP GATE or an approved signing service. It must not be shared with browser code or the ordinary application runtime.
- PostgreSQL must independently verify the signed assertion before RLS trusts any tenant/subject claim. An app-side check is not a substitute.
- The token's `jti` is a unique identifier, but replay prevention is not implemented by this verifier. A database-side one-time nonce/replay policy is still required if the assertion is single-use.
- HS256 is a proof-of-concept choice. Production key custody, rotation, database-side verifier support, extension availability, and compromise blast radius require review. Prefer asymmetric signing if the database can verify signatures without possessing the signing private key.
- No token or key is generated for production. Tests use a fixed dummy key only.

## Current limitations

- No WARP GATE integration exists.
- No PostgreSQL verifier or RLS policy exists.
- No Neon connection or schema is touched.
- No runtime endpoint calls this verifier.
- No live database integration tests have run.

## Acceptance gate

Run `npm run test:cosmos` and `npm run typecheck` in CI. Before RLS implementation, independently implement and test database-side signature verification and prove that a SQL caller cannot forge context by setting arbitrary custom GUCs.
