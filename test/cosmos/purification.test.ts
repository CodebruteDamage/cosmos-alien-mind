import test from "node:test";
import assert from "node:assert/strict";
import { purifyEvidence, type PurificationInput } from "../../lib/scan/purification";

const digest = `sha256:${"a".repeat(64)}`;
const valid: PurificationInput = {
  itemId: "evidence-1",
  sourceId: "repo:file",
  sourceVersion: "commit-1",
  contentDigest: digest,
  capturedAt: "2026-12-26T00:00:00.000Z",
  trustState: "reviewed",
  sensitivity: "internal",
};

test("passes provenance-complete reviewed evidence", () => {
  const result = purifyEvidence(valid, [], "2026-12-26T00:01:00.000Z");
  assert.equal(result.disposition, "PASS");
  assert.deepEqual(result.findings, []);
});

test("quarantines missing provenance, invalid digest and unverified input", () => {
  const result = purifyEvidence(
    { ...valid, sourceId: "", contentDigest: "bad", trustState: "unverified" },
    [],
    "2026-12-26T00:01:00.000Z",
  );
  assert.equal(result.disposition, "QUARANTINE");
  assert.ok(result.findings.some((item) => item.code === "MISSING_PROVENANCE"));
  assert.ok(result.findings.some((item) => item.code === "INVALID_DIGEST"));
  assert.ok(result.findings.some((item) => item.code === "UNTRUSTED_SOURCE"));
});

test("flags duplicate digests without deleting or rewriting evidence", () => {
  const result = purifyEvidence(valid, [digest], "2026-12-26T00:01:00.000Z");
  assert.equal(result.disposition, "REVIEW_REQUIRED");
  assert.equal(result.findings[0]?.code, "DUPLICATE_DIGEST");
  assert.equal(result.sourceDigest, digest);
});

test("flags possible secrets without returning source content", () => {
  const result = purifyEvidence(
    { ...valid, content: "api_key=abcdefghijklmnop123456" },
    [],
    "2026-12-26T00:01:00.000Z",
  );
  assert.equal(result.disposition, "QUARANTINE");
  assert.ok(result.findings.some((item) => item.code === "POSSIBLE_SECRET"));
  assert.equal("content" in result, false);
});

test("rejects superseded and rejected source states", () => {
  assert.equal(purifyEvidence({ ...valid, trustState: "rejected" }, [], "2026-12-26T00:01:00.000Z").disposition, "QUARANTINE");
  assert.equal(purifyEvidence({ ...valid, trustState: "superseded" }, [], "2026-12-26T00:01:00.000Z").disposition, "REVIEW_REQUIRED");
});
