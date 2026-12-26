import { neon } from "@neondatabase/serverless";

/**
 * Server-only least-privilege runtime database client.
 * Production must use COSMOS_RUNTIME_DATABASE_URL; the legacy DATABASE_URL
 * fallback is restricted to non-production environments.
 */
export function isRuntimeDatabaseConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.COSMOS_RUNTIME_DATABASE_URL ||
    (env.NODE_ENV !== "production" && env.DATABASE_URL));
}

export function getSql() {
  const connectionString = process.env.COSMOS_RUNTIME_DATABASE_URL ??
    (process.env.NODE_ENV !== "production" ? process.env.DATABASE_URL : undefined);
  if (!connectionString) {
    throw new Error("COSMOS_RUNTIME_DATABASE_URL is not configured for the server runtime");
  }
  return neon(connectionString);
}
