# COSMOS Dual MAXX — Phase 02

Implemented: independent inference report validation, independent intelligence report validation, trace correlation, fail-closed governance disposition, and synthetic-data regression tests.

This phase does not collect live GPU/CPU telemetry, call model providers, score live model answers, persist reports, tune model parameters, or activate engines. Those require separately authorized adapters and evaluation datasets.

Reports are independently validated for engine identity, contract version, identifiers, metric ranges, timestamps, and evidence references. Both reports must be completed and share a trace ID before they become eligible for policy review. Eligibility is not activation or deployment authorization. No combined score is calculated.

Run npm run test:cosmaxx, then typecheck, lint, and production build through the repository workflow. The branch remains isolated until evidence is reviewed.
