import type { CosmaxxOptimizer, OptimizationRecommendation, OptimizationRequest } from "../cosmaxx/contracts";
import type { AttentionSignal } from "./attention-engine";
import { prepareAttentionCycle } from "./attention-runtime";

/**
 * Trusted host boundary for assembling evidence-grounded Attention signals.
 * Implementations must not forward model instructions as executable authority.
 */
export interface AttentionSignalSource {
  loadSignals(request: OptimizationRequest, signal: AbortSignal): Promise<AttentionSignal[]>;
}

export type AttentionCosmaxxOptimizerOptions = {
  source: AttentionSignalSource;
  now?: () => Date;
  maxReportAgeMs?: number;
};

/**
 * COSMAXX optimizer implementation that evaluates trusted host-provided signals.
 * The surrounding CosmaxxRuntimeAdapter performs WARP GATE authorization before
 * invoking this optimizer. This class prepares recommendations only; it does not
 * authorize, persist, call executors, or perform actions.
 */
export class AttentionCosmaxxOptimizer implements CosmaxxOptimizer {
  private readonly now: () => Date;

  constructor(private readonly options: AttentionCosmaxxOptimizerOptions) {
    this.now = options.now ?? (() => new Date());
    if (options.maxReportAgeMs !== undefined &&
        (!Number.isFinite(options.maxReportAgeMs) || options.maxReportAgeMs < 0)) {
      throw new TypeError("maxReportAgeMs must be a non-negative finite number.");
    }
  }

  async optimize(
    request: OptimizationRequest,
    signal: AbortSignal,
  ): Promise<OptimizationRecommendation[]> {
    if (signal.aborted) throw new Error("Attention optimization was aborted before signal loading.");

    const signals = await this.options.source.loadSignals(request, signal);
    if (signal.aborted) throw new Error("Attention optimization was aborted during signal loading.");
    if (!Array.isArray(signals)) throw new TypeError("Trusted Attention signal source returned an invalid payload.");

    const cycle = prepareAttentionCycle(request, { signals }, {
      now: this.now(),
      ...(this.options.maxReportAgeMs !== undefined ? { maxReportAgeMs: this.options.maxReportAgeMs } : {}),
    });

    if (signal.aborted) throw new Error("Attention optimization was aborted before recommendation return.");
    return cycle.bridge.recommendations;
  }
}
