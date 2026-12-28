import test from "node:test";
import assert from "node:assert/strict";
import {
  CONTROL_PLANE_CONTRACT_VERSION,
  DENY_BY_DEFAULT,
  auditReferenceSchema,
  authorizationDecisionSchema,
  eventEnvelopeSchema,
  evidenceReferenceSchema,
  resolveAuthorizationDecision,
  validateModuleRegistry,
} from "../../contracts/control-plane/v1.ts";

const actor = { id: "core-agent-01", owner: "COSMOS_CORE", domain: "command" };
const evidence = {
  id: "evidence-01",
  source_type: "ci_run",
  source_ref: "github://actions/runs/123",
  captured_at: "2026-12-28T00:00:00Z",
  captured_by: actor,
  sha256: "a".repeat(64),
};

test("event envelope requires version, producer identity and correlation", () => {
  const valid = {
    contract_version: CONTROL_PLANE_CONTRACT_VERSION,
    event_id: "evt-01",
    event_type: "hq.module.registered",
    occurred_at: "2026-12-28T00:00:00Z",
    producer: actor,
    correlation_id: "corr-01",
    payload: { module_id: "intelligence.discovery" },
    evidence_refs: [evidence],
  };
  assert.equal(eventEnvelopeSchema.safeParse(valid).success, true);
  assert.equal(eventEnvelopeSchema.safeParse({ ...valid, correlation_id: "" }).success, false);
  assert.equal(eventEnvelopeSchema.safeParse({ ...valid, contract_version: "0.9.0" }).success, false);
});

test("evidence reference preserves source and collector provenance", () => {
  assert.equal(evidenceReferenceSchema.safeParse(evidence).success, true);
  assert.equal(evidenceReferenceSchema.safeParse({ ...evidence, captured_by: undefined }).success, false);
  assert.equal(evidenceReferenceSchema.safeParse({ ...evidence, sha256: "not-a-hash" }).success, false);
});

test("ALLOW requires evidence and a valid decision; invalid input fails closed", () => {
  const allow = {
    decision_id: "auth-01",
    subject: actor,
    action: "module.execute",
    resource: "production.build-01",
    decision: "ALLOW",
    policy_version: "warp-gate-1.0.0",
    decided_at: "2026-12-28T00:00:00Z",
    reason: "Policy conditions satisfied",
    correlation_id: "corr-01",
    evidence_refs: [evidence],
  };
  assert.equal(authorizationDecisionSchema.safeParse(allow).success, true);
  assert.equal(authorizationDecisionSchema.safeParse({ ...allow, evidence_refs: [] }).success, false);
  assert.deepEqual(resolveAuthorizationDecision(undefined), DENY_BY_DEFAULT);
  assert.equal(resolveAuthorizationDecision({ ...allow, evidence_refs: [] }).decision, "DENY");
  assert.equal(resolveAuthorizationDecision(allow).decision, "ALLOW");
});

test("audit reference requires actor and correlation identity", () => {
  const audit = {
    audit_id: "audit-01",
    correlation_id: "corr-01",
    actor,
    action: "module.execute",
    outcome: "DENIED",
    occurred_at: "2026-12-28T00:00:00Z",
    related_event_id: "evt-01",
  };
  assert.equal(auditReferenceSchema.safeParse(audit).success, true);
  assert.equal(auditReferenceSchema.safeParse({ ...audit, correlation_id: "" }).success, false);
});

test("module registry rejects duplicate IDs and split ownership of a domain", () => {
  const first = {
    module_id: "core.orchestrator",
    owner: "COSMOS_CORE",
    domain: "command",
    contract_version: CONTROL_PLANE_CONTRACT_VERSION,
    lifecycle: "REGISTERED",
    capabilities: ["assign"],
  };
  assert.equal(validateModuleRegistry([first]).success, true);
  assert.equal(validateModuleRegistry([first, first]).success, false);
  assert.equal(validateModuleRegistry([
    first,
    { ...first, module_id: "other.orchestrator", owner: "OTHER_HQ" },
  ]).success, false);
});
