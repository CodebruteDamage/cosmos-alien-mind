# COSMOS Dual MAXX Separation v1

## Status
Interface-contract slice created on an isolated branch. It is not production integrated, deployed, or Green Card certified.

## Architecture decision
COSMOS MAXX contains two independent measurement engines:

- **Inference MAXX** measures execution behavior: throughput, latency, hardware utilization, memory, stability, and runtime bottlenecks.
- **Intelligence MAXX** measures output quality: task success, factual accuracy, evidence alignment, reasoning validity, instruction adherence, calibration, and hallucination rate.

These are different measurement domains. Runtime speed is not evidence of intelligence; answer quality is not evidence of execution efficiency.

## Shared boundary
Both engines emit versioned reports with a trace identifier, evidence references, timestamps, and explicit status. The governance layer may correlate reports by trace ID. It must preserve the two source reports and must not average, blend, or substitute one domain's metrics for the other's.

## Ownership and non-duplication
- Inference MAXX exclusively owns runtime and hardware telemetry.
- Intelligence MAXX exclusively owns task/output evaluation and quality rubrics.
- The correlation layer owns cross-report linkage and governance disposition only.
- Shared contract types do not grant either engine authority over the other's metrics.
- Existing COSMAXX runtime adapter, engine registry, qualification engine, and WARP GATE authorization boundary remain canonical. This slice does not create another registry, policy engine, optimizer, or authorization service.

## Safety invariants
1. Both engines are measurement/evaluation only; neither executes recommendations or changes runtime configuration.
2. Missing or malformed evidence fails closed for qualification.
3. Reports are trace-correlated, not score-merged.
4. Quality metrics must identify their rubric and evaluation-set provenance.
5. Runtime metrics must identify model/provider and sampling time.
6. Do not store prompts, completions, credentials, or personal data in telemetry by default. Use redacted or aggregate evidence.
7. Governance may mark a combined run blocked or eligible for policy review, but this report does not itself authorize activation, deployment, or production changes.
8. WARP GATE remains the sole lifecycle authorization authority.

## Validation plan
- Contract typecheck and schema validation.
- Unit tests for independent report validation.
- Cross-report correlation tests: matched, partial, unmatched trace IDs.
- Tests proving no metric blending and no automatic activation.
- Existing COSMAXX regression suite, lint, and production build.
- GitHub Actions evidence on this isolated branch.

## Rollback
Revert this branch's additive contract and documentation files. No production files, database schema, secrets, deployment settings, or existing runtime behavior are changed.
