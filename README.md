# VGCL Explorer

An interactive companion to [VGCL Pipeline](https://github.com/tazwaryayyyy/VGCL_Pipeline) for exploring its verification workflow, curriculum-selection policies, and hypothetical capability-transfer scenarios.

## Overview

VGCL Explorer makes the methodology behind Verification-Guided Curriculum Learning easier to inspect and understand.

It provides a visual representation of the pipeline, allows users to explore how failure-targeted and uniform curricula are constructed, and offers a controlled environment for investigating assumptions about capability transfer.

The project is maintained separately from VGCL Pipeline. It does not modify the original implementation or alter its experimental protocol.

## Planned Components

### Protocol Explorer

An interactive representation of the VGCL pipeline, covering candidate generation, verification, base-model probing, failure attribution, and primary eligibility.

Each stage will expose its purpose, relevant implementation rules, and acceptance or rejection conditions.

### Curriculum Replay

A step-by-step comparison of the two curriculum-selection policies.

- **Failure-targeted:** Cluster-compatible subtype selection with accepted-count balancing and approval-weighted sampling.
- **Uniform control:** Round-robin selection across the shared Type A–F subtype domain.

The replay will expose selection decisions, candidate outcomes, and changes in curriculum composition.

### Budget Inspector

A comparison of resource consumption across experimental conditions, distinguishing generation attempts, primary approvals, API calls, verification and probing costs, training tokens, and compute usage.

Missing measurements will not be silently replaced with estimates.

### Scenario Explorer

A parameterized simulation environment for examining hypothetical learning and transfer behaviour.

Users will be able to investigate the effects of attribution reliability, learning effectiveness, within-cluster improvement, cross-cluster transfer, and negative transfer.

Every simulated result will be identified as illustrative and tied to its assumptions. The simulator is not intended to predict actual VGCL performance.

### Empirical Results

A separate interface for inspecting completed experimental runs when validated results become available.

Imported results will retain their provenance and will not be mixed with synthetic simulation data.

## Research Question

VGCL investigates the following hypothesis:

> Failure-targeted verified synthetic curricula produce greater capability transfer than uniformly sampled verified synthetic curricula under identical compute budgets.

The hypothesis concerns a controlled comparison between failure-targeted and uniformly sampled verified synthetic curricula.

VGCL Explorer is intended to make that experimental design inspectable. It is not a substitute for conducting the experiment.

## Scientific Boundaries

Several distinctions are important to the project:

- The eight failure clusters represent operational categories derived from observable execution behaviour. They are not established explanations of a model's internal reasoning.
- Requesting a failure-targeted candidate does not establish that the generated problem actually addresses the target failure. Target attribution requires probe evidence.
- The uniform control samples across the shared subtype domain. It does not uniformly sample the eight failure clusters.
- Simulated outcomes depend on explicit assumptions and cannot establish whether the research hypothesis is true.
- Software tests, policy replays, and simulated experiments are not empirical evidence of capability transfer.

The central VGCL hypothesis remains empirically untested until the corresponding fine-tuning and evaluation comparison is completed.

## Relationship to VGCL Pipeline

[VGCL Pipeline](https://github.com/tazwaryayyyy/VGCL_Pipeline) remains the source of truth for the research methodology and its implementation.

Explorer will maintain its own codebase and use documented VGCL policies and configurations as its reference.

The two projects have separate responsibilities:

| VGCL Pipeline | VGCL Explorer |
|---|---|
| Implements the experimental pipeline | Visualizes the methodology |
| Generates and verifies candidates | Replays documented selection policies |
| Probes model failures | Explores failure-cluster distributions |
| Defines experimental evaluation | Visualizes assumptions and results |
| Stores experiment records | Inspects validated experiment exports |

Any policy reproduced in Explorer should be traceable to its corresponding source implementation. Changes in VGCL Pipeline must not silently change Explorer's behaviour.

## Development Status

**Early development.** This repository begins with the project specification. The interactive components and simulation engine are planned, not yet implemented.

Development will proceed in stages:

1. Protocol Explorer.
2. Curriculum Replay.
3. Budget Inspector.
4. Scenario Explorer.
5. Empirical Results integration.

The initial implementation will prioritize source fidelity, deterministic behaviour, testable calculations, and clear data provenance over visual complexity.

## Technology

Planned stack:

- React and TypeScript
- Vite
- SVG-based visualizations
- Recharts
- Vitest
- Versioned JSON data and schemas

The simulation and policy logic will remain independent of the presentation layer. The initial application is designed to run without a model API, GPU, or backend service.

## Reference

- [VGCL Pipeline](https://github.com/tazwaryayyyy/VGCL_Pipeline)
- [Experiment Freeze](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/main/docs/EXPERIMENT_FREEZE.md)
- [Reproducibility Protocol](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/main/docs/REPRODUCIBILITY.md)
- [Transfer Matrix Implementation](https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/main/transfer_matrix.py)