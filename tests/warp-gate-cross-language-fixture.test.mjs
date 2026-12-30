import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { WarpGateGrantBindingV12Schema } from "../lib/contracts/warp-gate-grant-v1.ts";

const fixture = JSON.parse(
  readFileSync(new URL("../fixtures/warp-gate-v1.2-cross-language.json", import.meta.url), "utf8"),
);

test("shared WARP GATE v1.2 fixture satisfies canonical TypeScript grant schema", () => {
  const parsed = WarpGateGrantBindingV12Schema.safeParse(fixture.grant);
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.grantId, fixture.claims.jti);
  assert.equal(parsed.data.subject.actorId, fixture.claims.sub);
  assert.equal(parsed.data.subject.tenantId, fixture.claims.tenant_id);
  assert.equal(parsed.data.operation.actionId, fixture.claims.action);
  assert.equal(parsed.data.operation.actionVerb, fixture.claims.action_verb);
  assert.equal(parsed.data.operation.parametersDigest, fixture.claims.parameters_digest);
  assert.equal(parsed.data.execution.stepId, fixture.claims.step_id);
  assert.equal(parsed.data.governance.policyVersion, fixture.claims.policy_version);
  assert.equal(parsed.data.validity.singleUse, fixture.claims.single_use);
});
