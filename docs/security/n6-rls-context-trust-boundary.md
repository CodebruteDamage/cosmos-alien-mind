# N6 — RLS Context Trust Boundary (Security Gate)

**Status:** BLOCKED — do not apply an RLS migration based solely on caller-set custom GUC values.

## Executive finding

The proposed pattern

```sql
SELECT set_config('app.tenant_id', $tenant_id, true);
SELECT set_config('app.subject', $subject, true);
```

inside a transaction is transaction-scoped, but it is not an authenticated identity channel. A PostgreSQL role that can execute arbitrary SQL can generally set arbitrary custom two-part configuration parameters itself. Therefore, if RLS policies trust `current_setting('app.tenant_id')` and `current_setting('app.subject')` directly, a compromised runtime query path or SQL injection may impersonate another tenant.

**Conclusion:** transaction-local GUCs prevent accidental cross-transaction leakage; they do not, by themselves, prevent a caller from forging the tenant context.

This finding supersedes any interpretation of the N5 GUC design as a complete database security boundary.

## Required architecture decision

Before writing an enforceable RLS migration, choose and prove one of these trusted-context mechanisms:

1. **Cryptographically authenticated context:** WARP GATE issues a short-lived, audience-bound, tenant/subject/action-bound signed context assertion. PostgreSQL verifies it using a verification mechanism whose trust material is not readable or modifiable by the runtime role. Only a narrowly scoped database function may establish the transaction context after verification. Define key rotation, expiry, replay resistance, issuer/audience, policy version, and failure behavior.
2. **Database-enforced principal mapping:** use a database identity/role mapping that the runtime caller cannot arbitrarily change, with least-privilege grants and a tested tenant mapping strategy.
3. **Alternative isolation model:** if neither mechanism can be safely implemented and tested with the chosen Neon driver, select a different enforceable isolation boundary. Do not label plain custom GUCs as tenant isolation.

A SECURITY DEFINER helper is not automatically safe. It must have a fixed safe search_path, narrowly scoped EXECUTE grants, a non-login owner, no dynamic SQL, no caller-controlled object resolution, and protected verification material. The runtime role must not be able to read/alter that material or replace the helper.

## Non-negotiable controls

- WARP GATE decision must be explicit and fail closed for deny, missing, timeout, or indeterminate outcomes.
- Database context must be bound to the authenticated subject, tenant, audience, action/resource, expiry, and policy version.
- Context setup and protected statements must occur in one verified transaction.
- Runtime role must be non-owner, NOSUPERUSER, NOBYPASSRLS, and unable to alter policies, helper functions, keys, or schemas.
- Enable and FORCE RLS on every tenant-owned table only after the trusted-context proof passes.
- Unknown legacy ownership remains inaccessible; no inferred backfill.
- Do not grant the application direct access to auth/security key tables.
- Do not expose signed assertions, secrets, or tokens in logs.

## Required proof tests

1. No context: read returns zero rows; writes fail.
2. Valid Tenant A assertion: only A rows are visible/writable.
3. Valid Tenant B assertion: only B rows are visible/writable.
4. Forged tenant/subject without a valid signature: denied.
5. Expired, wrong-audience, wrong-issuer, wrong-policy-version assertions: denied.
6. Replayed or cross-request assertion behavior is explicitly tested.
7. Caller cannot change a validated context after establishment.
8. Caller cannot read or modify verification keys or replace verifier functions.
9. SQL injection simulation cannot switch tenant by setting custom GUCs.
10. Concurrent A/B requests, rollback, timeout, retry, and connection reuse cannot leak context.
11. Runtime role cannot bypass RLS or assume an owner/admin role.
12. Message access follows parent conversation authorization.

## Neon HTTP transaction note

Neon HTTP `sql.transaction([...])` can batch predetermined statements in a non-interactive transaction. That supports atomic context establishment plus protected statements, but does not solve caller forgery. Confirm exact behavior against the pinned `@neondatabase/serverless` version in an isolated PostgreSQL/Neon integration test before relying on it.

## Release gates

- This is a design-only security ADR.
- No SQL migration is approved or included by this change.
- No Neon role, branch, schema, RLS setting, credential, environment variable, or deployment may be changed by this milestone.
- Production remains blocked until canonical DB ownership is confirmed and the trusted-context mechanism passes independent review.

## N6 result

**Security review found a critical design gap before implementation.** This is a successful preventive stop, not an implementation failure. The safe next action is to design and test an authenticated database context mechanism, not to deploy the original GUC-only policy.
