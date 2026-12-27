import type { AdaActionKind, AdaPolicyDecision } from "./types";

const APPROVAL_REQUIRED = new Set<AdaActionKind>([
  "network_write",
  "publish",
  "delete",
  "financial",
  "identity_or_access_change",
]);

const BLOCKED_WITHOUT_SANDBOX = new Set<AdaActionKind>(["execute_sandbox"]);

/**
 * A small fail-closed policy primitive.
 * This is not the production WARP GATE integration; that adapter remains a
 * separate required milestone and must be connected before tool execution.
 */
export function evaluateAdaAction(
  action: AdaActionKind,
  options: { humanApprovalGranted?: boolean; sandboxAvailable?: boolean } = {},
): AdaPolicyDecision {
  if (APPROVAL_REQUIRED.has(action)) {
    const approved = options.humanApprovalGranted === true;
    return {
      allowed: approved,
      requiresHumanApproval: true,
      risk: action === "financial" || action === "identity_or_access_change" ? "critical" : "high",
      reason: approved
        ? "Explicit human approval was supplied for this action."
        : "This action is denied until explicit human approval is recorded.",
    };
  }

  if (BLOCKED_WITHOUT_SANDBOX.has(action) && options.sandboxAvailable !== true) {
    return {
      allowed: false,
      requiresHumanApproval: false,
      risk: "moderate",
      reason: "Sandbox execution is unavailable; execution is fail-closed.",
    };
  }

  return {
    allowed: true,
    requiresHumanApproval: false,
    risk: action === "write_local" ? "moderate" : "low",
    reason: "The action is within the limited non-external policy set.",
  };
}
