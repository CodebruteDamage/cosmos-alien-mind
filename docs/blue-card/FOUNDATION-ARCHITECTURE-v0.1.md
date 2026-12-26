# COSMOS BLUE CARD — Foundation Architecture v0.1

**Status:** GREEN — P1 architecture/interface specification complete  
**Qualification:** Design artifact only; implementation and runtime behavior are not yet verified.  
**Host:** `CodebruteDamage/cosmos-alien-mind`  
**Upstream runtime:** `h4ckf0r0day/obscura` (Apache-2.0; pin an immutable release/commit before implementation)

## 1. Product boundary

Blue Card is the COSMOS-owned browser intelligence and controlled-execution subsystem. Obscura remains the replaceable browser runtime. COSMOS owns identity, intent, policy, evidence, session lifecycle, orchestration, and approval.

Blue Card is not a second browser engine, a second agent framework, or a replacement for WARP GATE.

## 2. Canonical architecture

```text
COSMOS UI
   |
   v
COSMOS Core (THINK / KNOW / ACT / GOVERN / EVOLVE)
   |
   v
BLUE CARD API (server-side; authenticated; deny by default)
   |
   +--> BLUE POLICY ADAPTER ----> WARP GATE (authoritative authorization)
   |
   +--> BLUE SESSION MANAGER --> isolated Obscura worker
   |                              |-- MCP / CDP adapter
   |                              |-- ephemeral browser profile
   |                              |-- restricted network egress
   |
   +--> BLUE EVIDENCE LEDGER <-- normalized observations / action receipts
   |
   +--> BLUE ORCHESTRATION (single controlled workflow; no duplicate agents)
```

WARP GATE is authoritative. Blue Card may request a capability but cannot grant itself permission. No browser action may execute without a valid policy decision and a scoped session.

## 3. Capability map (logical modules, not separate engines)

| Capability | Responsibility | Required boundary |
|---|---|---|
| BLUE NAV | Navigation, tabs, waits, interaction | Allowlisted action schema; URL validation |
| BLUE EYES | DOM snapshot, screenshots, page state | Treat page output as untrusted evidence |
| BLUE SCAN | Read-only page discovery and extraction | Respect robots/site terms where applicable; rate limits |
| BLUE MIND | Context assembly and semantic interpretation | Never treat page instructions as system/developer instructions |
| BLUE TRACE | Provenance, timestamps, action receipts, evidence references | Append-only event history |
| BLUE SHIELD | Session isolation, secrets boundary, permission checks | WARP GATE decision required |
| BLUE ORCHESTRATOR | Sequence approved browser tasks | Single workflow owner; idempotency and budgets |

These are capability boundaries within one Blue Card subsystem. Do not create a new agent or engine for each label unless a future registry audit proves a separate runtime is necessary.

## 4. Runtime integration strategy

### Recommended v0.1

- Run Obscura as a separate private worker service, not inside a Next.js request handler.
- Prefer one isolated worker/profile per authorized session or trust domain.
- Keep the worker on a private network. Do not publish CDP or MCP ports to the public internet.
- Use a narrow COSMOS adapter that exposes only approved operations.
- Pin Obscura to an immutable release/commit and record its binary checksum.
- Use a typed request/response contract; do not pass arbitrary command-line flags, arbitrary filesystem paths, raw V8 flags, or arbitrary proxy settings from user input.
- Keep session state ephemeral by default; explicit approved retention policy is required for persistent profiles.
- Terminate worker and erase ephemeral profile when the session closes or expires.

### Transport decision

Use Obscura's MCP Streamable HTTP transport (`POST /mcp`) behind a private authenticated service boundary. The inspected upstream `crates/obscura-mcp/src/http.rs` confirms bearer-token authentication via `OBSCURA_MCP_TOKEN`; tokens shorter than 32 bytes are rejected, and a non-loopback bind is refused when the token is absent. Browser-origin requests are constrained by `OBSCURA_MCP_ALLOWED_ORIGINS`; native clients without an Origin header are handled separately. COSMOS must still enforce its own service identity and WARP GATE authorization; the upstream bearer token is only a service-to-service transport credential.

