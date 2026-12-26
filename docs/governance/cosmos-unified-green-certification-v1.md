# COSMOS Unified Green Certification (CUGC) v1.0

**Status:** Implementation candidate; validation pending  
**Scope:** Input assessment, refinement readiness, implementation certification, blocker release, and lifecycle progression.  
**Governance boundary:** WARP GATE remains the authorization authority. This standard does not grant permissions or authorize consequential actions.

## 1. Purpose

CUGC provides one scope-bound GREEN standard across COSMOS components and workflows. It measures proposal quality from the first brainstorming input, improves weak inputs, and distinguishes readiness, implementation completion, independent validation, and authorization.

The standard is a logical policy contract, not a mandate to create a separate service or duplicate existing orchestration, blocker, evidence, validation, or authorization capabilities.

## 2. Lifecycle

`INPUT → ASSESS → REFINE → READINESS → IMPLEMENT → GREEN → VALIDATE → AUTHORIZE`

- **INPUT:** capture original intent, desired outcome, constraints, assumptions, and exclusions.
- **ASSESS:** score proposal quality across six dimensions.
- **REFINE:** resolve gaps, challenge assumptions, remove duplication, and tighten scope.
- **READINESS:** accept the proposal for implementation only when the readiness conditions pass.
- **IMPLEMENT:** execute only the approved scope under existing ownership and authorization controls.
- **GREEN:** certify only the completed approved implementation scope with traceable evidence.
- **VALIDATE:** independently test acceptance, safety, reliability, and applicable security controls.
- **AUTHORIZE:** obtain WARP GATE authorization and required human approval before protected execution or deployment.

A proposal may be READY without being implemented. A completed implementation may be GREEN while validation remains pending. GREEN does not imply production readiness.

## 3. Input quality measurement

Score each dimension from 0 to 5:

| Dimension | Evaluation |
|---|---|
| Clarity | Objective, request, and expected outcome are understandable |
| Relevance | Input addresses the intended problem |
| Evidence | Claims and assumptions have traceable support |
| Feasibility | Scope, dependencies, and resources are plausible |
| Governance | Safety, policy, authority, and scope constraints are acceptable |
| Value | Expected outcome has meaningful, measurable benefit |

### Readiness rules

- All six scores must be valid numbers from 0 through 5.
- Average score must be at least 4.0/5.
- No dimension may be below 3/5.
- Objective and scope boundary must be defined.
- Evidence references must be present and traceable.
- Governance must pass independently; a high average cannot compensate for a governance failure.

Readiness outcomes:
- **GREY:** not assessable or insufficiently scored.
- **AMBER:** refinement or evidence is incomplete.
- **RED:** a mandatory governance or safety condition failed.
- **READY:** all proposal-readiness conditions pass.

These are input/readiness states, not implementation certificates.

## 4. Implementation GREEN criteria

An implementation receives GREEN only when all conditions hold:

1. A stable approved scope ID exists.
2. Every mandatory deliverable in that scope is implemented.
3. Every mandatory acceptance criterion is met.
4. Evidence references identify the implementation (for example, commit, changed files, artifact, or reproducible build output).
5. No mandatory implementation blocker remains open.
6. The certificate identifies exactly what it covers.

If any condition is missing, implementation remains AMBER. Do not delay implementation GREEN because unrelated future phases are incomplete.

### Certificate minimum fields

- Certificate ID and CUGC version
- Component and version
- Approved scope ID and boundaries
- Accountable owner
- Acceptance-criteria IDs and outcomes
- Implementation evidence references
- Timestamp and supersession/revocation status

The certificate statement must say: **“This certifies completion of the identified implementation scope only. It does not independently certify validation, security, production readiness, or deployment authorization.”**

## 5. Validation and authorization remain separate

| Dimension | States | Meaning |
|---|---|---|
| Implementation | AMBER / GREEN | Whether approved implementation scope is complete |
| Validation | PENDING / PASS / FAIL | Whether independent checks passed |
| Authorization | NOT_REQUESTED / PENDING / GRANTED / DENIED | Whether protected action is authorized |

