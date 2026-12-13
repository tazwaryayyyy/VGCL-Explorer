import { describe, expect, it } from 'vitest';
import {
  createEmptyAcceptedCounts,
  createFreshSchedulerState,
  defaultReplayOutcomeResolver,
  executePolicyReplay,
  runPolicyComparisonReplay,
} from '../src/policies/replay';
import { selectTargetedSubtype } from '../src/policies/targeted';
import { selectUniformSubtype } from '../src/policies/uniform';
import { CANONICAL_CLUSTER_IDS, FAILURE_MAPPER_PRECEDENCE } from '../src/protocol/clusters';
import {
  CLUSTER_SUBTYPE_COMPATIBILITY,
  getCompatibleSubtypesForCluster,
  isSubtypeCompatibleWithCluster,
} from '../src/protocol/compatibility';
import { PIPELINE_STEPS } from '../src/protocol/pipeline';
import { buildUpstreamSourceUrl, PROTOCOL_SNAPSHOT } from '../src/protocol/provenance';
import { SUBTYPES } from '../src/protocol/subtypes';
import { createSeededRng } from '../src/simulation/random';
import { TargetedSelectionTrace } from '../src/types/vgcl';

describe('Canonical Protocol Taxonomy, Precedence & Compatibility', () => {
  it('matches all eight upstream cluster-to-subtype mappings', () => {
    expect(CANONICAL_CLUSTER_IDS).toEqual([
      'FC_01_MICRO_CORRECTNESS',
      'FC_02_SCALE_DIVERGENCE',
      'FC_03_TERMINATION',
      'FC_04_BOUNDS_VIOLATION',
      'FC_05_RESOURCE_FAILURE',
      'FC_06_FORMAT_CONTRACT',
      'FC_07_STATE_INCONSISTENCY',
      'FC_08_UNKNOWN',
    ]);
    expect(CLUSTER_SUBTYPE_COMPATIBILITY.FC_01_MICRO_CORRECTNESS).toEqual(['A', 'B', 'D', 'F']);
    expect(CLUSTER_SUBTYPE_COMPATIBILITY.FC_02_SCALE_DIVERGENCE).toEqual(['B', 'C', 'D']);
    expect(CLUSTER_SUBTYPE_COMPATIBILITY.FC_03_TERMINATION).toEqual(['C', 'E', 'F']);
    expect(CLUSTER_SUBTYPE_COMPATIBILITY.FC_04_BOUNDS_VIOLATION).toEqual(['A', 'D', 'E']);
    expect(CLUSTER_SUBTYPE_COMPATIBILITY.FC_05_RESOURCE_FAILURE).toEqual(['C', 'D', 'E']);
    expect(CLUSTER_SUBTYPE_COMPATIBILITY.FC_06_FORMAT_CONTRACT).toEqual(['A', 'F']);
    expect(CLUSTER_SUBTYPE_COMPATIBILITY.FC_07_STATE_INCONSISTENCY).toEqual(['B', 'E', 'F']);
    expect(CLUSTER_SUBTYPE_COMPATIBILITY.FC_08_UNKNOWN).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
  });

  it('orders failure_mapper.py::classify_failure precedence accurately with verified #L anchors', () => {
    expect(FAILURE_MAPPER_PRECEDENCE.map((c) => c.shortCode)).toEqual([
      'FC_07',
      'FC_05',
      'FC_03',
      'FC_04',
      'FC_06',
      'FC_02',
      'FC_01',
      'FC_08',
    ]);
    const fc05 = FAILURE_MAPPER_PRECEDENCE.find((c) => c.shortCode === 'FC_05');
    const fc03 = FAILURE_MAPPER_PRECEDENCE.find((c) => c.shortCode === 'FC_03');
    expect(fc05?.observableCondition.toLowerCase()).toContain('memory');
    expect(fc03?.observableCondition.toLowerCase()).toContain('timeout');
    expect(PROTOCOL_SNAPSHOT.upstreamCommit).toBe(
      'f8e9bb1d5a2f0f1434f987de5dc9460d62099ece',
    );
    expect(buildUpstreamSourceUrl(fc05!.source)).toBe(
      'https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/f8e9bb1d5a2f0f1434f987de5dc9460d62099ece/failure_mapper.py#L73',
    );
    expect(buildUpstreamSourceUrl(fc05!.compatibilitySource)).toBe(
      'https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/f8e9bb1d5a2f0f1434f987de5dc9460d62099ece/targeted_generation.py#L134',
    );
    expect(buildUpstreamSourceUrl(SUBTYPES[0].source)).toBe(
      'https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/f8e9bb1d5a2f0f1434f987de5dc9460d62099ece/targeted_generation.py#L67',
    );
    const stepAnchorUrls = PIPELINE_STEPS.flatMap((s) => [
      buildUpstreamSourceUrl(s.source),
      ...s.parameters.map((p) => buildUpstreamSourceUrl(p.source)),
    ]);
    for (const expectedAnchor of [
      'targeted_generation.py#L545',
      'targeted_generation.py#L249',
      'syntax_repair.py#L154',
      'quality_gates.py#L30',
      'targeted_generation.py#L67',
      'targeted_generation.py#L134',
      'oracle_refactor.py#L319',
      'cfg_dedup.py#L170',
      'failure_mapper.py#L73',
      'merge_probe_results.py#L340',
      'quality_gates.py#L672',
      'statistical_analysis.py#L324',
      'statistical_analysis.py#L218',
    ]) {
      expect(
        stepAnchorUrls.some(
          (u) =>
            u ===
            `https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/f8e9bb1d5a2f0f1434f987de5dc9460d62099ece/${expectedAnchor}`,
        ),
      ).toBe(true);
    }

    const passKStep = PIPELINE_STEPS.find((s) => s.id === 'remote_pass_k');
    expect(passKStep?.title).toBe('Greedy Pass@1 & Mixed-Decoding Pass@10 Union');
    expect(passKStep?.rules.join(' ')).toContain('1 greedy completion (T=0.0)');
    expect(passKStep?.rules.join(' ')).toContain('9 sampled completions (T=0.8');
    expect(passKStep?.rules.join(' ')).toContain('pass1 <= pass10');
  });

  it('matches all six upstream subtype labels', () => {
    expect(SUBTYPES.map((s) => `${s.id}:${s.name}`)).toEqual([
      'A:Sliding-window extrema',
      'B:Bounded-transition DP',
      'C:Prefix-sum deque optimization',
      'D:Convex optimization deque',
      'E:Shortest-path deque variants',
      'F:Hybrid stack/deque structures',
    ]);
  });

  it('enforces fail-closed compatibility checks', () => {
    expect(isSubtypeCompatibleWithCluster('C', 'FC_01_MICRO_CORRECTNESS')).toBe(false);
    expect(isSubtypeCompatibleWithCluster('A', 'FC_06_FORMAT_CONTRACT')).toBe(true);
    expect(() =>
      getCompatibleSubtypesForCluster('FC_99_INVALID' as never),
    ).toThrow();
  });
});