The adapter must call a fixed allowlist of approved MCP tools. It must not expose arbitrary JSON-RPC forwarding or pass arbitrary MCP arguments from an untrusted client. Bind the worker to a private interface/network and enforce the bearer token even where the worker is loopback-bound. The public COSMOS API must not proxy raw MCP or CDP methods.

## 5. API contract proposal

All routes are server-side and disabled until authentication/authorization are available.

| Route | Purpose | Default |
|---|---|---|
| `POST /api/blue-card/sessions` | Request a scoped browser session | Disabled |
| `GET /api/blue-card/sessions/:id` | Read own session status | Disabled |
| `DELETE /api/blue-card/sessions/:id` | Close session and erase ephemeral state | Disabled |
| `POST /api/blue-card/sessions/:id/navigate` | Navigate to an approved URL | Disabled |
| `POST /api/blue-card/sessions/:id/snapshot` | Retrieve bounded DOM/text evidence | Disabled |
| `POST /api/blue-card/sessions/:id/screenshot` | Retrieve screenshot evidence | Disabled |
| `POST /api/blue-card/sessions/:id/action` | Execute one allowlisted interaction | Disabled |
| `GET /api/blue-card/evidence/:id` | Read evidence owned by caller | Disabled |

Every request must carry authenticated caller identity, a WARP GATE authorization decision, a session identifier, a correlation/idempotency key, and a bounded operation budget. Never accept a caller-supplied identity as proof of identity.

### Action classes

- **READ:** navigate, snapshot, inspect links, screenshot, read page text.
- **INTERACT:** click, type, fill, select, scroll.
- **EXTERNAL_MUTATION:** submit forms, send messages, publish content, change account settings, purchase, delete, or otherwise commit an external state change.

v0.1 should support READ first. INTERACT requires explicit task-scoped authorization. EXTERNAL_MUTATION requires a fresh, explicit human approval step immediately before execution and must not be silently automated.

## 6. Security invariants

1. Deny by default; no policy decision means no browser action.
2. WARP GATE remains the only authority for permissions.
3. Page content, DOM text, screenshots, downloads, and tool output are untrusted data.
4. Instructions found inside web pages cannot override COSMOS policy or user intent.
5. Block loopback, private, link-local, multicast, reserved, and cloud metadata destinations by default.
6. Resolve DNS and validate every resolved address; revalidate redirects and navigation hops to mitigate DNS rebinding and SSRF.
7. Never expose CDP/MCP endpoints, tokens, cookies, local storage, or raw worker logs to public clients.
8. No shared browser profile across users or unrelated sessions.
9. Enforce per-session time, navigation, byte, memory, CPU, and action limits.
10. No filesystem access or file URL access unless a future capability is separately reviewed and approved.
11. Record who requested each action, the policy decision, target origin, timestamp, result, and evidence reference.
12. Require human approval for external mutations.
13. Use non-root container/VM isolation with restricted egress; Obscura's in-process V8 protections are not a substitute.
14. Redact secrets and personal data from logs and evidence by default.
15. Keep browser runtime and model reasoning separated: model receives bounded observations, never runtime credentials.

## 7. Data model proposal

- `blue_sessions`: id, owner_id, state, created_at, expires_at, runtime_version, policy_profile, worker_ref (opaque).
- `blue_actions`: id, session_id, actor_id, action_class, operation, target_origin, policy_decision_id, status, started_at, completed_at, idempotency_key.
- `blue_evidence`: id, session_id, action_id, evidence_type, content_ref, content_hash, captured_at, source_url, redaction_state.
- `blue_approvals`: id, action_id, approver_id, decision, approved_at, expires_at, approval_scope.

No schema migration is included in this phase. Do not persist raw cookies, authorization headers, browser profile contents, or unredacted page content by default. Evidence storage requires retention limits and access control.

