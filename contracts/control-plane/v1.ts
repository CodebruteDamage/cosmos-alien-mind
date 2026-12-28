import { z } from "zod";

export const CONTROL_PLANE_CONTRACT_VERSION = "1.0.0" as const;

export const identityReferenceSchema = z.object({
  id: z.string().min(1),
  owner: z.string().min(1),
  domain: z.string().min(1),
});
export type IdentityReference = z.infer<typeof identityReferenceSchema>;

export const evidenceReferenceSchema = z.object({
  id: z.string().min(1),
  source_type: z.string().min(1),
  source_ref: z.string().min(1),
  captured_at: z.string().min(1),
  captured_by: identityReferenceSchema,
  sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
});
export type EvidenceReference = z.infer<typeof evidenceReferenceSchema>;

export const eventEnvelopeSchema = z.object({
  contract_version: z.literal(CONTROL_PLANE_CONTRACT_VERSION),
  event_id: z.string().min(1),
  event_type: z.string().min(1),
  occurred_at: z.string().min(1),
  producer: identityReferenceSchema,
  correlation_id: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  evidence_refs: z.array(evidenceReferenceSchema).default([]),
});
export type EventEnvelope = z.infer<typeof eventEnvelopeSchema>;

export const authorizationDecisionSchema = z.object({
  decision_id: z.string().min(1),
  subject: identityReferenceSchema,
  action: z.string().min(1),
  resource: z.string().min(1),
  decision: z.enum(["ALLOW", "DENY"]),
  policy_version: z.string().min(1),
  decided_at: z.string().min(1),
  reason: z.string().min(1),
  correlation_id: z.string().min(1),
  evidence_refs: z.array(evidenceReferenceSchema).default([]),
}).superRefine((value, context) => {
  if (value.decision === "ALLOW" && value.evidence_refs.length === 0) {
    context.addIssue({
      code: "custom",
      path: ["evidence_refs"],
      message: "ALLOW requires at least one evidence reference",
    });
  }
});
export type AuthorizationDecision = z.infer<typeof authorizationDecisionSchema>;

export const DENY_BY_DEFAULT: AuthorizationDecision = {
  decision_id: "UNRESOLVED",
  subject: { id: "UNRESOLVED", owner: "WARP_GATE", domain: "authorization" },
  action: "UNRESOLVED",
  resource: "UNRESOLVED",
  decision: "DENY",
  policy_version: "UNRESOLVED",
  decided_at: "UNRESOLVED",
  reason: "No valid authorization decision was supplied",
  correlation_id: "UNRESOLVED",
  evidence_refs: [],
};

/** Invalid, missing, or incomplete decisions never grant permission. */
export function resolveAuthorizationDecision(input: unknown): AuthorizationDecision {
  const parsed = authorizationDecisionSchema.safeParse(input);
  return parsed.success ? parsed.data : DENY_BY_DEFAULT;
}

export const auditReferenceSchema = z.object({
  audit_id: z.string().min(1),
  correlation_id: z.string().min(1),
  actor: identityReferenceSchema,
  action: z.string().min(1),
  outcome: z.enum(["SUCCESS", "FAILURE", "DENIED", "PENDING"]),
  occurred_at: z.string().min(1),
  related_event_id: z.string().min(1).optional(),
});
export type AuditReference = z.infer<typeof auditReferenceSchema>;

export const moduleRegistrationSchema = z.object({
  module_id: z.string().min(1),
  owner: z.string().min(1),
  domain: z.string().min(1),
  contract_version: z.literal(CONTROL_PLANE_CONTRACT_VERSION),
  lifecycle: z.enum(["REGISTERED", "ACTIVE", "SUSPENDED", "RETIRED"]),
  capabilities: z.array(z.string().min(1)).default([]),
});
export type ModuleRegistration = z.infer<typeof moduleRegistrationSchema>;

/** Enforces one registration identity and one owner per domain in a registry snapshot. */
export function validateModuleRegistry(input: unknown) {
  const parsed = z.array(moduleRegistrationSchema).safeParse(input);
  if (!parsed.success) return parsed;

  const ids = new Set<string>();
  const domains = new Map<string, string>();
  const issues: string[] = [];

  for (const registration of parsed.data) {
    if (ids.has(registration.module_id)) issues.push(`Duplicate module_id: ${registration.module_id}`);
    ids.add(registration.module_id);

    const existingOwner = domains.get(registration.domain);
    if (existingOwner && existingOwner !== registration.owner) {
      issues.push(`Domain ${registration.domain} has multiple owners: ${existingOwner}, ${registration.owner}`);
    } else {
      domains.set(registration.domain, registration.owner);
    }
  }

  return issues.length === 0
    ? { success: true as const, data: parsed.data }
    : { success: false as const, issues };
}
