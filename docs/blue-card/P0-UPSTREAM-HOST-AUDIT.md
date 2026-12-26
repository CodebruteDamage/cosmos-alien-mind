# BLUE CARD — P0 Upstream and Host Repository Audit

**Audit date:** 2026-12-27  
**Status:** GREEN — P0 audit complete  
**Scope:** Read-only audit of the COSMOS host repository and the Obscura upstream repository.  
**Implementation status:** No runtime integration, browser execution, or production deployment has been performed.

## 1. Executive result

The existing `CodebruteDamage/cosmos-alien-mind` repository is the correct host location for a first Blue Card foundation because it is the existing COSMOS application and currently contains no Blue Card/browser integration implementation. This avoids creating a parallel repository or duplicating the COSMOS control plane.

Obscura is a plausible browser-runtime dependency. It is a Rust workspace with separate browser, CDP, MCP, network, SSRF, JavaScript, DOM, rendering, and CLI crates. It is Apache-2.0 licensed. It executes untrusted page JavaScript inside V8; its own security policy explicitly says in-process hardening is not a substitute for OS-level isolation.

**Decision:** Proceed with a thin COSMOS-owned adapter/control layer around Obscura. Do not fork or rewrite the browser engine. Do not expose Obscura MCP/CDP directly to public clients.

## 2. COSMOS host repository findings

Repository: https://github.com/CodebruteDamage/cosmos-alien-mind  
Default branch at audit: `main`  
Audited commit: `026a4f692ac355cb6c1a09c6cf9bba606667ae32`

Observed structure:
- Next.js 15 / React 19 TypeScript application.
- Neon serverless PostgreSQL adapter.
- Existing API routes: `/api/health`, `/api/conversations`.
- Existing database schema: `conversations`, `messages`.
- No existing browser/Obscura/Blue Card directories or implementation were present in the complete recursive repository tree.
- No authentication or per-user data isolation exists, as explicitly documented in the repository README.
- Conversation GET/POST routes currently operate without user identity scoping.
- No AI inference provider is currently connected.
- The repository README still documents a Vercel deployment path. This audit does not change hosting or deployment configuration.

### Host readiness implications

1. Blue Card must be an isolated server-side subsystem, not a client-side browser runtime.
2. Browser routes must remain disabled until authentication, authorization, rate limits, audit logging, and session ownership exist.
3. No browser session data, cookies, CDP token, or provider secret may be returned to the browser UI or stored in public conversation records.
4. Existing conversation APIs are not a safe authorization foundation for browser sessions.

## 3. Obscura upstream findings

Repository: https://github.com/h4ckf0r0day/obscura  
Default branch: `main`  
Audited tree commit: `508d54ebe01904df040f5952761a2c1b672dff4a`  
License: Apache-2.0  
Primary language: Rust

Observed workspace crates:
- `obscura-browser`
- `obscura-cdp`
- `obscura-mcp`
- `obscura-net`
- `obscura-ssrf`
- `obscura-js`
- `obscura-dom`
- `obscura-render`
- `obscura-cli`

Documented capabilities include V8-backed JavaScript execution, MCP tool access, CDP compatibility, navigation, DOM snapshots, screenshots, PDF export, and optional rendering/stealth build variants. Feature support varies by build and must be tested against COSMOS's actual use cases.

### Security findings from upstream SECURITY.md and source

- Untrusted page JavaScript runs in-process through V8.
- Upstream describes a V8 termination watchdog and process-level deadline.
- Default network egress blocks loopback/private/link-local ranges unless an explicit private-network override is enabled.
- Upstream explicitly warns that these controls do not contain a hostile page that achieves native code execution through a V8 exploit.
- Upstream recommends OS-level isolation (container or VM) with restricted networking for untrusted/adversarial inputs at scale.
- CDP server defaults to loopback binding; deployment must preserve private binding and require authentication at the service boundary.
- File URL access is off by default in the inspected CLI source.
- The MCP implementation retains browser state, tabs, and storage profile context; COSMOS must define strict session/profile ownership and lifecycle.

### Security decision

Obscura's built-in safeguards are useful defense-in-depth, not the COSMOS security boundary. The COSMOS deployment must use a dedicated, non-root container/VM per isolated trust domain, constrained CPU/memory/time, read-only base filesystem where practical, ephemeral session storage, strict outbound network policy, and no access to cloud metadata or internal control-plane services.

Do not enable `--allow-private-network`, file URL access, arbitrary proxy configuration, or raw V8 flags in the production service.

## 4. License and dependency decision

Apache-2.0 permits use, modification, and distribution subject to its terms, including preservation of required license/notice material and handling of any NOTICE file or attribution obligations that apply. Before packaging or redistributing binaries, preserve upstream license/notice files and generate a dependency/license inventory for the exact pinned release.

Preferred approach:
- Consume an immutable upstream release or commit.
- Pin the exact version/commit and record the provenance.
- Keep upstream source unmodified unless a documented patch is necessary.
- Place COSMOS-specific behavior in the adapter and policy layers.
- Track upstream security advisories and release changes.

## 5. P0 audit risk register

| ID | Risk | Severity | Required control |
|---|---|---:|---|
| BC-A01 | Host application has no authentication/user isolation | Critical | Keep browser API disabled until identity and authorization are implemented |
| BC-A02 | Untrusted JS executes in the browser process | Critical | OS-level isolation; per-trust-domain worker; strict resource limits |
| BC-A03 | SSRF / internal network reachability | Critical | Egress allowlist, DNS/IP revalidation, private ranges denied, redirect revalidation |
| BC-A04 | CDP/MCP control endpoint exposure | Critical | Private network only; service authentication; never expose public port |
| BC-A05 | Cross-session cookies/storage leakage | High | One isolated profile per authorized session; cleanup and lifecycle tests |
| BC-A06 | Browser actions can mutate external state | High | Read-only default; explicit human approval for submit/purchase/account changes |
| BC-A07 | Dependency and binary provenance | High | Pin immutable version, license inventory, vulnerability scanning, artifact provenance |
| BC-A08 | Unsupported browser features | Medium | Compatibility matrix and deterministic integration tests |
| BC-A09 | Public unauthenticated conversation routes | Critical | Do not use current routes as browser-session authorization |

## 6. P0 GREEN CARD

**GREEN CARD: P0 — UPSTREAM/HOST AUDIT**

Approved evidence:
- Host repository tree inspected at the audited commit.
- Host README, package manifest, main page, API routes, database adapter, and schema inspected.
- Obscura repository metadata, workspace manifest, MCP source, CLI source, README, and SECURITY.md inspected.
- License identifier verified as Apache-2.0.
- No existing Blue Card implementation was found in the complete host repository tree.
- Material security constraints and host readiness blockers are documented.

Boundaries:
- This GREEN CARD approves completion of the audit phase only.
- It does not certify Obscura as secure for production.
- It does not authorize public browser access or production deployment.
- It does not mean runtime integration or automated tests have passed.

**P0 result: GREEN.** The next phase may begin: P1 architecture and interface specification.
