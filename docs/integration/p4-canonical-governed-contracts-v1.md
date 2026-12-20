# P4 — Canonical Governed Contracts v1

Status: canonical schemas and an envelope-to-WARP-GATE adapter are committed on the isolated P4 branch. Tests are committed but have not been executed in this workflow.

## Scope

This branch introduces a shared Zod contract boundary in `lib/contracts/cosmos-contracts.ts`:

- `CosmosIdentityContext`
- `CosmosExecutionEnvelope`
- `CosmosAuthorizationReceipt`
- `CosmosEvidenceReference`
- `CosmosEvidenceRecord`

It also adds `lib/canonical-warp-gate-adapter.ts`, which:
- validates the envelope and returned receipt structure;
- compares actor, tenant, task, workflow, step, capability, action, scope digest, parameter digest, policy version, risk and approval reference;
- rejects invalid validity windows;
- calls the trusted host's `verifyAndConsume` port;
- returns allow only after that port reports successful verification and nonce consumption;
- fails closed on malformed data, mismatches, exceptions or failed host verification.

Scope digest is SHA-256 over a sorted JSON-encoded scope list. The parameter digest is supplied by the envelope producer and must be independently computed/verified by the trusted host against the exact parameters dispatched.

## Security boundary

The schemas and adapter do not themselves authenticate actors, verify cryptographic signatures, establish issuer trust, check provider revocation, persist approvals, or implement an atomic nonce store. Those remain mandatory trusted-host responsibilities.

The `verifyAndConsume` implementation MUST verify issuer/signature, expiry, revocation and every expected claim, and atomically consume the nonce. A mock or non-atomic implementation is not production authorization.

WARP GATE remains the sole authorization authority. A parsed receipt is not a verified grant.

Evidence with trust state `unverified` must not be treated as approved evidence. A digest proves content identity only; it does not prove source authenticity or correctness.

## Test command

Run:

```sh
npm run test:contracts
```

The committed adapter tests use a mock WARP GATE host. They verify adapter binding and fail-closed behavior; they do NOT prove cryptographic verification, durable replay protection, production identity, or actual runtime dispatch.

## Not included

- No production identity provider or authentication adapter
- No cryptographic grant verifier or atomic durable nonce store
- No durable approval or append-only audit implementation
- No trusted provider registry or revocation service
- No ORCH, TPO, Neural Link, Evidence Engine or 12 GAP runtime wiring
- No database migration, deployment, merge or production activation

## Acceptance gates

1. Contract and adapter tests pass in the target Node runtime.
2. TypeScript and application build pass.
3. Existing workflow runtime is adapted without treating a Boolean allow decision as proof of authorization.
4. WARP GATE host verifies and consumes task-bound grants.
5. Evidence provenance is independently verified and durably recorded.
6. Security tests cover replay, expiry, cross-tenant access, scope mismatch, parameter mismatch and audit-store failure.
7. Independent validation approves the integration before merge.

Certification remains NOT CERTIFIED until all mandatory implementation, runtime, security and independent validation gates pass.
