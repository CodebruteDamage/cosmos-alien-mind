# COSMOS Office — Build Contract

## Purpose
COSMOS Office is the governed command workspace for observing and preparing COSMOS Job Ops work. The UI is not itself an autonomous agent and must not imply that an agent has executed a task.

## Architecture boundaries
1. **Presentation** — Next.js Office interface. Displays station contracts, mission drafts, status and review checklists.
2. **Mission domain** — Canonical mission identity, directive, constraints, lifecycle state and evidence references. Current preview stores drafts in browser memory only.
3. **Orchestration** — Future server-side coordinator. Must resume from recorded cycle state and must not create parallel workstreams outside the active directive.
4. **WARP GATE** — Authoritative policy and authorization boundary. Validates identity, capability grants, tool scope, evidence requirements, approval requirements and policy version before any action.
5. **Execution adapters** — Narrow, typed adapters for approved tools and connected services. No generic unrestricted shell or browser execution.
6. **Evidence and audit** — Append-only event records with actor, action, timestamp, policy decision, evidence references and result.
7. **Persistence** — Neon-backed mission, event, evidence and approval records after tenant isolation and authorization are implemented.

## Required lifecycle
INTAKE → PRESCAN → ANALYZE → PLAN → GOVERN → APPROVE (when required) → EXECUTE → VERIFY → RECORD → ADAPT

Every cycle must:
- Load the prior canonical mission state and last completed cycle.
- Perform a read-only pre-scan before proposing changes.
- Re-evaluate blockers and dependencies.
- Record evidence separately from confidence and inference.
- Ask for human approval where the policy requires it.
- Verify outcomes independently before marking a task complete.
- Preserve unresolved blockers rather than silently bypassing them.

## Security prerequisites before live execution
- Authentication and per-user or per-organization data isolation.
- Server-side authorization checks on every read and write.
- Explicit capability grants with least privilege and expiry/revocation.
- Human approval records bound to an exact action payload and policy version.
- Rate limits, input validation, CSRF/origin controls where applicable, and abuse monitoring.
- Secret storage in server-side environment variables only.
- Audit retention and access controls.
- No client-side claim that a checkbox or UI state is a real permission grant.

## Station contracts
- COSMOS Core: mission context and orchestration.
- Discovery: source collection and evidence ledger.
- Skill Alignment: requirement-to-evidence mapping and gap detection.
- CV Workshop: factual draft generation from approved facts.
- WARP GATE: policy and authorization decision.
- Submission: prepare package; external submission requires explicit human approval.
- Tracking: evidence-backed status events.
- Reporting: outcomes, blockers, confidence and next action.

## Current implementation status
- Implemented: responsive Office workspace, station registry and contracts, local mission draft, local governance checklist, truthful runtime status labels.
- Existing foundation: Next.js 15, Neon server-side client, conversation API.
- Not implemented: authenticated mission persistence, multi-user isolation, live model inference, orchestration runtime, tool adapters, real authorization service, append-only audit ledger, automated tests.
- The local mission draft and checkboxes are preview-only. They do not persist, authorize or execute actions.

## Acceptance gates
1. Build and lint pass on the feature branch.
2. Preview deployment reaches READY and /office returns successfully.
3. Authentication and isolation tests pass before persistent mission data is enabled.
4. WARP GATE policy tests prove deny-by-default behavior.
5. Tool adapters enforce scope and approval requirements.
6. Evidence and audit records are durable and independently queryable.
7. End-to-end tests prove no external action occurs without a valid authorization decision.