import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../../db/migrations/002_ada_foundation.sql", import.meta.url),
  "utf8",
);

test("ADA task ledger constrains task status and keeps execution disabled", () => {
  assert.match(migration, /status IN \('proposed', 'awaiting_approval', 'running', 'completed', 'failed', 'blocked'\)/);
  assert.match(migration, /execution_enabled BOOLEAN NOT NULL DEFAULT FALSE CHECK \(execution_enabled = FALSE\)/);
});

test("ADA evidence records are task-scoped and default to unverified", () => {
  assert.match(migration, /task_id UUID NOT NULL REFERENCES ada_task_runs\(id\) ON DELETE CASCADE/);
  assert.match(migration, /verified BOOLEAN NOT NULL DEFAULT FALSE/);
});

test("ADA store uses a single statement to persist task and evidence together", async () => {
  const store = await readFile(
    new URL("../../lib/ada/store.ts", import.meta.url),
    "utf8",
  );
  assert.match(store, /WITH inserted AS/);
  assert.match(store, /INSERT INTO ada_evidence_records/);
  assert.match(store, /executionEnabled: false/);
});
