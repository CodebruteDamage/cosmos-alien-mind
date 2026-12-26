import { createHash } from "node:crypto";
import { NeonNeuralLinkStore } from "@/lib/neural-link/neon-store";
import type { NeuralLinkRetrieveRequestV1 } from "@/lib/neural-link/contracts";
import type { NeonContinuityStore } from "@/lib/continuity/neon-store";
import { NeonPurificationStore } from "@/lib/scan/neon-store";
import type { PurificationInput } from "@/lib/scan/purification";
import type { AuthenticatedPrincipal } from "./identity";
import type { CapabilityHandler } from "@/lib/workflow-runtime";

const memoryClasses = ["APPROVED_KNOWLEDGE", "TASK_CONTEXT", "EXTERNAL_EVIDENCE"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Built-in, bounded, read-oriented COSMOS handlers.
 * Neural Link capture/approval is deliberately absent; PURIFICATION scans
 * caller-supplied material as unverified and therefore cannot yield PASS.
 */
export function createCosmosBuiltinCapabilityHandlers(
  principal: AuthenticatedPrincipal,
  continuity: Pick<NeonContinuityStore, "getLatestCheckpoint">,
): Record<string, CapabilityHandler> {
  const neuralLink = new NeonNeuralLinkStore();
  const purification = new NeonPurificationStore();

  return {
    "cosmos.neural_link.retrieve": async (input) => {
      if (!isRecord(input)) throw new Error("Neural Link request must be an object.");
      const request = input as unknown as NeuralLinkRetrieveRequestV1;
      if (!nonEmpty(request.objectiveId) ||
          !Array.isArray(request.memoryClasses) ||
          request.memoryClasses.length === 0 ||
          !request.memoryClasses.every((value) => (memoryClasses as readonly string[]).includes(value)) ||
          !nonEmpty(request.query) || !nonEmpty(request.correlationId)) {
        throw new Error("Neural Link retrieval request is invalid or requests an untrusted memory class.");
      }
      const context = {
        tenantId: principal.tenantId,
        subjectId: principal.subject,
        objectiveIds: [request.objectiveId],
        allowedMemoryClasses: request.memoryClasses,
        purpose: request.purpose,
        correlationId: request.correlationId,
      };
      const result = await neuralLink.retrieve(request, context, principal);
      if (!result.ok) throw new Error(`Neural Link retrieval denied: ${result.reason}`);
      return {
        output: result,
        verified: true,
        evidence: result.items.map((item) => item.record.recordId),
      };
    },

    "cosmos.continuity.resume": async (input) => {
      if (!isRecord(input) || !nonEmpty(input.sessionId)) {
        throw new Error("Continuity resume requires a sessionId.");
      }
      const checkpoint = await continuity.getLatestCheckpoint(input.sessionId, principal);
      return {
        output: { checkpoint },
        verified: true,
        evidence: checkpoint ? [checkpoint.checkpointId] : [],
      };
    },

    "cosmos.purification.scan": async (input) => {
      if (!isRecord(input) || !nonEmpty(input.itemId) || !nonEmpty(input.sourceId) ||
          !nonEmpty(input.capturedAt) || typeof input.content !== "string" ||
          input.content.length > 1_000_000 ||
          !["public", "internal", "confidential", "restricted"].includes(String(input.sensitivity))) {
        throw new Error("PURIFICATION scan input is invalid or exceeds its content limit.");
      }
      const scanInput: PurificationInput = {
        itemId: input.itemId,
        sourceId: input.sourceId,
        ...(nonEmpty(input.sourceVersion) ? { sourceVersion: input.sourceVersion } : {}),
        contentDigest: `sha256:${createHash("sha256").update(input.content).digest("hex")}`,
        capturedAt: input.capturedAt,
        trustState: "unverified",
        sensitivity: input.sensitivity as PurificationInput["sensitivity"],
        content: input.content,
      };
      const result = await purification.scanAndPersist(scanInput, {
        tenantId: principal.tenantId,
        subjectId: principal.subject,
        sourceId: scanInput.sourceId,
        ...(scanInput.sourceVersion ? { sourceVersion: scanInput.sourceVersion } : {}),
      }, principal);
      return {
        output: result,
        verified: true,
        evidence: [result.scanId],
      };
    },
  };
}
