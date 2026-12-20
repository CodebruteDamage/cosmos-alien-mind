# COSMOS WARP GATE ↔ Database Authorization Contract

**Status:** CONTRACT DRAFT — implementation blocked pending N6 trusted-context design.

## Request contract

A protected data operation must carry a server-derived principal and a WARP GATE decision. The API must never accept tenant, subject, role, capability, or policy version from request headers, query parameters, or body.

Required decision input:
- principal subject (verified server-side)
- tenant ID (verified active membership)
- requested capability
- action (read/list/create/update/delete)
- resource type and resource ID where applicable
- request correlation ID
- request origin/context
- policy version

Required decision output:
- `allow` or `deny`
- stable decision ID
- policy version
- evaluated capability/action/resource
- expiry or validity boundary
- reason code suitable for audit (no sensitive internals)

## Fail-closed semantics

The API must deny protected DB access when:
- WARP GATE is unavailable or not configured
- decision is deny, missing, malformed, expired, or indeterminate
- decision subject/tenant/action/resource does not match the request
- decision policy version is missing or unsupported
- trusted database context cannot be established
- mandatory audit persistence fails for an operation requiring durable audit

Do not silently fall back to membership-only authorization or application SQL predicates as the sole security boundary.

## Data access sequence

1. Parse bounded request and validate schema.
2. Verify server-side identity session.
3. Revalidate current organization membership.
4. Build a canonical authorization request from verified principal and validated operation.
5. Obtain WARP GATE decision; verify the response binding and validity.
6. Establish authenticated database context using the N6-approved mechanism.
7. Execute protected SQL within the same verified transaction.
8. Persist audit metadata with correlation ID, principal, tenant, action/resource, decision ID, policy version, outcome, and timestamp.
9. Return only the minimum response data.

## Audit exclusions

Never log passwords, session cookies, bearer tokens, signed context assertions, database URLs, secret material, or message content. User/tenant identifiers should be limited to approved audit identifiers and retention rules.

## Test requirements

- WARP GATE allow proceeds only for the exact bound operation.
- Deny/missing/timeout/indeterminate/malformed/expired decision never reaches protected SQL.
- Cross-tenant, cross-resource, and cross-action decision substitution is rejected.
- Replayed decisions are rejected where the decision contract requires single-use semantics.
- Audit success/failure behavior matches policy and is tested under sink outage.
- Identity membership revoked between requests is denied.
- No client-supplied tenant/subject/role/capability can override server-derived values.

## Implementation rule

Do not add a permissive placeholder or fake allow response. Until a real WARP GATE adapter is configured and verified, protected endpoints must remain unavailable (503/deny) rather than silently accepting authenticated membership as authorization.