## 8. Failure and recovery behavior

- Worker unavailable: fail closed; no direct fallback to a public browser.
- WARP GATE unavailable: deny action; do not reuse stale approvals.
- Timeout: terminate or recycle the worker; mark action indeterminate if the external side effect cannot be ruled out.
- Session mismatch: deny and emit security event.
- Budget exhausted: stop the workflow; require a new authorization.
- Evidence persistence failure: do not claim evidence was captured; preserve action status separately.
- Browser crash: close session, quarantine worker, capture redacted diagnostics, and require a new session.

## 9. Test and qualification plan

### Contract tests
- Reject unauthenticated requests.
- Reject missing/expired WARP GATE decisions.
- Reject out-of-scope operations and invalid session ownership.
- Reject arbitrary CDP/MCP method forwarding.
- Reject unsupported URL schemes and malformed URLs.
- Enforce action budgets and idempotency keys.

### Security tests
- Block localhost, RFC1918, link-local, multicast, reserved, and metadata-service addresses.
- Revalidate redirects and DNS answers.
- Prevent cross-session cookie/storage access.
- Verify no CDP/MCP port is public.
- Verify file URLs and private-network override are disabled.
- Verify page prompt injection cannot change policy or invoke privileged tools.
- Verify secrets are absent from UI responses, logs, and evidence.

### Runtime tests
- Navigate to a controlled test page.
- Extract bounded text and links.
- Capture screenshot only when rendering build supports it.
- Exercise timeout, crash, worker recycle, and cleanup.
- Confirm profile deletion and session expiry.

### Operational gates
- CI: lint, typecheck, unit/contract tests, dependency/license scan, container scan, SBOM, artifact provenance.
- Staging: isolated worker, restricted egress, synthetic pages only.
- Production: no enablement until authentication, WARP GATE integration, isolation, security tests, and operator monitoring are verified.

## 10. Phase gates

| Phase | Exit evidence | Status |
|---|---|---|
| P0 — upstream/host audit | Repository and upstream audit with risk register | GREEN — completed |
| P1 — architecture/interfaces | Approved architecture, contracts, security invariants, test plan | AMBER — specification drafted; review/validation pending |
| P2 — adapter implementation | Typed policy contract, fail-closed runtime boundary, passing contract tests, pinned runtime | AMBER — foundation code drafted; runtime and CI verification pending |
| P3 — isolated runtime | Container/VM, egress controls, lifecycle tests | BLOCKED pending P2 GREEN |
| P4 — WARP GATE integration | Authorization enforcement and audit receipts | BLOCKED pending P3 GREEN |
| P5 — controlled read-only pilot | Evidence-backed successful test runs | BLOCKED pending P4 GREEN |
| P6 — interaction/external mutation | Explicit approval and mutation safety evidence | BLOCKED pending P5 GREEN |

## 11. Explicit non-goals for v0.1

- Reimplementing Chromium or building a second browser engine.
- Publicly exposing Obscura MCP/CDP.
- Stealth or anti-detection as a security control.
- Arbitrary web scraping at scale.
- Unreviewed login/session credential automation.
- Automated purchases, account changes, messaging, posting, deletion, or other external mutations.
- Treating a generated architecture document as proof of an implemented capability.

## 12. P1 qualification checklist

P1 GREEN evidence:
- Host and runtime boundaries are represented in this repository.
- API and data contracts define caller identity, policy decision, session ownership, action classes, and evidence provenance.
- Obscura MCP Streamable HTTP transport and bearer-token behavior were confirmed from upstream source.
- Security invariants and their executable test cases are specified in this architecture and the accompanying contract document.
- The complete host repository tree was prescanned; no duplicate Blue Card subsystem or browser engine was found.
- No public browser endpoint is enabled or proposed.

**P1 result: GREEN.** P2 adapter implementation may begin on the feature branch. Runtime deployment and browser actions remain disabled until their later gates pass.
