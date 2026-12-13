# VGCL Explorer

An interactive inspector for the VGCL experimental protocol, empirical data contracts, compute-budget reconciliation and statistical results. It includes illustrative scenario tools; it does not establish VGCL performance improvements. Pinned upstream reference: [VGCL Pipeline](https://github.com/tazwaryayyyy/VGCL_Pipeline) tag `phase0-experiment-freeze-v9` (commit `f8e9bb1d5a2f0f1434f987de5dc9460d62099ece`).

## Current Prototype Status & Scientific Boundaries

VGCL Explorer separates **Implemented** upstream logic from **Pre-registered** stages, **Illustrative** assumptions, **Measured** data, and **Not recorded** measurements:

- **Protocol Explorer**: Models the three-zone architecture (Local Generation & Verification, Remote Model Probing on frozen `Qwen2.5-1.5B-Instruct`, and Local Ingestion & Eligibility) plus the separate uncompleted Training & Evaluation zone, using the canonical `FC_01_MICRO_CORRECTNESS`–`FC_08_UNKNOWN` taxonomy (`failure_mapper.py` ordering) and Subtypes `A`–`F`, with pinned file and line anchors (`#L...`).
- **Curriculum Replay**: Reproduces the upstream targeted subtype scheduler (`SubtypeScheduler.select`: fixed `target_cluster`, persisted accepted subtype stratum intersected with compatible subtypes, fresh scheduler-local never-attempted priority, $w_s = 1 + 0.5 r_s$) and uniform invocation-local accepted-count round-robin (`accepted = 0` per run, independent of pre-existing SQLite counts), exposing both fixed candidate-attempt budgets and fixed primary-approval targets. Uses a deterministic TypeScript scheduler implementation cross-checked against upstream Python scheduler rules with synthetic probe-outcome probabilities clearly marked as illustrative.
- **Budget Inspector**: Displays stage-level accounting and a 7-axis Budget Parity Inspector (`Measured match`, `Estimated match`, `Illustrative match`, `Mismatched`, `Not established`) matched strictly by canonical `CanonicalBudgetMetricId`, enforcing exact equality across discrete counts and defaulting continuous compute axes to exact equality (no unregistered tolerance), enforcing unit compatibility, summing only the five instrumented compute metrics for Axis 7 (excluding syntax retry, deduplication, and ingestion compute time), and keeping unrecorded metrics as `null`.
- **Scenario Explorer**: Provides deterministic, explicit `vgcl.scenario.v2` equations and 8×8 matrices (attribution confusion $A_{ij}$ and transfer assumptions $T_{ij}$) with fixed-target exposure vectors under per-run budget controls, supporting both Single-target (`per-run budget comparison (B_T vs. B_U)`) and Eight-target sweep (`eight independent runs, eight times the aggregate targeted exposure (8 * B_T vs. B_U)`), evaluating nonlinear $L(\tilde{E})$ per run before averaging across all 8 single-target interventions, Neutral/Favourable/Adverse presets, and strict input validation. Simulated results are purely illustrative and do not predict empirical VGCL outcomes.
- **Empirical Results**: Validates experiment exports against the JSON Schema 2020-12 `vgcl.empirical.v3` contract (full 40-hex commit SHA, structured `fineTuningConfig`, canonical `stageBudgets.metricId`, and cross-representation reconciliation treating `stageBudgets` as per-run mean values matched against `conditions`) with dataset- and intervention-scoped seed aggregation, Cohen's $d$ primary effect size (plus supplementary Hedges' $g$), Welch's t-test, and an 8×8 partial transfer matrix. `Confirmatory` means protocol-compliant confirmatory analysis: eligible for registered inference (outcome and statistical significance are reported separately), restricted exclusively to the `PRIMARY` target cluster row when Welch's t-test is evaluable, the pre-registered seed schedule (`[42, 1337, 2026]`) holds, and measured identical-budget parity (condition totals and all 7 stage-budget axes) is verified; off-target cluster rows remain Exploratory. Supports primary cluster-level Pass@1 analysis and partial off-target cluster breakdown rather than the complete registered secondary endpoint family (`Overall Pass@1`, `Pass@10`, `Transfer Matrix Density`, `Cross-Cluster Transfer`, `Difficulty-Stratified Improvement`). Defaults to empty until validated runs are completed upstream.

## Package Manager & Scripts (Bun)

Bun (`1.4.5` or compatible lockfile version) with `bun.lock` is the authoritative package manager:

```bash
bun install --frozen-lockfile
bun run dev:local            # Recommended for local use (binds strictly to 127.0.0.1:3000)
VITE_STRICT_LOCAL=1 bun run dev  # Also enforces strict localhost binding
bun run dev                  # Hosted preview server on port 3000 (allowlisted hosts)
bun run typecheck            # Run TypeScript compiler verification (tsc --noEmit)
bun run lint                 # Run ESLint
bun run test                 # Run Vitest unit, policy, simulation, statistics, import, and UI suites
bun run build                # Build production bundle
```

## Reference & Upstream Attribution

Protocol definitions, failure-cluster identifiers, algorithmic subtype taxonomy, compatibility constraints, and curriculum-selection rules reference `tazwaryayyyy/VGCL_Pipeline` (MIT License), pinned at tag `phase0-experiment-freeze-v9` (commit `f8e9bb1d5a2f0f1434f987de5dc9460d62099ece`):

- [VGCL Pipeline (`phase0-experiment-freeze-v9`, `f8e9bb1`)](https://github.com/tazwaryayyyy/VGCL_Pipeline/tree/f8e9bb1d5a2f0f1434f987de5dc9460d62099ece)
- [Experiment Freeze](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/f8e9bb1d5a2f0f1434f987de5dc9460d62099ece/docs/EXPERIMENT_FREEZE.md)
- [Reproducibility Protocol](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/f8e9bb1d5a2f0f1434f987de5dc9460d62099ece/docs/REPRODUCIBILITY.md)