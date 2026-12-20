import type { WarpGateV12Port } from "@/lib/canonical-warp-gate-v12-adapter";
import { createEd25519WarpGateVerifier } from "@/lib/cosmos/warp-gate-ed25519-verifier";
import { NeonWarpGateReplayStore } from "@/lib/cosmos/warp-gate-neon-replay-store";

/**
 * Composes the authenticated WARP GATE transport with the local executor-side
 * verifier and durable Neon replay store. The transport must inject credentials
 * from a trusted server session; never pass model/client-provided credentials.
 */
export function createTrustedWarpGateV12Port(
  authorize: WarpGateV12Port["authorize"],
  env: NodeJS.ProcessEnv = process.env,
): WarpGateV12Port {
  const publicKeyPem = env.WARP_GATE_ED25519_PUBLIC_KEY;
  const issuer = env.WARP_GATE_ISSUER;
  const audience = env.WARP_GATE_AUDIENCE;
  if (!publicKeyPem || !issuer || !audience || issuer.length > 160 || audience.length > 160) {
    throw new Error("Trusted WARP GATE verifier configuration is incomplete.");
  }

  const verifyAndConsume = createEd25519WarpGateVerifier({
    publicKeyPem,
    issuer,
    audience,
    replayStore: new NeonWarpGateReplayStore(),
  });
  return { authorize, verifyAndConsume };
}
