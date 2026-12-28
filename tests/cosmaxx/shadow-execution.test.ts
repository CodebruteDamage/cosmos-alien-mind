import assert from "node:assert/strict";
import test from "node:test";
import {
  COSMAXX_SHADOW_ENVIRONMENT,
  CosmaxxShadowExecutionRunner,
} from "../../lib/cosmaxx";
import type { EngineLifecycleAuthorization } from "../../lib/cosmaxx";

const input = {
  engine_id: "cosmaxx.test-engine",
  qualification_evidence_ref: "qual-001",
  scope_evidence_ref: "scope-001",
};

function runner(authorize: EngineLifecycleAuthorization["authorize"] = async () => ({
  allowed: true,
  decision_id: "decision-001",
  policy_version: "warp-gate-test-v1",
})) {
  return new CosmaxxShadowExecutionRunner({ authorize });
}

test("executes only the isolated fixture and verifies exact rollback", async () => {
  const result = await runner().run(input);
  assert.equal(result.status, "completed");
  assert.equal(result.environment, COSMAXX_SHADOW_ENVIRONMENT);
  assert.equal(result.execution_performed, true);
  assert.equal(result.rollback_verified, true);
  assert.equal(result.baseline_digest, result.restored_digest);
  assert.notEqual(result.baseline_digest, result.mutated_digest);
  assert.equal(result.evidence.length, 3);
});

test("denies execution when WARP GATE denies", async () => {
  let called = 0;
  const result = await runner(async () => {
    called++;
    return { allowed: false, decision_id: "deny-001", policy_version: "v1", reason: "scope denied" };
  }).run(input);
  assert.equal(called, 1);
  assert.equal(result.status, "blocked");
  assert.equal(result.execution_performed, false);
  assert.equal(result.rollback_verified, false);
});

test("fails closed when WARP GATE is unavailable", async () => {
  const result = await runner(async () => { throw new Error("offline"); }).run(input);
  assert.equal(result.status, "blocked");
  assert.equal(result.execution_performed, false);
});

test("fails closed on malformed authorization decision", async () => {
  const result = await runner(async () => ({ allowed: true } as never)).run(input);
  assert.equal(result.status, "blocked");
  assert.equal(result.execution_performed, false);
});

test("blocks missing scope evidence before authorization", async () => {
  let called = false;
  const result = await runner(async () => {
    called = true;
    return { allowed: true, decision_id: "d1", policy_version: "v1" };
  }).run({ ...input, scope_evidence_ref: "" });
  assert.equal(called, false);
  assert.equal(result.status, "blocked");
});

test("passes only the declared shadow action and evidence references to authorization", async () => {
  let captured: unknown;
  await runner(async (request) => {
    captured = request;
    return { allowed: true, decision_id: "d1", policy_version: "v1" };
  }).run(input);
  assert.deepEqual(captured, {
    subject: input.engine_id,
    action: "engine.integration.shadow_execute",
    evidence_refs: [
      { id: input.qualification_evidence_ref, source: "cosmaxx.phase-02.qualification" },
      { id: input.scope_evidence_ref, source: "cosmaxx.authorized-isolated-scope" },
    ],
  });
});
