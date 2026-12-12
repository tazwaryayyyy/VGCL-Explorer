import { describe, expect, it } from 'vitest';
import { EMPIRICAL_V3_SCHEMA_FIXTURE } from '../src/data/fixtures/empiricalV3Fixture';
import {
  createIllustrativeBudgetFixture,
  createUnrecordedBudgetLedger,
  evaluateBudgetParity,
} from '../src/imports/budgets';
import { buildStatisticalAudit } from '../src/statistics/audit';
import {
  computeCohensD,
  computeHedgesG,
  holmBonferroniAdjust,
  mean,
  regularizedIncompleteBeta,
  sampleStandardDeviation,
  welchTTest,
} from '../src/statistics/effectSizes';
import {
  computeClusterStatistics,
  computeEmpiricalTransferMatrix,
} from '../src/statistics/endpoints';
import { CanonicalBudgetMetricId, EmpiricalRunV3, StageBudgetMetric } from '../src/types/vgcl';

describe('7-Axis Budget Parity & Missing Measurement Rules', () => {
  it('returns Not established for all 7 axes when measurements are unrecorded', () => {
    const ledger = createUnrecordedBudgetLedger();
    const parity = evaluateBudgetParity(ledger);
    expect(parity).toHaveLength(7);
    parity.forEach((axis) => {
      expect(axis.verdict).toBe('Not established');
    });
  });

  it('distinguishes Illustrative match from Measured match and keeps unrecorded axes Not established', () => {
    const fixture = createIllustrativeBudgetFixture();
    const parity = evaluateBudgetParity(fixture);
    const attemptsAxis = parity.find((p) => p.id === 'parity_attempts');
    const verifyAxis = parity.find((p) => p.id === 'parity_verification');
    const gpuAxis = parity.find((p) => p.id === 'parity_gpu_hours');
    const totalComputeAxis = parity.find((p) => p.id === 'parity_total_compute');
    expect(attemptsAxis?.verdict).toBe('Illustrative match');
    expect(verifyAxis?.verdict).toBe('Mismatched'); // 117 vs 118 oracle attempts
    expect(gpuAxis?.verdict).toBe('Not established');
    expect(totalComputeAxis?.verdict).toBe('Not established');
  });

  it('detects fractional < 1 divergences without denominator floor distortion and handles 0 vs 0 vs >0 cleanly', () => {
    const base = createUnrecordedBudgetLedger();
    const applyPatch = (
      id: CanonicalBudgetMetricId,
      ftVal: number,
      ucVal: number,
      status: 'Measured' | 'Estimated' = 'Measured',
    ): StageBudgetMetric[] =>
      base.map((m) =>
        m.id === id
          ? {
              ...m,
              value: m.condition === 'failure_targeted' ? ftVal : ucVal,
              status,
            }
          : m,
      );

    // 0.01 vs 0.02 GPU-hrs is a 50% divergence (> 2% tolerance) -> must be Mismatched!
    const fracMismatch = evaluateBudgetParity(applyPatch('ft_gpu_hours', 0.01, 0.02));
    const gpuAxis = fracMismatch.find((p) => p.id === 'parity_gpu_hours');
    expect(gpuAxis?.verdict).toBe('Mismatched');
    expect(gpuAxis?.rationale).toContain('50.0%');

    // 0 vs 0 exact match
    const zeroMatch = evaluateBudgetParity(applyPatch('ft_gpu_hours', 0, 0));
    expect(zeroMatch.find((p) => p.id === 'parity_gpu_hours')?.verdict).toBe('Measured match');

    // 0 vs 0.02 -> 100% mismatch
    const zeroVsNonZero = evaluateBudgetParity(applyPatch('ft_gpu_hours', 0, 0.02));
    expect(zeroVsNonZero.find((p) => p.id === 'parity_gpu_hours')?.verdict).toBe('Mismatched');
    expect(zeroVsNonZero.find((p) => p.id === 'parity_gpu_hours')?.rationale).toContain('100.0%');
  });

  it('matches canonical IDs strictly and verifies 5-stage total compute without heuristic string matching', () => {
    const base = createUnrecordedBudgetLedger();
    const computeIds = new Set<CanonicalBudgetMetricId>([
      'gen_compute_time',
      'verify_compute_time',
      'probe_compute_time',
      'ft_gpu_hours',
      'eval_compute_time',
    ]);

    const matchedLedger = base.map((m) => {
      if (m.id === 'gen_attempts') {
        return { ...m, value: 100, status: 'Estimated' as const };
      }
      if (m.id === 'ft_tokens') {
        return {
          ...m,
          value: 500000,
          unit: m.condition === 'failure_targeted' ? 'tokens' : 'chars',
          status: 'Measured' as const,
        };
      }
      if (computeIds.has(m.id)) {
        return {
          ...m,
          value: 1.0,
          status: 'Measured' as const,
        };
      }
      return m;
    });

    const parity = evaluateBudgetParity(matchedLedger);
    expect(parity.find((p) => p.id === 'parity_attempts')?.verdict).toBe('Estimated match');
    expect(parity.find((p) => p.id === 'parity_tokens')?.verdict).toBe('Mismatched');
    const fiveStageAxis = parity.find((p) => p.id === 'parity_total_compute');
    expect(fiveStageAxis?.axisName).toBe('7. Sum of Five Instrumented Compute Stages');
    expect(fiveStageAxis?.verdict).toBe('Measured match');
  });
});

