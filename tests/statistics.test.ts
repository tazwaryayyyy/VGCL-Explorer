import { describe, expect, it } from 'vitest';
import { EMPIRICAL_V2_SCHEMA_FIXTURE } from '../src/data/fixtures/empiricalV2Fixture';
import {
  createIllustrativeBudgetFixture,
  createUnrecordedBudgetLedger,
  evaluateBudgetParity,
} from '../src/imports/budgets';
import {
  computeCohensD,
  computeHedgesG,
  holmBonferroniAdjust,
  mean,
  sampleStandardDeviation,
  welchTTest,
} from '../src/statistics/effectSizes';
import {
  computeClusterStatistics,
  computeEmpiricalTransferMatrix,
} from '../src/statistics/endpoints';
import { StageBudgetMetric } from '../src/types/vgcl';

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
    const gpuAxis = parity.find((p) => p.id === 'parity_gpu_hours');
    const totalComputeAxis = parity.find((p) => p.id === 'parity_total_compute');
    expect(attemptsAxis?.verdict).toBe('Illustrative match');
    expect(gpuAxis?.verdict).toBe('Not established');
    expect(totalComputeAxis?.verdict).toBe('Not established');
  });

  it('never classifies Estimated or Illustrative matches as Measured match, and rejects unit mismatches', () => {
    const base = createUnrecordedBudgetLedger();
    const custom: StageBudgetMetric[] = base.map((m) => {
      if (m.stage === 'generation' && m.metricName === 'Candidate attempts') {
        return { ...m, value: 100, status: 'Estimated' };
      }
      if (m.stage === 'fine_tuning' && m.metricName === 'Training tokens') {
        return {
          ...m,
          value: 500000,
          unit: m.condition === 'failure_targeted' ? 'tokens' : 'chars',
          status: 'Measured',
        };
      }
      return m;
    });
    const parity = evaluateBudgetParity(custom);
    expect(parity.find((p) => p.id === 'parity_attempts')?.verdict).toBe('Estimated match');
    expect(parity.find((p) => p.id === 'parity_tokens')?.verdict).toBe('Mismatched');
  });
});

describe("Statistical Calculations (Cohen's d, Hedges' g, Welch t, Holm-Bonferroni)", () => {
  it('returns null for empty mean and <2 observation SD or zero-variance inference', () => {
    expect(mean([])).toBeNull();
    expect(sampleStandardDeviation([0.5])).toBeNull();
    expect(computeCohensD([0.5, 0.5], [0.5, 0.5])).toBeNull();
    expect(welchTTest([0.5, 0.5], [0.5, 0.5])).toBeNull();
  });

  it("computes Cohen's d, Hedges' g, Welch t-test, and Holm-Bonferroni correction accurately", () => {
    const ft = [0.6, 0.64, 0.62];
    const uc = [0.46, 0.48, 0.5];

    const tRes = welchTTest(ft, uc);
    expect(tRes).not.toBeNull();
    expect(tRes!.t).toBeGreaterThan(5);
    expect(tRes!.pValue).toBeLessThan(0.05);

    const d = computeCohensD(ft, uc);
    const g = computeHedgesG(ft, uc);
    expect(d).not.toBeNull();
    expect(g).not.toBeNull();
    expect(d!).toBeGreaterThan(g!);

    const adjusted = holmBonferroniAdjust([0.01, 0.04, 0.2, null]);
    expect(adjusted[0]).toBe(0.03);
    expect(adjusted[1]).toBe(0.08);
    expect(adjusted[2]).toBe(0.2);
    expect(adjusted[3]).toBeNull();
  });

  it('scopes endpoint statistics strictly by evaluationDataset and interventionCluster without pooling', () => {
    const multiRun = JSON.parse(JSON.stringify(EMPIRICAL_V2_SCHEMA_FIXTURE));
    // Add second benchmark dataset and second intervention cluster FC_02 with distinct rates
    multiRun.conditions.push(
      {
        conditionId: 'ft-fc02-seed1',
        policy: 'failure_targeted',
        trainingSeed: 101,
        targetCluster: 'FC_02_SCALE_DIVERGENCE',
        curriculumManifestHash: '22222222333344445555666677778888',
        candidateAttempts: 120,
        primaryApprovals: 55,
        trainingTokens: 1500000,
        computeGpuHours: 3.4,
      },
      {
        conditionId: 'ft-fc02-seed2',
        policy: 'failure_targeted',
        trainingSeed: 202,
        targetCluster: 'FC_02_SCALE_DIVERGENCE',
        curriculumManifestHash: '22222222333344445555666677778889',
        candidateAttempts: 120,
        primaryApprovals: 54,
        trainingTokens: 1500000,
        computeGpuHours: 3.4,
      },
    );
    multiRun.baselineEvaluations.push(
      ...multiRun.baselineEvaluations.map((b: Record<string, unknown>) => ({
        ...b,
        evaluationDataset: 'secondary-bench-v2',
        successes: 10,
      })),
    );
    multiRun.observations.push(
      ...['ft-fc02-seed1', 'ft-fc02-seed2'].flatMap((conditionId, sIdx) =>
        ['FC_01_MICRO_CORRECTNESS', 'FC_02_SCALE_DIVERGENCE', 'FC_03_TERMINATION', 'FC_04_BOUNDS_VIOLATION', 'FC_05_RESOURCE_FAILURE', 'FC_06_FORMAT_CONTRACT', 'FC_07_STATE_INCONSISTENCY', 'FC_08_UNKNOWN'].map((evaluationCluster) => ({
          conditionId,
          policy: 'failure_targeted',
          trainingSeed: (sIdx + 1) * 101,
          interventionCluster: 'FC_02_SCALE_DIVERGENCE',
          evaluationCluster,
          evaluationDataset: 'holdout-eval-v1',
          successes: 35,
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
    expect(fc01Rows[0].targetedSeedRates).toHaveLength(3);
    expect(fc02Rows[0].targetedSeedRates).toHaveLength(2);
    expect(fc02Rows[0].targetedMean).toBe(0.7);
    expect(fc01Rows[0].cohensD).not.toBeNull();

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
});