Progression:
- AMBER implementation → continue implementation; do not certify.
- GREEN + validation pending → proceed to validation.
- GREEN + validation failed → block validation-dependent actions and remediate.
- GREEN + validation passed + authorization pending → request authorization.
- GREEN + validation passed + authorization granted → only the specifically authorized action may proceed.

WARP GATE remains authoritative. Human approval requirements remain in force. A CUGC result cannot override a WARP GATE denial.

## 6. Block strategy

Every blocker is a first-class, scope-linked record with:
- unique blocker ID;
- one of four classes: **SCOPE**, **EVIDENCE**, **VALIDATION**, **AUTHORIZATION**;
- exact failed condition;
- accountable owner;
- bounded remediation objective;
- explicit release criteria;
- release evidence;
- status and audit history.

A blocker is released only when every release criterion is met and release evidence is attached. Reclassification or release must not erase the original blocker history.

Missing evidence prevents GREEN but does not automatically prove a technical or safety failure. A failed mandatory governance or safety condition is RED. An incomplete implementation is AMBER.

## 7. Component and dependency inheritance

GREEN is scope-bound and never automatically inherited by dependent components.

A dependent activity must evaluate its own required inputs, evidence, validation, and authorization. A dependency's GREEN status may satisfy a documented prerequisite only when the dependency identity, version, scope, and evidence match.

A component may be implementation GREEN while a dependent validation or production activity remains blocked. Overall system status must never be inferred from one component certificate.

## 8. Responsibilities and reuse

- **COSMOS CORE:** owns the unified policy definition.
- **ORCH:** coordinates lifecycle progression using existing task orchestration.
- **Task Owner:** owns implementation delivery and evidence completeness.
- **CRAFT:** handles blocker triage and remediation coordination using the existing blocker capability.
- **Evidence capability:** records traceable evidence using the existing evidence layer.
- **Independent Validator:** evaluates acceptance and validation evidence.
- **WARP GATE:** owns authorization decisions and protected execution controls.

These are logical responsibilities. Prescan the registry and existing code before adding any new engine or agent. Reuse existing capabilities; do not duplicate task ledger, blocker, evidence, validator, or authorization systems.

## 9. Audit and measurement

Record original input, assessment scores, refinement changes, readiness decision, approved scope version, implementation evidence, certificate, blockers, validation report, authorization decision, and any revocation/supersession.

Measure:
- input quality before and after refinement;
- unresolved assumptions and evidence gaps;
- readiness pass rate;
- implementation completion against approved scope;
- blocker age and recurrence;
- validation pass/fail and regression rate;
- authorization denials and scope-change rechecks.

Do not treat the input score as a probability of success or as a substitute for actual performance data.

## 10. Revocation and change control

Reassess a certificate if its evidence is invalidated, its scope changes materially, a critical defect is discovered, or the implementation is superseded. Preserve the original certificate and append a revocation or supersession event. A changed scope requires a new scope-bound assessment and certificate.

## 11. Acceptance criteria

CUGC implementation is accepted only when automated tests prove:
1. malformed input remains GREY;
2. governance failure is RED regardless of average score;
3. weak dimensions or missing evidence prevent READY;
4. READY does not imply implementation GREEN;
5. incomplete scope or missing evidence prevents implementation GREEN;
6. complete implementation with evidence produces scope-bound GREEN;
7. validation pending does not revoke implementation GREEN;
8. validation failure blocks dependent progression;
9. protected action requires validation and authorization;
10. blocker release requires all release criteria and evidence;
11. dependent components do not inherit GREEN automatically;
12. certificate and blocker history remain auditable.

## 12. Implementation boundary

This standard is designed to integrate with existing COSMOS orchestration, CRAFT blocker handling, evidence, validation, and WARP GATE. It does not create new authorization authority, alter production data, apply database migrations, deploy, or activate autonomous execution.

**Implementation status:** must be reported from repository and CI evidence. Documentation or a passing unit test alone is not proof of full system integration or production certification.