describe("Statistical Calculations (Cohen's d, Hedges' g, Welch t, Tier-Scoped Holm-Bonferroni)", () => {
  it('returns null for empty mean and <2 observation SD or zero-variance inference, and throws on beta non-convergence', () => {
    expect(mean([])).toBeNull();
    expect(sampleStandardDeviation([0.5])).toBeNull();
    expect(computeCohensD([0.5, 0.5], [0.5, 0.5])).toBeNull();
    expect(welchTTest([0.5, 0.5], [0.5, 0.5])).toBeNull();
    expect(() => regularizedIncompleteBeta(1e6, 1e6, 0.499999)).toThrow(
      /failed to converge/i,
    );
  });

  it("computes unrounded full-precision Cohen's d, Hedges' g, Welch t-test, and Holm-Bonferroni", () => {
    const ft = [0.6, 0.64, 0.62];
    const uc = [0.46, 0.48, 0.5];

    const tRes = welchTTest(ft, uc);
    expect(tRes).not.toBeNull();
    // Exact Python statistical_analysis.py output: t=8.573214099741122, df=4, p=0.0010166626172891
    expect(tRes!.t).toBeCloseTo(8.5732140997411, 10);
    expect(tRes!.df).toBeCloseTo(4, 10);
    expect(tRes!.pValue).toBeCloseTo(0.0010166626172891, 12);

    const d = computeCohensD(ft, uc);
    const g = computeHedgesG(ft, uc);
    expect(d).toBeCloseTo(7.0, 10);
    expect(g).toBeCloseTo(7.0 * (1 - 3 / 15), 10);

    const adjusted = holmBonferroniAdjust([0.01, 0.04, 0.2, null]);
    expect(adjusted[0]).toBeCloseTo(0.03, 12);
    expect(adjusted[1]).toBeCloseTo(0.08, 12);
    expect(adjusted[2]).toBeCloseTo(0.2, 12);
    expect(adjusted[3]).toBeNull();
  });

  it('scopes endpoint statistics by dataset/intervention and applies Holm-Bonferroni within PRIMARY vs SECONDARY tiers', () => {
    const multiRun: EmpiricalRunV3 = JSON.parse(JSON.stringify(EMPIRICAL_V3_SCHEMA_FIXTURE));
    multiRun.conditions.push(
      {
        conditionId: 'ft-fc02-seed42',
        policy: 'failure_targeted',
        trainingSeed: 42,
        targetCluster: 'FC_02_SCALE_DIVERGENCE',
        curriculumManifestHash: '22222222333344445555666677778888',
        candidateAttempts: 120,
        primaryApprovals: 55,
        trainingTokens: 1500000,
        computeGpuHours: 3.4,
      },
      {
        conditionId: 'ft-fc02-seed1337',
        policy: 'failure_targeted',
        trainingSeed: 1337,
        targetCluster: 'FC_02_SCALE_DIVERGENCE',
        curriculumManifestHash: '22222222333344445555666677778889',
        candidateAttempts: 120,
        primaryApprovals: 54,
        trainingTokens: 1500000,
        computeGpuHours: 3.4,
      },
    );
    multiRun.baselineEvaluations.push(
      ...multiRun.baselineEvaluations.map((b) => ({
        ...b,
        evaluationDataset: 'secondary-bench-v2',
        successes: 10,
      })),
    );
    multiRun.observations.push(
      ...['ft-fc02-seed42', 'ft-fc02-seed1337'].flatMap((conditionId, sIdx) =>
        [
          'FC_01_MICRO_CORRECTNESS',
          'FC_02_SCALE_DIVERGENCE',
          'FC_03_TERMINATION',
          'FC_04_BOUNDS_VIOLATION',
          'FC_05_RESOURCE_FAILURE',
          'FC_06_FORMAT_CONTRACT',
          'FC_07_STATE_INCONSISTENCY',
          'FC_08_UNKNOWN',
        ].map((evaluationCluster) => ({
          conditionId,
          policy: 'failure_targeted' as const,
          trainingSeed: sIdx === 0 ? 42 : 1337,
          interventionCluster: 'FC_02_SCALE_DIVERGENCE' as const,
          evaluationCluster: evaluationCluster as EmpiricalRunV3['observations'][number]['evaluationCluster'],
          evaluationDataset: 'holdout-eval-v1',
          successes: 34 + sIdx,
          trials: 50,
        })),
      ),
    );

    const fc01Rows = computeClusterStatistics(
      multiRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    const fc02Rows = computeClusterStatistics(
      multiRun,
      'holdout-eval-v1',
      'FC_02_SCALE_DIVERGENCE',
    );

    expect(fc01Rows[0].endpointTier).toBe('PRIMARY');
    expect(fc01Rows[0].seedScheduleCompliant).toBe(true);
    expect(fc01Rows[1].endpointTier).toBe('OFF_TARGET_CLUSTER');
    // PRIMARY grouping has size m=1 so Holm p equals raw p
    expect(fc01Rows[0].holmAdjustedPValue).toBeCloseTo(fc01Rows[0].rawPValue!, 12);
    expect(fc01Rows[0].inferenceStatus).toContain('Confirmatory Welch');

    expect(fc02Rows[0].targetedSeedRates).toHaveLength(2);
    expect(fc02Rows[0].targetedMean).toBeCloseTo(0.69, 12);
    expect(fc02Rows[1].endpointTier).toBe('PRIMARY');
    expect(fc02Rows[1].seedScheduleCompliant).toBe(false);
    expect(fc02Rows[1].inferenceStatus).toContain('Exploratory Welch');

    // Missing observations in secondary-bench-v2 return null rather than 0
    const secondaryRows = computeClusterStatistics(
      multiRun,
      'secondary-bench-v2',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(secondaryRows[0].baselineRate).toBe(0.2);
    expect(secondaryRows[0].targetedMean).toBeNull();
    expect(secondaryRows[0].absoluteDifference).toBeNull();

    const matrix = computeEmpiricalTransferMatrix(multiRun, 'holdout-eval-v1');
    expect(matrix).toHaveLength(8);
    expect(matrix[0][0]).not.toBeNull();
    expect(matrix[1][0]).not.toBeNull();
    expect(matrix[2][0]).toBeNull();
  });

  it('downgrades 3 arbitrary unregistered seeds to Exploratory Welch and reports registered endpoint coverage', () => {
    const unregisteredRun: EmpiricalRunV3 = JSON.parse(
      JSON.stringify(EMPIRICAL_V3_SCHEMA_FIXTURE),
    );
    // Replace FT seed 2026 with unregistered seed 9999 (still n=3 per arm!)
    const targetCond = unregisteredRun.conditions.find(
      (c) => c.conditionId === 'ft-fc01-seed2026',
    );
    if (targetCond) targetCond.trainingSeed = 9999;
    unregisteredRun.observations.forEach((o) => {
      if (o.conditionId === 'ft-fc01-seed2026') {
        o.trainingSeed = 9999;
      }
    });

    const rows = computeClusterStatistics(
      unregisteredRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(rows[0].targetedSeeds).toEqual([42, 1337, 9999]);
    expect(rows[0].seedScheduleCompliant).toBe(false);
    expect(rows[0].inferenceStatus).toContain('Exploratory Welch');
    expect(rows[0].inferenceStatus).toContain('unregistered seed schedule');

    const audit = buildStatisticalAudit(
      unregisteredRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(audit.seedScheduleCompliant).toBe(false);
    expect(audit.registeredEndpoints).toHaveLength(6);
    expect(
      audit.registeredEndpoints.find((e) => e.name === 'Pass@10')?.explorerStatus,
    ).toBe('Not evaluated');
    expect(
      audit.registeredEndpoints.find((e) => e.name === 'Difficulty-Stratified Improvement')
        ?.explorerStatus,
    ).toBe('Not evaluated');
  });
});
