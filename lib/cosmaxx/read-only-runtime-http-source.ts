import type {
  InferenceRuntimeMetrics,
  MaxxEvidenceReference,
} from "./dual-maxx-contracts";
import type { InferenceTelemetrySource } from "./dual-maxx-adapters";

export type RuntimeTelemetrySnapshot = {
  metrics: InferenceRuntimeMetrics;
  bottlenecks: string[];
  warnings: string[];
  evidence_refs: MaxxEvidenceReference[];
};

export type ReadOnlyRuntimeHttpSourceOptions = {
  /** Exact operator-confirmed read-only endpoint. Never discovered or guessed by this adapter. */
  endpoint: string;
  /** Exact origins approved by the operator, e.g. https://runtime.example or http://127.0.0.1:1234. */
  allowedOrigins: string[];
  timeoutMs?: number;
  maxSnapshotAgeMs?: number;
  /** Inject credentials out-of-band; this callback must never log or persist returned headers. */
  getHeaders?: () => HeadersInit | Promise<HeadersInit>;
  /** Runtime-specific, evidence-preserving response mapper. */
  mapResponse: (payload: unknown, observedAt: string) => RuntimeTelemetrySnapshot;
  fetchImpl?: typeof fetch;
  now?: () => Date;
};

export class RuntimeTelemetrySourceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuntimeTelemetrySourceError";
  }
}

function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

function validateEndpoint(endpoint: string, allowedOrigins: string[]): URL {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new RuntimeTelemetrySourceError("A valid operator-confirmed endpoint is required.");
  }
  if (url.username || url.password || url.hash) {
    throw new RuntimeTelemetrySourceError("Endpoint must not contain credentials or a fragment.");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLoopback(url.hostname))) {
    throw new RuntimeTelemetrySourceError("Only HTTPS or HTTP loopback endpoints are permitted.");
  }
  if (!allowedOrigins.includes(url.origin)) {
    throw new RuntimeTelemetrySourceError("Endpoint origin is not in the explicit allowlist.");
  }
  return url;
}

/**
 * Provider-neutral, read-only HTTP transport. It performs exactly one GET against
 * the operator-supplied endpoint; runtime-specific parsing remains injected.
 */
export class ReadOnlyRuntimeHttpSource implements InferenceTelemetrySource {
  private readonly endpoint: URL;
  private readonly timeoutMs: number;
  private readonly maxSnapshotAgeMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => Date;

  constructor(private readonly options: ReadOnlyRuntimeHttpSourceOptions) {
    this.endpoint = validateEndpoint(options.endpoint, options.allowedOrigins);
    this.timeoutMs = options.timeoutMs ?? 5_000;
    this.maxSnapshotAgeMs = options.maxSnapshotAgeMs ?? 60_000;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.now = options.now ?? (() => new Date());
    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new RuntimeTelemetrySourceError("timeoutMs must be a positive finite number.");
    }
    if (!Number.isFinite(this.maxSnapshotAgeMs) || this.maxSnapshotAgeMs <= 0) {
      throw new RuntimeTelemetrySourceError("maxSnapshotAgeMs must be a positive finite number.");
    }
  }

  async readSnapshot(input: { trace_id: string; signal?: AbortSignal }): Promise<RuntimeTelemetrySnapshot> {
    if (!input.trace_id.trim()) throw new RuntimeTelemetrySourceError("trace_id is required.");
    if (input.signal?.aborted) throw new RuntimeTelemetrySourceError("Runtime telemetry request was cancelled.");

    const controller = new AbortController();
    const abortFromCaller = () => controller.abort();
    input.signal?.addEventListener("abort", abortFromCaller, { once: true });
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers = await this.options.getHeaders?.();
      if (controller.signal.aborted) throw new RuntimeTelemetrySourceError("Runtime telemetry request timed out or was cancelled.");
      const response = await this.fetchImpl(this.endpoint, {
        method: "GET",
        headers,
        signal: controller.signal,
        redirect: "error",
        cache: "no-store",
      });
      if (!response.ok) throw new RuntimeTelemetrySourceError("Runtime telemetry endpoint returned HTTP " + response.status + ".");
      const payload: unknown = await response.json();
      const observedAt = this.now().toISOString();
      let snapshot: RuntimeTelemetrySnapshot;
      try {
        snapshot = this.options.mapResponse(payload, observedAt);
      } catch {
        throw new RuntimeTelemetrySourceError("Runtime response could not be mapped to the telemetry contract.");
      }
      if (!snapshot || !snapshot.metrics || !Array.isArray(snapshot.evidence_refs) ||
          !Array.isArray(snapshot.bottlenecks) || !Array.isArray(snapshot.warnings)) {
        throw new RuntimeTelemetrySourceError("Runtime mapper returned an incomplete telemetry snapshot.");
      }
      const sampledAt = Date.parse(snapshot.metrics.sampled_at);
      if (!Number.isFinite(sampledAt) || observedAt === "" ||
          sampledAt > Date.parse(observedAt) || Date.parse(observedAt) - sampledAt > this.maxSnapshotAgeMs) {
        throw new RuntimeTelemetrySourceError("Runtime telemetry snapshot is stale or has an invalid timestamp.");
      }
      return snapshot;
    } catch (error) {
      if (error instanceof RuntimeTelemetrySourceError) throw error;
      if (controller.signal.aborted) throw new RuntimeTelemetrySourceError("Runtime telemetry request timed out or was cancelled.");
      throw new RuntimeTelemetrySourceError("Runtime telemetry source request failed.");
    } finally {
      clearTimeout(timer);
      input.signal?.removeEventListener("abort", abortFromCaller);
    }
  }
}
