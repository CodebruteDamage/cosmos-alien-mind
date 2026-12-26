import assert from "node:assert/strict";
import test from "node:test";
import { isRuntimeDatabaseConfigured } from "../../lib/db";

test("production requires the dedicated COSMOS runtime database URL", () => {
  assert.equal(isRuntimeDatabaseConfigured({
    NODE_ENV: "production",
    DATABASE_URL: "postgresql://legacy",
  } as NodeJS.ProcessEnv), false);
  assert.equal(isRuntimeDatabaseConfigured({
    NODE_ENV: "production",
    DATABASE_URL: "postgresql://legacy",
    COSMOS_RUNTIME_DATABASE_URL: "postgresql://runtime",
  } as NodeJS.ProcessEnv), true);
});

test("non-production may use the legacy database URL fallback", () => {
  assert.equal(isRuntimeDatabaseConfigured({
    NODE_ENV: "development",
    DATABASE_URL: "postgresql://development",
  } as NodeJS.ProcessEnv), true);
});
