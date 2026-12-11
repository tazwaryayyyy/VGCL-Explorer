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
import { buildUpstreamSourceUrl } from '../src/protocol/provenance';
import { SUBTYPES } from '../src/protocol/subtypes';
import { createSeededRng } from '../src/simulation/random';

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

  it('orders failure_mapper.py::classify_failure precedence accurately (FC_07 -> FC_05 -> FC_03 -> FC_04 -> FC_06 -> FC_02 -> FC_01 -> FC_08)', () => {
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
    expect(buildUpstreamSourceUrl(fc05!.source)).toMatch(/\/blob\/[0-9a-f]{40}\/failure_mapper\.py$/);
    expect(buildUpstreamSourceUrl(fc05!.compatibilitySource)).toMatch(
      /\/blob\/[0-9a-f]{40}\/targeted_generation\.py$/,
    );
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
    // FC_01 compatible: A, B, D, F. Least stratum: B, C, E (min=1). Intersection: B.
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
      'FC_01_MICRO_CORRECTNESS', // compatible: A, B, D, F
      persisted,
      local,
      createSeededRng(42),
    );
    expect(trace.leastAcceptedStratum).toEqual(['C', 'E']);
    expect(trace.stratumIntersection).toEqual([]);
    expect(trace.usedFullCompatibleFallback).toBe(true);
    expect(trace.eligiblePool).toEqual(['A', 'B', 'D', 'F']);
  });

  it('Golden Case 4: Never-attempted priority depends strictly on fresh scheduler-local attempts (ignoring persisted counts)', () => {
    const persisted = { A: 5, B: 5, C: 5, D: 5, E: 5, F: 5 };
    const local = createFreshSchedulerState();
    local.A = { attempts: 3, approved: 2 }; // attempted in current run
    // F has persisted=5 but schedulerLocal.F.attempts=0 -> must be prioritized!
    const trace = selectTargetedSubtype('FC_06_FORMAT_CONTRACT', persisted, local, () => 0.1);
    expect(trace.prioritizedNeverAttempted).toBe(true);
    expect(trace.neverAttemptedEligible).toEqual(['F']);
    expect(trace.selectedSubtype).toBe('F');
  });

  it('Golden Case 5: Computes exact w_s = 1 + 0.5 * r_s from scheduler-local approval rates', () => {
    const persisted = { A: 2, B: 3, C: 3, D: 3, E: 3, F: 2 };
    const local = createFreshSchedulerState();
    local.A = { attempts: 2, approved: 2 }; // r_A = 1.0 -> w_A = 1.5
    local.F = { attempts: 4, approved: 2 }; // r_F = 0.5 -> w_F = 1.25

    const traceLow = selectTargetedSubtype('FC_06_FORMAT_CONTRACT', persisted, local, () => 0.1);
    expect(traceLow.weightsBySubtype.A).toBe(1.5);
    expect(traceLow.weightsBySubtype.F).toBe(1.25);
    expect(traceLow.selectedSubtype).toBe('A');

    const traceHigh = selectTargetedSubtype('FC_06_FORMAT_CONTRACT', persisted, local, () => 0.99);
    expect(traceHigh.selectedSubtype).toBe('F');
  });

  it('Golden Case 6: Failed attempts then primary approval update local attempts/approved and persisted counts cleanly', () => {
    const steps = executePolicyReplay({
      policy: 'failure_targeted',
      targetCluster: 'FC_06_FORMAT_CONTRACT', // A, F
      budgetMode: 'candidate_attempts',
      budgetTarget: 4,
      seed: 10,
      outcomeResolver: ({ stepIndex }) => ({
        outcome: stepIndex <= 2 ? 'rejected_verification' : 'primary_approved',
        observedCluster: stepIndex <= 2 ? 'FC_06_FORMAT_CONTRACT' : 'FC_06_FORMAT_CONTRACT',
      }),
    });

    // Step 1: A never attempted -> picks A (fails -> A attempts=1, approved=0, persisted A=0)
    expect(steps[0].selectedSubtype).toBe('A');
    expect(steps[0].persistedAcceptedAfter.A).toBe(0);
    expect(steps[0].schedulerLocalAfter.A).toEqual({ attempts: 1, approved: 0 });
    // Step 2: F never attempted -> picks F (fails -> F attempts=1, approved=0)
    expect(steps[1].selectedSubtype).toBe('F');
    // Step 3: both attempted, equal weight 1.0 -> weighted sample succeeds -> increments persisted + approved
    expect(steps[2].advancesAcceptedCounter).toBe(true);
    const chosen3 = steps[2].selectedSubtype;
    expect(steps[2].persistedAcceptedAfter[chosen3]).toBe(1);
    expect(steps[2].schedulerLocalAfter[chosen3].approved).toBe(1);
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

  it('never assigns observed probe failure clusters to rejected_dedup (dedup precedes probing)', () => {
    const rng = createSeededRng(2026);
    const dedupObserved: Array<string | null> = [];
    for (let i = 0; i < 300; i++) {
      const res = defaultReplayOutcomeResolver({
        policy: 'failure_targeted',
        stepIndex: i + 1,
        selectedSubtype: 'A',
        targetCluster: 'FC_01_MICRO_CORRECTNESS',
        rng,
      });
      if (res.outcome === 'rejected_dedup' || res.outcome === 'rejected_verification' || res.outcome === 'rejected_probe_passed') {
        dedupObserved.push(res.observedCluster);
      }
    }
    expect(dedupObserved.length).toBeGreaterThan(0);
    dedupObserved.forEach((obs) => expect(obs).toBeNull());
  });

  it('indexes Uniform Control strictly by persisted accepted count so rejections do not advance round-robin', () => {
    const persisted = createEmptyAcceptedCounts();
    expect(selectUniformSubtype(persisted).selectedSubtype).toBe('A');

    const steps = executePolicyReplay({
      policy: 'uniform_control',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      budgetMode: 'candidate_attempts',
      budgetTarget: 4,
      seed: 1,
      outcomeResolver: ({ stepIndex }) => ({
        outcome: stepIndex <= 2 ? 'rejected_verification' : 'primary_approved',
        observedCluster: null,
      }),
    });

    expect(steps[0].selectedSubtype).toBe('A');
    expect(steps[1].selectedSubtype).toBe('A');
    expect(steps[2].selectedSubtype).toBe('A');
    expect(steps[2].advancesAcceptedCounter).toBe(true);
    expect(steps[3].selectedSubtype).toBe('B');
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
    expect(initial.A).toBe(2);
    expect(initial.B).toBe(0);
  });
});
