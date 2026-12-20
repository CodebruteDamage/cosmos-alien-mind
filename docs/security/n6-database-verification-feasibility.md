# N6.2 — Database-verifiable authorization: feasibility gate

**Status:** Architecture spike / implementation blocked  
**Branch:** `security/n6-isolated-rls-foundation`  
**Scope:** Isolated development only. No database, credential, environment, deployment, or production changes.

## Decision

Do not implement RLS policies that trust caller-settable custom PostgreSQL settings as authenticated identity. Do not treat the existing application-side HS256 verifier as a database security boundary.

The database must derive tenant authorization from a trust source the application runtime cannot forge. The design is not ready for SQL implementation until that property is demonstrated by adversarial tests.

## Evidence

1. PostgreSQL 18's official `pgcrypto` documentation lists digest/HMAC, password hashing, encryption/decryption and random-data functions. Its PGP section explicitly states that PGP signing is not supported. The documented API does not provide a general JWT/RSA/ECDSA signature-verification primitive suitable for independently validating the proposed signed context assertion.
2. Neon documents HTTP queries as single-query or predetermined non-interactive transactions; WebSocket Pool/Client is the supported route for interactive transactions and session semantics. Transport choice does not authenticate a tenant claim.
3. The current `lib/cosmos/db-context-token.ts` verifier runs in the application process only. A database policy cannot rely on its result unless the database independently verifies the assertion or obtains identity through a separately trusted channel.
4. The required database-side anti-replay property is not implemented. A `jti` claim by itself is only an identifier; it is not replay prevention.

## Architecture candidates to evaluate

| Candidate | Security property required | Current disposition |
|---|---|---|
| Database-verifiable asymmetric assertion | Database verifies signature using public verification material; signing private key never reaches runtime/database; claims bind issuer, audience, subject, tenant, action, resource, expiry and policy version | Preferred research direction, but native PostgreSQL/Neon verification capability is not proven |
| Trusted authorization/data-access broker | Broker verifies identity and WARP GATE decision, then accesses DB through a narrowly privileged boundary unavailable to untrusted request code | Viable alternative to investigate; broker isolation and credential custody must be demonstrated |
| Per-tenant database roles/credentials | Database role identity itself maps to tenant and cannot be selected or impersonated by request input | Strong database-native identity property, but operational scale and pooling implications need evaluation |
| Caller-settable GUC + RLS | Caller can set the identity value directly | Rejected as an independent security boundary |
| Application-only token verification + GUC | Compromise of application query path can bypass tenant claim validation | Rejected as an independent security boundary |
| Shared HMAC secret accessible to DB and app | Any party with the shared secret can mint assertions | Not approved; proof-of-concept only |

## Required proof gates

- [ ] Confirm exact PostgreSQL 18 and Neon extension/runtime capabilities on a disposable branch; do not infer availability from generic PostgreSQL documentation.
- [ ] Demonstrate a database-side verifier or broker boundary that an ordinary runtime SQL caller cannot forge.
- [ ] Prove private signing material is absent from database and ordinary application runtime if asymmetric signing is selected.
- [ ] Prove replay prevention atomically at the trust boundary, including concurrent duplicate submission.
- [ ] Bind assertion to issuer, audience, subject, tenant, action, resource, expiry, policy version and unique identifier.
- [ ] Deny missing, malformed, expired, replayed, wrong-tenant, wrong-resource, wrong-action, wrong-policy and indeterminate assertions.
- [ ] Prove the runtime role cannot bypass RLS, alter policies, change verifier material, assume privileged roles, or call unrestricted SECURITY DEFINER functions.
- [ ] Prove tenant A cannot read or mutate tenant B data, including child/message records, under concurrent requests.
- [ ] Prove WARP GATE denial/unavailability fails closed and produces privacy-safe audit evidence.
- [ ] Keep legacy rows inaccessible until ownership is established and approved.

## Immediate implementation boundary

Allowed now:
- Continue isolated source-level verifier hardening and tests.
- Add threat-model documentation and disposable local test harnesses.
- Inspect official Neon/PostgreSQL capabilities read-only.

Not allowed without a separate target-specific approval:
- Applying SQL or migrations to any Neon branch.
- Creating/changing database roles, RLS, extensions, secrets, environment variables or branch protection.
- Changing production mappings, deploying, merging, or backfilling legacy ownership.

## Exit criteria

N6.2 may advance to database prototype only when one candidate demonstrates a non-forgeable database trust boundary and replay behavior in a disposable environment. Until then, the PR remains draft and production readiness remains blocked.

## References

- PostgreSQL 18 pgcrypto: https://www.postgresql.org/docs/18/pgcrypto.html
- Neon serverless driver and transaction modes: https://neon.com/docs/serverless/serverless-driver
