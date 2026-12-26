export type BlueRuntimeSession = {
  runtimeSessionRef: string;
  runtimeVersion: string;
};

export type BlueNavigationResult = {
  finalUrl: string;
  status?: number;
};

export type BlueSnapshotResult = {
  text: string;
  sourceUrl: string;
  truncated: boolean;
};

export type BlueScreenshotResult = {
  bytes: Uint8Array;
  sourceUrl: string;
};

/**
 * Private server-side boundary between COSMOS policy and the Obscura worker.
 * Implementations must expose only the narrow read-only methods below.
 * Generic MCP/JSON-RPC forwarding is intentionally excluded.
 */
export interface BlueBrowserRuntime {
  openSession(input: {
    sessionId: string;
    profileDirectory: string;
    deadlineMs: number;
  }): Promise<BlueRuntimeSession>;

  navigate(input: {
    runtimeSessionRef: string;
    url: string;
    allowedOrigins: string[];
    deadlineMs: number;
  }): Promise<BlueNavigationResult>;

  snapshot(input: {
    runtimeSessionRef: string;
    maxChars: number;
  }): Promise<BlueSnapshotResult>;

  screenshot(input: {
    runtimeSessionRef: string;
    format: "png" | "jpeg";
  }): Promise<BlueScreenshotResult>;

  closeSession(input: {
    runtimeSessionRef: string;
    eraseProfile: true;
  }): Promise<void>;
}

export class BlueRuntimeUnavailableError extends Error {
  readonly code = "RUNTIME_UNAVAILABLE";

  constructor() {
    super("Blue Card browser runtime is not configured.");
    this.name = "BlueRuntimeUnavailableError";
  }
}

/**
 * Safe default until a pinned Obscura worker and its isolation controls pass
 * qualification. It deliberately performs no network or browser operation.
 */
export const unavailableBlueRuntime: BlueBrowserRuntime = {
  async openSession() { throw new BlueRuntimeUnavailableError(); },
  async navigate() { throw new BlueRuntimeUnavailableError(); },
  async snapshot() { throw new BlueRuntimeUnavailableError(); },
  async screenshot() { throw new BlueRuntimeUnavailableError(); },
  async closeSession() { throw new BlueRuntimeUnavailableError(); },
};