describe('Targeted & Uniform Scheduler Golden Traces & Policy Parity', () => {
  it('Golden Case 1: Empty initial ledger prioritizes first compatible never-attempted subtype', () => {
    const persisted = createEmptyAcceptedCounts();
    const local = createFreshSchedulerState();
    const trace = selectTargetedSubtype('FC_02_SCALE_DIVERGENCE', persisted, local, () => 0.9);
    expect(trace.leastAcceptedStratum).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
    expect(trace.stratumIntersection).toEqual(['B', 'C', 'D']);
    expect(trace.usedFullCompatibleFallback).toBe(false);
    expect(trace.prioritizedNeverAttempted).toBe(true);
    expect(trace.selectedSubtype).toBe('B');
  });

  it('Golden Case 2: Unequal persisted accepted counts narrow eligible pool to stratum intersection', () => {
    const persisted = { A: 3, B: 1, C: 1, D: 2, E: 1, F: 3 };
    const local = createFreshSchedulerState();
    const trace = selectTargetedSubtype('FC_01_MICRO_CORRECTNESS', persisted, local, () => 0.5);
    expect(trace.minAcceptedCountOverall).toBe(1);
    expect(trace.leastAcceptedStratum).toEqual(['B', 'C', 'E']);
    expect(trace.stratumIntersection).toEqual(['B']);
    expect(trace.usedFullCompatibleFallback).toBe(false);
    expect(trace.selectedSubtype).toBe('B');
  });

  it('Golden Case 3: Empty stratum intersection falls back to full compatible subtypes', () => {
    const persisted = { A: 2, B: 2, C: 0, D: 2, E: 0, F: 2 };
    const local = createFreshSchedulerState();
    const trace = selectTargetedSubtype(
      'FC_01_MICRO_CORRECTNESS',
      persisted,
      local,
      createSeededRng(42),
    );
    expect(trace.leastAcceptedStratum).toEqual(['C', 'E']);
    expect(trace.stratumIntersection).toEqual([]);
    expect(trace.usedFullCompatibleFallback).toBe(true);
    expect(trace.eligiblePool).toEqual(['A', 'B', 'D', 'F']);
  });

  it('Golden Case 4: Never-attempted priority depends strictly on fresh scheduler-local attempts', () => {
    const persisted = { A: 5, B: 5, C: 5, D: 5, E: 5, F: 5 };
    const local = createFreshSchedulerState();
    local.A = { attempts: 3, approved: 2 };
    const trace = selectTargetedSubtype('FC_06_FORMAT_CONTRACT', persisted, local, () => 0.1);
    expect(trace.prioritizedNeverAttempted).toBe(true);
    expect(trace.neverAttemptedEligible).toEqual(['F']);
    expect(trace.selectedSubtype).toBe('F');
  });

  it('Golden Case 5: Computes full-precision w_s = 1 + 0.5 * r_s and matches CPython bisect (<) boundary semantics', () => {
    const persisted = { A: 2, B: 3, C: 3, D: 3, E: 3, F: 2 };
    const local = createFreshSchedulerState();
    local.A = { attempts: 3, approved: 1 }; // r_A = 1/3 -> w_A = 1 + 0.5/3 = 7/6
    local.F = { attempts: 4, approved: 2 }; // r_F = 0.5 -> w_F = 1.25

    const totalWeight = 1 + 0.5 * (1 / 3) + 1.25;
    const exactBoundaryU = (1 + 0.5 * (1 / 3)) / totalWeight;

    const traceJustBelow = selectTargetedSubtype(
      'FC_06_FORMAT_CONTRACT',
      persisted,
      local,
      () => exactBoundaryU - 1e-12,
    );
    expect(traceJustBelow.weightsBySubtype.A).toBeCloseTo(1 + 0.5 / 3, 12);
    expect(traceJustBelow.approvalRatesBySubtype.A).toBeCloseTo(1 / 3, 12);
    expect(traceJustBelow.selectedSubtype).toBe('A');

    // Exact boundary threshold === w_A / totalWeight steps into F (matching CPython bisect_right)
    const traceAtBoundary = selectTargetedSubtype(
      'FC_06_FORMAT_CONTRACT',
      persisted,
      local,
      () => exactBoundaryU,
    );
    expect(traceAtBoundary.selectedSubtype).toBe('F');
  });

  it('Golden Case 6: Failed attempts then primary approval update local attempts/approved and persisted counts cleanly', () => {
    const arm = executePolicyReplay({
      policy: 'failure_targeted',
      targetCluster: 'FC_06_FORMAT_CONTRACT',
      budgetMode: 'candidate_attempts',
      budgetTarget: 4,
      seed: 10,
      outcomeResolver: ({ stepIndex }) =>
        stepIndex <= 2
          ? { outcome: 'rejected_verification', observedCluster: null }
          : { outcome: 'primary_approved', observedCluster: 'FC_06_FORMAT_CONTRACT' },
    });

    expect(arm.stopReason).toBe('budget_reached');
    expect(arm.targetReached).toBe(true);
    expect(arm.steps[0].selectedSubtype).toBe('A');
    expect(arm.steps[0].persistedAcceptedAfter.A).toBe(0);
    expect(arm.steps[0].schedulerLocalAfter.A).toEqual({ attempts: 1, approved: 0 });
    expect(arm.steps[1].selectedSubtype).toBe('F');
    expect(arm.steps[2].advancesAcceptedCounter).toBe(true);
    const chosen3 = arm.steps[2].selectedSubtype;
    expect(arm.steps[2].persistedAcceptedAfter[chosen3]).toBe(1);
    expect(arm.steps[2].schedulerLocalAfter[chosen3].approved).toBe(1);
  });

  it('Golden Case 7: Different target clusters select from their distinct compatibility pools', () => {
    const persisted = createEmptyAcceptedCounts();
    const local = createFreshSchedulerState();
    const t3 = selectTargetedSubtype('FC_03_TERMINATION', persisted, local, () => 0.5);
    const t4 = selectTargetedSubtype('FC_04_BOUNDS_VIOLATION', persisted, local, () => 0.5);
    const t7 = selectTargetedSubtype('FC_07_STATE_INCONSISTENCY', persisted, local, () => 0.5);
    expect(t3.compatibleSubtypes).toEqual(['C', 'E', 'F']);
    expect(t3.selectedSubtype).toBe('C');
    expect(t4.compatibleSubtypes).toEqual(['A', 'D', 'E']);
    expect(t4.selectedSubtype).toBe('A');
    expect(t7.compatibleSubtypes).toEqual(['B', 'E', 'F']);
    expect(t7.selectedSubtype).toBe('B');
  });

  it('enforces stage-outcome invariants and routes drifted targeted synthetic probes to auxiliary_fallback', () => {
    const rng = createSeededRng(2026);
    for (let i = 0; i < 400; i++) {
      const res = defaultReplayOutcomeResolver({
        policy: 'failure_targeted',
        stepIndex: i + 1,
        selectedSubtype: 'A',
        targetCluster: 'FC_01_MICRO_CORRECTNESS',
        rng,
      });
      if (
        res.outcome === 'rejected_dedup' ||
        res.outcome === 'rejected_verification' ||
        res.outcome === 'rejected_probe_passed' ||
        res.outcome === 'infra_failure'
      ) {
        expect(res.observedCluster).toBeNull();
      }
      if (res.outcome === 'primary_approved') {
        expect(res.observedCluster).toBe('FC_01_MICRO_CORRECTNESS');
      }
    }

    // Fail-closed validation rejects targeted primary_approved with mismatched cluster
    expect(() =>
      executePolicyReplay({
        policy: 'failure_targeted',
        targetCluster: 'FC_01_MICRO_CORRECTNESS',
        budgetMode: 'candidate_attempts',
        budgetTarget: 1,
        seed: 1,
        outcomeResolver: () => ({
          outcome: 'primary_approved',
          observedCluster: 'FC_02_SCALE_DIVERGENCE',
        }),
      }),
    ).toThrow(/observedCluster/i);

    // Fail-closed validation rejects observedCluster on pre-probe rejection
    expect(() =>
      executePolicyReplay({
        policy: 'failure_targeted',
        targetCluster: 'FC_01_MICRO_CORRECTNESS',
        budgetMode: 'candidate_attempts',
        budgetTarget: 1,
        seed: 1,
        outcomeResolver: () =>
          ({
            outcome: 'rejected_dedup',
            observedCluster: 'FC_01_MICRO_CORRECTNESS',
          }) as never,
      }),
    ).toThrow(/rejected_dedup/i);
  });

  it('indexes Uniform Control by run-local accepted count (starting at A regardless of persisted ledger)', () => {
    const persisted = { A: 3, B: 2, C: 1, D: 0, E: 0, F: 0 };
    const initialTrace = selectUniformSubtype(0, persisted);
    expect(initialTrace.selectedSubtype).toBe('A');
    expect(initialTrace.runAcceptedCountBefore).toBe(0);
    expect(initialTrace.persistedAcceptedTotalBefore).toBe(6);

    const arm = executePolicyReplay({
      policy: 'uniform_control',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      budgetMode: 'candidate_attempts',
      budgetTarget: 5,
      seed: 1,
      initialAcceptedCounts: persisted,
      outcomeResolver: ({ stepIndex }) => {
        if (stepIndex === 1) return { outcome: 'rejected_verification', observedCluster: null };
        if (stepIndex === 2) return { outcome: 'auxiliary_fallback', observedCluster: 'FC_02_SCALE_DIVERGENCE' };
        if (stepIndex === 3) return { outcome: 'infra_failure', observedCluster: null };
        return { outcome: 'primary_approved', observedCluster: 'FC_01_MICRO_CORRECTNESS' };
      },
    });

    // Steps 1-4 stay on 'A' until step 4 is primary_approved -> step 5 moves to 'B'
    expect(arm.steps.map((s) => s.selectedSubtype)).toEqual(['A', 'A', 'A', 'A', 'B']);
    expect(arm.steps[3].advancesAcceptedCounter).toBe(true);
    expect(arm.steps[4].advancesAcceptedCounter).toBe(true);
  });

  it('isolates schedulerRng from outcomeResolver RNG draws and reports safety_limit_reached accurately', () => {
    const runWithAlternatingOutcomes = executePolicyReplay({
      policy: 'failure_targeted',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      budgetMode: 'candidate_attempts',
      budgetTarget: 12,
      seed: 99,
      outcomeResolver: ({ stepIndex, rng }) => {
        // Consume varying numbers of outcome RNG draws inside resolver
        for (let k = 0; k < stepIndex; k++) rng();
        return { outcome: 'primary_approved', observedCluster: 'FC_01_MICRO_CORRECTNESS' };
      },
    });

    const runWithZeroOutcomeDraws = executePolicyReplay({
      policy: 'failure_targeted',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      budgetMode: 'candidate_attempts',
      budgetTarget: 12,
      seed: 99,
      outcomeResolver: () => ({
        outcome: 'primary_approved',
        observedCluster: 'FC_01_MICRO_CORRECTNESS',
      }),
    });

    expect(
      runWithAlternatingOutcomes.steps.map(
        (s) => (s.selectionDetail as TargetedSelectionTrace).randomDraw,
      ),
    ).toEqual(
      runWithZeroOutcomeDraws.steps.map(
        (s) => (s.selectionDetail as TargetedSelectionTrace).randomDraw,
      ),
    );

    const capped = executePolicyReplay({
      policy: 'uniform_control',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      budgetMode: 'primary_approvals',
      budgetTarget: 50,
      seed: 7,
      maxSafetyIterations: 5,
      outcomeResolver: () => ({ outcome: 'rejected_verification', observedCluster: null }),
    });
    expect(capped.targetReached).toBe(false);
    expect(capped.stopReason).toBe('safety_limit_reached');
    expect(capped.completedAttempts).toBe(5);
    expect(capped.completedPrimaryApprovals).toBe(0);
  });

  it('preserves initial accepted counts immutability and deterministic replay parity', () => {
    const initial = createEmptyAcceptedCounts();
    initial.A = 2;

    const run1 = runPolicyComparisonReplay({
      targetCluster: 'FC_02_SCALE_DIVERGENCE',
      budgetMode: 'candidate_attempts',
      budgetTarget: 24,
      seed: 2026,
      initialAcceptedCounts: initial,
    });
    const run2 = runPolicyComparisonReplay({
      targetCluster: 'FC_02_SCALE_DIVERGENCE',
      budgetMode: 'candidate_attempts',
      budgetTarget: 24,
      seed: 2026,
      initialAcceptedCounts: initial,
    });

    expect(run1).toEqual(run2);
    expect(run1.syntheticOutcomeModelUsed).toBe(true);
    expect(initial.A).toBe(2);
    expect(initial.B).toBe(0);
  });
});
