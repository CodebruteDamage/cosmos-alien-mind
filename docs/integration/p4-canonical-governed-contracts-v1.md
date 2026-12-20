# P4 — Canonical Governed Contracts v1

Status: implementation branch created; schemas and test cases committed; runtime integration and execution validation pending.

## Scope

This branch introduces the first shared Zod contract boundary in `lib/contracts/cosmos-contracts.ts`:

- `CosmosIdentityContext`
- `CosmosExecutionEnvelope`
- `CosmosAuthorizationReceipt`
- `CosmosEvidenceReference`
- `CosmosEvidenceRecord`

The contract keeps task risk separate from authorization risk and binds authorization receipts to actor, tenant, task, workflow, step, capability, action, scope digest, parameter digest, policy version, risk, expiry and nonce.

## Security boundary

These schemas validate structure only. They do not authenticate actors, verify signatures, consume nonces, establish evidence provenance, persist approvals, write durable audit records, or authorize execution.

WARP GATE remains the sole authorization authority. A parsed receipt is not a verified grant. The trusted host must verify issuer/signature, exact envelope binding, expiry and revocation, then atomically consume the nonce. Failed verification must fail closed.

Evidence with trust state `unverified` must not be treated as approved evidence. A digest proves content identity only; it does not prove source authenticity or correctness.

## Test command

Run:

```sh
npm run test:contracts
```

The test suite covers valid envelope parsing, missing identity, malformed digests, unknown fields, tenant binding and evidence digest/trust-state structure.

## Not included

- No production identity provider or authentication adapter
- No cryptographic grant verifier or nonce store
- No durable approval or append-only audit implementation
- No trusted provider registry or revocation service
- No ORCH, TPO, Neural Link, Evidence Engine or 12 GAP runtime wiring
- No database migration, deployment, merge or production activation

## Acceptance gates

1. Contract tests pass in the target Node runtime.
2. TypeScript and application build pass.
3. Existing workflow runtime is adapted without treating a Boolean allow decision as proof of authorization.
4. WARP GATE host verifies and consumes task-bound grants.
5. Evidence provenance is independently verified and durably recorded.
6. Security tests cover replay, expiry, cross-tenant access, scope mismatch, parameter mismatch and audit-store failure.
7. Independent validation approves the integration before merge.

Certification remains NOT CERTIFIED until all mandatory implementation, runtime, security and independent validation gates pass.
