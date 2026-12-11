# VGCL Explorer

An interactive, client-side companion to [VGCL Pipeline](https://github.com/tazwaryayyyy/VGCL_Pipeline) (pinned reference commit `00dd40b61f3265b089b2c54f8f82cf578dbbfaec`) for inspecting its verification workflow, curriculum-selection policies, resource parity, explicit-assumption scenario models, and validated empirical exports.

## Current Prototype Status & Scientific Boundaries

VGCL Explorer separates **Implemented** upstream logic from **Pre-registered** stages, **Illustrative** assumptions, **Measured** data, and **Not recorded** measurements:

- **Protocol Explorer**: Models the three-zone architecture (Local Generation & Verification, Remote Model Probing on frozen `Qwen2.5-1.5B-Instruct`, and Local Ingestion & Eligibility) plus the separate uncompleted Training & Evaluation zone, using the canonical `FC_01_MICRO_CORRECTNESS`–`FC_08_UNKNOWN` taxonomy (`failure_mapper.py` ordering) and Subtypes `A`–`F`.
- **Curriculum Replay**: Reproduces the upstream targeted subtype scheduler (`SubtypeScheduler.select`: fixed `target_cluster`, persisted accepted subtype stratum intersected with compatible subtypes, fresh scheduler-local never-attempted priority, $w_s = 1 + 0.5 r_s$) and uniform accepted-count round-robin policy, exposing both fixed candidate-attempt budgets and fixed primary-approval targets. Uses a deterministic TypeScript policy replay verified against golden Python-scheduler reference traces (not bit-exact CPython RNG state).
- **Budget Inspector**: Displays stage-level accounting and a 7-axis Budget Parity Inspector (`Measured match`, `Estimated match`, `Illustrative match`, `Mismatched`, `Not established`) enforcing unit compatibility and keeping unrecorded metrics as `null`.
- **Scenario Explorer**: Provides deterministic, explicit equations and 8×8 matrices (attribution confusion $A_{ij}$ and transfer assumptions $T_{ij}$) with fixed-target exposure vectors under matched total budgets, Neutral/Favourable/Adverse presets, and strict input validation. Simulated results are purely illustrative and do not predict empirical VGCL outcomes.
- **Empirical Results**: Validates experiment exports against the JSON Schema 2020-12 `vgcl.empirical.v2` contract with dataset- and intervention-scoped seed aggregation, Cohen's $d$ primary effect size (plus supplementary Hedges' $g$), Welch's t-test, Holm-Bonferroni correction, and an 8×8 transfer matrix. Defaults to empty until validated runs are completed upstream.

## Package Manager & Scripts (Bun)

Bun (`1.4.5`) with `bun.lock` is the authoritative package manager:

```bash
bun install --frozen-lockfile
bun run dev:local  # Recommended for local use (binds strictly to 127.0.0.1:3000)
bun run dev        # Hosted preview server on port 3000
bun run typecheck  # Run TypeScript compiler verification (tsc --noEmit)
bun run lint       # Run ESLint
bun run test       # Run Vitest unit, policy, simulation, statistics, import, and UI suites
bun run build      # Build production bundle
```

## Reference

- [VGCL Pipeline (pinned commit 00dd40b)](https://github.com/tazwaryayyyy/VGCL_Pipeline/tree/00dd40b61f3265b089b2c54f8f82cf578dbbfaec)
- [Experiment Freeze](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/00dd40b61f3265b089b2c54f8f82cf578dbbfaec/docs/EXPERIMENT_FREEZE.md)
- [Reproducibility Protocol](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/00dd40b61f3265b089b2c54f8f82cf578dbbfaec/docs/REPRODUCIBILITY.md)