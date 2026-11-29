/**
 * Fail-closed guard for the prototype's shared conversation store.
 *
 * This is NOT authentication. It only allows the intentionally unauthenticated
 * demo endpoints when an operator explicitly opts in for a disposable demo.
 * Keep disabled until real authentication and per-user authorization exist.
 */
export function isUnauthenticatedMvpStorageEnabled(): boolean {
  return process.env.COSMOS_ENABLE_UNAUTHENTICATED_MVP_STORAGE === "true";
}
