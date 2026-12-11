# VGCL Explorer

An interactive, client-side companion to [VGCL Pipeline](https://github.com/tazwaryayyyy/VGCL_Pipeline) (pinned reference commit `00dd40b61f3265b089b2c54f8f82cf578dbbfaec`) for inspecting its verification workflow, curriculum-selection policies, resource parity, explicit-assumption scenario models, and validated empirical exports.

## Current Prototype Status & Scientific Boundaries

VGCL Explorer separates **Implemented** upstream logic from **Pre-registered** stages, **Illustrative** assumptions, **Measured** data, and **Not recorded** measurements:

- **Protocol Explorer**: Models the three-zone architecture (Local Generation & Verification, Remote Model Probing on frozen `Qwen2.5-1.5B-Instruct`, and Local Ingestion & Eligibility) plus the separate uncompleted Training & Evaluation zone, using the canonical `FC_01_MICRO_CORRECTNESS`–`FC_08_UNKNOWN` taxonomy and Subtypes `A`–`F`.
- **Curriculum Replay**: Reproduces the upstream targeted subtype scheduler (fixed `target_cluster`, minimum accepted subtype stratum intersected with cluster-compatible subtypes, never-attempted priority, $w_s = 1 + 0.5 r_s$) and uniform accepted-count round-robin policy, exposing both fixed candidate-attempt budgets and fixed primary-approval targets. Note: TypeScript replay uses a deterministic seeded PRNG and is verified against upstream policy rules rather than bit-exact CPython RNG state.
- **Budget Inspector**: Displays stage-level accounting and a 5-axis Budget Parity Inspector (`Matched`, `Mismatched`, `Not established`), keeping unrecorded metrics as `null` rather than zero or estimates.
- **Scenario Explorer**: Provides explicit, editable equations and 8×8 matrices (attribution confusion $A_{ij}$ and transfer assumptions $T_{ij}$) with Neutral, Favourable, and Adverse presets. Simulated results are purely illustrative and do not predict empirical VGCL outcomes.
- **Empirical Results**: Validates experiment exports against the JSON Schema 2020-12 `vgcl.empirical.v2` contract with per-seed observations, 8×8 intervention-by-evaluation matrices, Welch's t-test, and Holm-Bonferroni correction. Defaults to empty until validated runs are completed upstream.

## Scripts

```bash
npm run dev        # Start Vite dev server on port 3000
npm run typecheck  # Run TypeScript compiler verification (tsc --noEmit)
npm run lint       # Run ESLint
npm test           # Run Vitest policy, simulation, statistics, and import suites
npm run build      # Build production bundle
```

## Reference

- [VGCL Pipeline (pinned commit 00dd40b)](https://github.com/tazwaryayyyy/VGCL_Pipeline/tree/00dd40b61f3265b089b2c54f8f82cf578dbbfaec)
- [Experiment Freeze](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/00dd40b61f3265b089b2c54f8f82cf578dbbfaec/docs/EXPERIMENT_FREEZE.md)
- [Reproducibility Protocol](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/00dd40b61f3265b089b2c54f8f82cf578dbbfaec/docs/REPRODUCIBILITY.md)