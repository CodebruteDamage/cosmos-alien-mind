/**
 * COSMOS Scan Module — Purification capability.
 * Deterministic, evidence-preserving inspection only. This module never edits,
 * deletes, approves, authorizes, or executes the inspected material.
 */
export const PURIFICATION_CONTRACT_VERSION = "1.0" as const;

export type PurificationInput = {
  itemId: string;
  sourceId: string;
  sourceVersion?: string;
  contentDigest: string;
  capturedAt: string;
  trustState: "unverified" | "reviewed" | "approved" | "rejected" | "superseded";
  sensitivity: "public" | "internal" | "confidential" | "restricted";
  content?: string;
};

export type PurificationFindingCode =
  | "MISSING_PROVENANCE"
  | "INVALID_DIGEST"
  | "UNTRUSTED_SOURCE"
  | "REJECTED_SOURCE"
  | "SUPERSEDED_SOURCE"
  | "DUPLICATE_DIGEST"
  | "POSSIBLE_SECRET"
  | "INVALID_TIMESTAMP";

export type PurificationFinding = {
  code: PurificationFindingCode;
  severity: "info" | "warning" | "high";
  evidenceRef: string;
};

export type PurificationResult = {
  contractVersion: typeof PURIFICATION_CONTRACT_VERSION;
  itemId: string;
  disposition: "PASS" | "REVIEW_REQUIRED" | "QUARANTINE";
  findings: PurificationFinding[];
  sourceDigest: string;
  scannedAt: string;
};

const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const sha256 = (v: string): boolean => /^sha256:[a-f0-9]{64}$/i.test(v);
const secretPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/i,
  /\b(?:api[_-]?key|access[_-]?token|client[_-]?secret)\s*[:=]\s*["']?[A-Za-z0-9_\-]{16,}/i,
];

export function purifyEvidence(
  input: PurificationInput,
  knownDigests: readonly string[],
  scannedAt: string,
): PurificationResult {
  const findings: PurificationFinding[] = [];
  const add = (code: PurificationFindingCode, severity: PurificationFinding["severity"]) =>
    findings.push({ code, severity, evidenceRef: input.itemId });

  if (!nonEmpty(input.itemId) || !nonEmpty(input.sourceId) ||
      (input.sourceVersion !== undefined && !nonEmpty(input.sourceVersion))) {
    add("MISSING_PROVENANCE", "high");
  }
  if (!sha256(input.contentDigest)) add("INVALID_DIGEST", "high");
  if (!nonEmpty(input.capturedAt) || Number.isNaN(Date.parse(input.capturedAt)) ||
      !nonEmpty(scannedAt) || Number.isNaN(Date.parse(scannedAt))) {
    add("INVALID_TIMESTAMP", "high");
  }
  if (input.trustState === "unverified") add("UNTRUSTED_SOURCE", "high");
  if (input.trustState === "rejected") add("REJECTED_SOURCE", "high");
  if (input.trustState === "superseded") add("SUPERSEDED_SOURCE", "warning");
  if (sha256(input.contentDigest) && knownDigests.includes(input.contentDigest)) {
    add("DUPLICATE_DIGEST", "warning");
  }
  const content = input.content;
  if (typeof content === "string" && secretPatterns.some((pattern) => pattern.test(content))) {
    add("POSSIBLE_SECRET", "high");
  }

  const high = findings.some((finding) => finding.severity === "high");
  const disposition = high ? "QUARANTINE" : findings.length ? "REVIEW_REQUIRED" : "PASS";
  return {
    contractVersion: PURIFICATION_CONTRACT_VERSION,
    itemId: input.itemId,
    disposition,
    findings,
    sourceDigest: input.contentDigest,
    scannedAt,
  };
}
