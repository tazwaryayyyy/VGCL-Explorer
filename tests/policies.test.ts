import { describe, expect, it } from 'vitest';
import {
  createEmptyLedger,
  executePolicyReplay,
  runPolicyComparisonReplay,
} from '../src/policies/replay';
import { selectTargetedSubtype } from '../src/policies/targeted';
import { selectUniformSubtype } from '../src/policies/uniform';
import { CANONICAL_CLUSTER_IDS } from '../src/protocol/clusters';
import {
  CLUSTER_SUBTYPE_COMPATIBILITY,
  getCompatibleSubtypesForCluster,
  isSubtypeCompatibleWithCluster,
} from '../src/protocol/compatibility';
import { SUBTYPES } from '../src/protocol/subtypes';
import { createSeededRng } from '../src/simulation/random';

describe('Canonical Protocol Taxonomy & Compatibility', () => {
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

describe('Targeted & Uniform Scheduler Policy Parity', () => {
  it('selects least-accepted eligible subtype stratum and falls back when intersection is empty', () => {
    const ledger = createEmptyLedger();
    // Make A, B, D, F have accepted=2, while incompatible C and E have accepted=0
    ledger.A = { attempts: 2, accepted: 2, rejected: 0, fallbackAccepted: 0 };
    ledger.B = { attempts: 2, accepted: 2, rejected: 0, fallbackAccepted: 0 };
    ledger.D = { attempts: 2, accepted: 2, rejected: 0, fallbackAccepted: 0 };
    ledger.F = { attempts: 2, accepted: 2, rejected: 0, fallbackAccepted: 0 };

    const trace = selectTargetedSubtype(
      'FC_01_MICRO_CORRECTNESS', // compatible: A, B, D, F
      ledger,
      createSeededRng(42),
    );

    expect(trace.leastAcceptedStratum).toEqual(['C', 'E']);
    expect(trace.stratumIntersection).toEqual([]);
    expect(trace.usedFullCompatibleFallback).toBe(true);
    expect(trace.eligiblePool).toEqual(['A', 'B', 'D', 'F']);
  });

  it('gives priority to never-attempted eligible subtypes', () => {
    const ledger = createEmptyLedger();
    ledger.A = { attempts: 3, accepted: 0, rejected: 3, fallbackAccepted: 0 };
    ledger.F = { attempts: 0, accepted: 0, rejected: 0, fallbackAccepted: 0 };

    // FC_06 compatible: A, F. Both have accepted=0, F has attempts=0.
    const trace = selectTargetedSubtype(
      'FC_06_FORMAT_CONTRACT',
      ledger,
      createSeededRng(7),
    );
    expect(trace.prioritizedNeverAttempted).toBe(true);
    expect(trace.selectedSubtype).toBe('F');
  });

  it('computes exact w_s = 1 + 0.5 * r_s approval weights', () => {
    const ledger = createEmptyLedger();
    ledger.A = { attempts: 4, accepted: 2, rejected: 2, fallbackAccepted: 0 }; // r=0.5 -> w=1.25
    ledger.F = { attempts: 4, accepted: 2, rejected: 2, fallbackAccepted: 0 }; // r=0.5 -> w=1.25
    // Increase A accepted to 2 and F accepted to 2, others 0 -> empty intersection fallback uses A,F
    ledger.B.accepted = 1;
    ledger.C.accepted = 1;
    ledger.D.accepted = 1;
    ledger.E.accepted = 1;
    ledger.A.accepted = 2;
    ledger.F.accepted = 0;
    ledger.F.attempts = 2; // r_F = 0 -> w_F = 1.0

    const trace = selectTargetedSubtype(
      'FC_06_FORMAT_CONTRACT',
      ledger,
      () => 0.1,
    );
    expect(trace.eligiblePool).toEqual(['F']);
    expect(trace.weightsBySubtype.F).toBe(1);

    // Equal accepted count for A and F so both are in eligible pool
    ledger.F.accepted = 2;
    ledger.F.attempts = 4; // r=0.5 -> w=1.25
    ledger.A.attempts = 2;
    ledger.A.accepted = 2; // r=1.0 -> w=1.5
    ledger.B.accepted = 3;
    ledger.C.accepted = 3;
    ledger.D.accepted = 3;
    ledger.E.accepted = 3;

    const trace2 = selectTargetedSubtype(
      'FC_06_FORMAT_CONTRACT',
      ledger,
      () => 0.99,
    );
    expect(trace2.weightsBySubtype.A).toBe(1.5);
    expect(trace2.weightsBySubtype.F).toBe(1.25);
    expect(trace2.selectedSubtype).toBe('F');
  });

  it('indexes Uniform Control strictly by accepted count so rejections do not advance round-robin', () => {
    const ledger = createEmptyLedger();
    expect(selectUniformSubtype(ledger).selectedSubtype).toBe('A');

    // Run 4 steps where first 2 are rejected and next 2 are approved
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

    // Steps 1, 2, 3 all select A because accepted stays 0 until step 3 approves!
    expect(steps[0].selectedSubtype).toBe('A');
    expect(steps[1].selectedSubtype).toBe('A');
    expect(steps[2].selectedSubtype).toBe('A');
    expect(steps[2].advancesAcceptedCounter).toBe(true);
    // Step 4 sees accepted=1 -> selects B
    expect(steps[3].selectedSubtype).toBe('B');
  });

  it('preserves initial ledger immutability and deterministic replay parity', () => {
    const initial = createEmptyLedger();
    initial.A.attempts = 2;
    initial.A.accepted = 1;

    const run1 = runPolicyComparisonReplay({
      targetCluster: 'FC_02_SCALE_DIVERGENCE',
      budgetMode: 'candidate_attempts',
      budgetTarget: 24,
      seed: 2026,
      initialLedger: initial,
    });
    const run2 = runPolicyComparisonReplay({
      targetCluster: 'FC_02_SCALE_DIVERGENCE',
      budgetMode: 'candidate_attempts',
      budgetTarget: 24,
      seed: 2026,
      initialLedger: initial,
    });

    expect(run1).toEqual(run2);
    expect(initial.A.attempts).toBe(2);
    expect(initial.B.attempts).toBe(0);
  });
});
