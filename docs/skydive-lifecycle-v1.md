# COSMOS SKYDIVE — Lifecycle v1.0

**Status:** isolated feature branch implementation  
**Branch:** `feature/cosmos-skydive-lifecycle-v1`  
**Base:** `main`  
**Production impact:** none; no production deployment, database migration, or main-branch write is performed.

## Purpose

SKYDIVE is the governed computer-interaction lifecycle. It coordinates mission state, authorization decisions, execution evidence, verification, recovery, and scope closure. It is not a second reasoning core or a new desktop-control transport.

## Lifecycle

`intake → perceiving → interpreting → planning → awaiting_authorization → authorized → executing → observing → verifying → closed`

Failure paths may enter `recovering` or `escalated`. Denied missions enter `rejected`. Terminal states cannot be reopened by this controller.

## Authority boundaries

- **COSMOS Core:** interprets intent and prepares plans.
- **SKYDIVE:** owns mission lifecycle state and evidence aggregation.
- **WARP GATE:** remains the only authorization authority. The controller records only a cryptographically verified signed decision; it cannot create or infer approval. The trusted server adapter must validate signature, pinned issuer, fixed audience, expiry, mission binding, and replay protection before passing a verifier to this package.
- **RDC / execution adapters:** remain the execution interface. This package does not directly control a desktop, browser, shell, or network.
- **Evidence and validation:** successful closure requires a verification evidence record.

## Out-of-scope closure protocol

When planning or execution discovers work outside the mission's declared scope:

1. Do not append the new work to the active plan.
2. Record a scope finding with a disposition: `defer`, `reject`, or `delegate`.
3. Record the reason and an optional follow-up reference.
4. Close the item out of the current mission using a scope evidence record.
5. Continue only the original in-scope objective. If it depends on the out-of-scope item, pause or escalate rather than expanding scope silently.

An item marked `in_scope` is a classification only; it does not grant authorization or expand allowed targets.

## Safety invariants

- Execution requires an approved, non-expired WARP GATE decision.
- An approved decision must enumerate permitted actions.
- Authorization must match the mission identifier.
- Successful closure is allowed only from `verifying` and requires verification evidence.
- Escalated missions cannot be reported as successful.
- Excluded targets cannot also be listed as allowed targets.
- Scope findings are recorded, not silently converted into tasks.
- All transitions retain actor, timestamp, and reason.

## Integration example

```ts
import {
  createMission,
  advanceMission,
  recordAuthorization,
  startExecution,
  addEvidence,
  completeObservation,
  beginVerification,
  closeMission,
} from "@/lib/skydive";

let mission = createMission({
  id: "mission-001",
  objective: "Inspect a permitted desktop application",
  requestedBy: "user",
  scope: {
    objective: "Read-only inspection of the named application",
    allowedTargets: ["approved-application"],
    excludedTargets: ["production-database", "credential-store"],
    maxSteps: 8,
  },
});

mission = advanceMission(mission, "perceiving", { actor: "skydive", reason: "Begin visual inspection" });
// Advance through interpreting and planning, then await WARP GATE.
mission = advanceMission(mission, "interpreting", { actor: "skydive", reason: "Context understood" });
mission = advanceMission(mission, "planning", { actor: "skydive", reason: "Plan prepared" });
mission = advanceMission(mission, "awaiting_authorization", { actor: "skydive", reason: "Request policy decision" });

// Supply the real decision returned by WARP GATE. Never fabricate this object.
// warpGateVerifier is constructed server-side with a pinned WARP GATE trust key.\nmission = recordAuthorization(mission, warpGateDecision, warpGateVerifier, {
  actor: "warp-gate",
  reason: "Policy decision received",
});
mission = startExecution(mission, { actor: "skydive", reason: "Authorized mission start" });

// The host adapter performs actions and returns evidence. This module does not.
mission = addEvidence(mission, verificationEvidence);
mission = completeObservation(mission, { actor: "rdc", reason: "Post-action state captured" });
mission = beginVerification(mission, { actor: "skydive", reason: "Compare expected and actual state" });
mission = closeMission(mission, "success", "Expected state independently confirmed", {
  actor: "skydive",
  reason: "Verification passed",
});
```

## Deliberate exclusions from this branch

The following are not implemented here because they require existing infrastructure or separate authorization:
- Desktop and browser automation drivers.
- Credential handling, authentication, and secret storage.
- WARP GATE policy implementation, signing service, and production cryptographic verifier.
- RDC transport implementation.
- Neon schema changes or mission persistence.
- Multi-agent scheduling, autonomous retries, or production deployment.
- Changes to the existing dashboard or production workflows.

These are tracked as integration dependencies, not silently added to this branch. This keeps the branch bounded and independently reviewable.


## Authorization provenance boundary

The lifecycle controller now requires an `AuthorizationVerifier` when recording a decision. A decision must carry issuer, audience, nonce, and signature claims. Unit tests use a deterministic test verifier only; this is not production cryptography.

The production host must construct the verifier exclusively on the trusted server side using a pinned WARP GATE public key (or an equivalently protected verification mechanism). It must verify a canonical signed payload covering every decision claim, enforce a fixed issuer and audience, validate issue/expiry times, bind the decision to the mission and permitted action set, and reject replayed nonces. Never accept the verifier or trust key from a browser, user prompt, model output, or caller-controlled request body. Execution adapters must independently re-check authorization before each protected action.
