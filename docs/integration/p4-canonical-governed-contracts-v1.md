# P4 — Canonical Governed Contracts v1

Status: canonical schemas, envelope-to-WARP-GATE adapter, bounded workflow runtime bridge, contract tests and CI workflow are committed on the isolated P4 branch. CI is being used to execute the tests and type-check.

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

Scope digest is SHA-256 over a sorted JSON-encoded scope list. The workflow bridge recomputes a deterministic SHA-256 digest from the actual step input and rejects an envelope whose parameter digest differs. The trusted host must independently bind that digest to the exact parameters dispatched.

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

The committed adapter and workflow integration tests use a mock WARP GATE host. They verify claim binding, parameter substitution rejection, ordering (authorize → verify/consume → handler), fail-closed behavior and postcondition enforcement. They do NOT prove cryptographic verification, durable replay protection, production identity, or production dispatch. A GitHub Actions workflow runs these tests and a TypeScript type-check.

## Not included

- No production identity provider or authentication adapter
- No cryptographic grant verifier or atomic durable nonce store
- No durable approval or append-only audit implementation
- No trusted provider registry or revocation service
- No ORCH, TPO, Neural Link, Evidence Engine or 12 GAP runtime wiring
- P4.4 adapter contract is implemented in `lib/canonical-evidence-adapter.ts`; it uses a host-injected port to the existing B06 store, requires trusted execution-ID mapping, and checks tenant/execution/source/digest/correlation/provenance response binding. It is an interface, not a network client or provenance verifier.
- B06's correlation and fail-closed provenance-ingestion contract is proposed in `cosmos-cyber-sec-ops` PR #7. Its verifier tests use a test double; production cryptography and authenticated transport remain blockers.
- Detailed assessment: `docs/integration/p4.4-evidence-foundation-assessment.md`.
- No database migration, deployment, merge or production activation

## Acceptance gates

1. Contract, WARP GATE, workflow and evidence adapter tests pass in the target Node runtime.
2. TypeScript and application build pass.
3. Existing workflow runtime is adapted without treating a Boolean allow decision as proof of authorization.
4. WARP GATE host verifies and consumes task-bound grants.
5. Evidence provenance is independently verified and durably recorded by a production B06 host verifier.
6. Security tests cover replay, expiry, cross-tenant access, scope mismatch, parameter mismatch and audit-store failure.
7. Independent validation approves the integration before merge.

Certification remains NOT CERTIFIED until all mandatory implementation, runtime, security and independent validation gates pass.
