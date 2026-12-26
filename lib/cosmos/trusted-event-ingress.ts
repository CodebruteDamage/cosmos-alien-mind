import { z } from "zod";
import type { AuthenticatedPrincipal } from "./identity";
import { evaluateAttention, type AttentionReport, type AttentionSignal } from "./attention-engine";

const nonEmpty = z.string().trim().min(1).max(200);
const EvidenceRefSchema = z.string().trim().min(1).max(240);

export const TrustedEventEnvelopeV1Schema = z.object({
  schema: z.literal("cosmos.trusted-event.v1"),
  eventId: nonEmpty,
  eventType: nonEmpty,
  source: z.object({
    sourceId: nonEmpty,
    sourceType: nonEmpty,
    sourceVersion: nonEmpty.optional(),
  }).strict(),
  scope: z.object({
    tenantId: nonEmpty,
    subjectId: nonEmpty,
  }).strict(),
  occurredAt: z.string().datetime({ offset: true }),
  receivedAt: z.string().datetime({ offset: true }),
  classification: z.enum(["public", "internal", "confidential", "restricted"]),
  payload: z.record(z.string(), z.unknown()),
  provenance: z.object({
    contentDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    evidenceRefs: z.array(EvidenceRefSchema).max(50),
  }).strict(),
}).strict().superRefine((value, ctx) => {
  let encoded = "";
  try { encoded = JSON.stringify(value.payload); } catch { encoded = ""; }
  if (!encoded || new TextEncoder().encode(encoded).byteLength > 32_768) {
    ctx.addIssue({ code: "custom", path: ["payload"], message: "Payload must be valid JSON and no larger than 32 KiB." });
  }
});

export type TrustedEventEnvelopeV1 = z.infer<typeof TrustedEventEnvelopeV1Schema>;

export type TrustedEventSourceIdentity = {
  sourceId: string;
  tenantId: string;
  subjectId: string;
};

export type PurifyEventResult =
  | { ok: true; attentionSignal: AttentionSignal; evidenceRefs: string[] }
  | { ok: false; reason: string };

export type TrustedEventIngressPorts = {
  verifySource(input: {
    envelope: TrustedEventEnvelopeV1;
    principal: AuthenticatedPrincipal;
  }): Promise<TrustedEventSourceIdentity | null>;
  claimEvent(input: {
    tenantId: string;
    sourceId: string;
    eventId: string;
  }): Promise<boolean>;
  purify(input: {
    envelope: TrustedEventEnvelopeV1;
    principal: AuthenticatedPrincipal;
  }): Promise<PurifyEventResult>;
  appendAudit(input: {
    event: "accepted" | "rejected";
    reason: string;
    tenantId: string;
    subjectId: string;
    sourceId: string;
    eventId: string;
    contentDigest: string;
    evidenceRefs: string[];
    occurredAt: string;
    correlationId: string;
  }): Promise<void>;
};

export type TrustedEventIngressResult =
  | { ok: true; report: AttentionReport; eventId: string; correlationId: string }
  | { ok: false; reason: string; correlationId: string };

function rejected(reason: string, correlationId: string): TrustedEventIngressResult {
  return { ok: false, reason, correlationId };
}

/**
 * Fail-closed event boundary. Authentication, source trust, atomic replay claims,
 * PURIFY inspection and append-only audit are injected host responsibilities.
 * This module does not connect a live source, persist events, or authorize actions.
 */
export async function ingestTrustedEvent(
  input: {
    rawEnvelope: unknown;
    principal: AuthenticatedPrincipal;
    correlationId: string;
  },
  ports: TrustedEventIngressPorts,
  now: () => number = Date.now,
): Promise<TrustedEventIngressResult> {
  const correlationId = input?.correlationId?.trim();
  if (!correlationId || correlationId.length > 200) return rejected("INVALID_CORRELATION_ID", "invalid");

  const parsed = TrustedEventEnvelopeV1Schema.safeParse(input.rawEnvelope);
  if (!parsed.success) return rejected("INVALID_EVENT_ENVELOPE", correlationId);
  const envelope = parsed.data;

  if (!input.principal || envelope.scope.tenantId !== input.principal.tenantId ||
      envelope.scope.subjectId !== input.principal.subject) {
    return rejected("TENANT_OR_SUBJECT_SCOPE_MISMATCH", correlationId);
  }

  const current = now();
  const occurredAt = Date.parse(envelope.occurredAt);
  const receivedAt = Date.parse(envelope.receivedAt);
  if (!Number.isFinite(current) || receivedAt > current + 60_000 ||
      occurredAt > receivedAt + 60_000 || receivedAt < current - 7 * 24 * 60 * 60 * 1000) {
    return rejected("EVENT_TIMESTAMP_OUT_OF_BOUNDS", correlationId);
  }

  let source: TrustedEventSourceIdentity | null;
  try {
    source = await ports.verifySource({ envelope, principal: input.principal });
  } catch {
    return rejected("SOURCE_VERIFICATION_UNAVAILABLE", correlationId);
  }
  if (!source || source.sourceId !== envelope.source.sourceId ||
      source.tenantId !== input.principal.tenantId ||
      source.subjectId !== input.principal.subject) {
    return rejected("UNTRUSTED_SOURCE_OR_SCOPE", correlationId);
  }

  let claimed: boolean;
  try {
    claimed = await ports.claimEvent({
      tenantId: input.principal.tenantId,
      sourceId: source.sourceId,
      eventId: envelope.eventId,
    });
  } catch {
    return rejected("REPLAY_GUARD_UNAVAILABLE", correlationId);
  }
  if (!claimed) return rejected("DUPLICATE_OR_REPLAYED_EVENT", correlationId);

  let purified: PurifyEventResult;
  try {
    purified = await ports.purify({ envelope, principal: input.principal });
  } catch {
    return rejected("PURIFY_UNAVAILABLE", correlationId);
  }
  if (!purified.ok) {
    try {
      await ports.appendAudit({
        event: "rejected",
        reason: "PURIFY_BLOCKED",
        tenantId: input.principal.tenantId,
        subjectId: input.principal.subject,
        sourceId: source.sourceId,
        eventId: envelope.eventId,
        contentDigest: envelope.provenance.contentDigest,
        evidenceRefs: envelope.provenance.evidenceRefs,
        occurredAt: envelope.occurredAt,
        correlationId,
      });
    } catch {
      return rejected("AUDIT_UNAVAILABLE", correlationId);
    }
    return rejected("PURIFY_BLOCKED", correlationId);
  }

  const evidenceRefs = [...new Set([...envelope.provenance.evidenceRefs, ...purified.evidenceRefs])];
  try {
    await ports.appendAudit({
      event: "accepted",
      reason: "PURIFY_APPROVED",
      tenantId: input.principal.tenantId,
      subjectId: input.principal.subject,
      sourceId: source.sourceId,
      eventId: envelope.eventId,
      contentDigest: envelope.provenance.contentDigest,
      evidenceRefs,
      occurredAt: envelope.occurredAt,
      correlationId,
    });
  } catch {
    return rejected("AUDIT_UNAVAILABLE", correlationId);
  }

  try {
    const report = evaluateAttention({
      signals: [{
        ...purified.attentionSignal,
        evidenceRefs: [...new Set([...(purified.attentionSignal.evidenceRefs ?? []), ...evidenceRefs])],
      }],
    }, { now: new Date(current) });
    return { ok: true, report, eventId: envelope.eventId, correlationId };
  } catch {
    return rejected("ATTENTION_EVALUATION_FAILED", correlationId);
  }
}
