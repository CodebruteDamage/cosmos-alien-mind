import {
  evaluateAttention,
  type AttentionEvaluationOptions,
  type AttentionReport,
  type AttentionSignal,
} from "./attention-engine";
import {
  buildAttentionRecommendations,
  type AttentionCosmaxxBridgeOptions,
  type AttentionCosmaxxBridgeResult,
} from "./attention-cosmaxx-adapter";
import type { OptimizationRequest } from "../cosmaxx/contracts";

export type AttentionCycleOptions = AttentionEvaluationOptions &
  Pick<AttentionCosmaxxBridgeOptions, "maxReportAgeMs">;

export type AttentionCycleResult = {
  schema: "cosmos.attention-cycle.v1";
  report: AttentionReport;
  bridge: AttentionCosmaxxBridgeResult;
  governance: {
    executionAuthorized: false;
    executionPerformed: false;
    requiresApproval: true;
    authorizationAuthority: "WARP GATE";
  };
};

/**
 * Prepares one deterministic Attention → COSMAXX recommendation cycle.
 *
 * This is a composition boundary, not a live event subscriber or executor.
 * Signals must already have been assembled by a trusted host and grounded in
 * evidence. The function evaluates and prepares recommendations only; it does
 * not persist state, invoke COSMAXX, call WARP GATE, or execute capabilities.
 */
export function prepareAttentionCycle(
  request: OptimizationRequest,
  input: { signals: AttentionSignal[] },
  options: AttentionCycleOptions = {},
): AttentionCycleResult {
  const now = options.now ?? new Date();
  const report = evaluateAttention(input, {
    now,
    ...(options.previousFocusId ? { previousFocusId: options.previousFocusId } : {}),
    ...(options.switchMargin !== undefined ? { switchMargin: options.switchMargin } : {}),
  });
  const bridge = buildAttentionRecommendations(request, report, {
    now,
    ...(options.maxReportAgeMs !== undefined ? { maxReportAgeMs: options.maxReportAgeMs } : {}),
  });

  return {
    schema: "cosmos.attention-cycle.v1",
    report,
    bridge,
    governance: {
      executionAuthorized: false,
      executionPerformed: false,
      requiresApproval: true,
      authorizationAuthority: "WARP GATE",
    },
  };
}
