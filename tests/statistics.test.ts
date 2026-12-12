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

    // 0.01 vs 0.02 GPU-hrs -> must be Mismatched!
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

  it('enforces exact equality on discrete counts (including probe_inferences) and defaults continuous compute parity to exact equality', () => {
    const base = createUnrecordedBudgetLedger();
    const withProbe1PctDiff = base.map((m) =>
      m.id === 'probe_inferences'
        ? {
            ...m,
            value: m.condition === 'failure_targeted' ? 100 : 101,
            status: 'Measured' as const,
          }
        : m,
    );
    const probeAxis = evaluateBudgetParity(withProbe1PctDiff).find(
      (p) => p.id === 'parity_probing',
    );
    expect(probeAxis?.toleranceRule).toBe('Exact equality');
    expect(probeAxis?.verdict).toBe('Mismatched');

    const withGpu1PctDiff = base.map((m) =>
      m.id === 'ft_gpu_hours'
        ? {
            ...m,
            value: m.condition === 'failure_targeted' ? 10.0 : 10.1,
            status: 'Measured' as const,
          }
        : m,
    );
    const gpuDefault = evaluateBudgetParity(withGpu1PctDiff).find(
      (p) => p.id === 'parity_gpu_hours',
    );
    expect(gpuDefault?.toleranceRule).toContain('no tolerance registered in upstream protocol');
    expect(gpuDefault?.verdict).toBe('Mismatched');

    // Only passes continuous compute tolerance if caller supplies an explicit non-registered override
    const gpuOverride = evaluateBudgetParity(withGpu1PctDiff, {
      continuousComputeTolerance: 0.02,
    }).find((p) => p.id === 'parity_gpu_hours');
    expect(gpuOverride?.verdict).toBe('Measured match');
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

function createCompliantMeasuredRun(): EmpiricalRunV3 {
  const run: EmpiricalRunV3 = JSON.parse(JSON.stringify(EMPIRICAL_V3_SCHEMA_FIXTURE));
  const pairs: {
    metricId: CanonicalBudgetMetricId;
    stage: EmpiricalRunV3['stageBudgets'][number]['stage'];
    metricName: string;
    value: number;
    unit: string;
  }[] = [
    { metricId: 'gen_attempts', stage: 'generation', metricName: 'Candidate attempts', value: 120, unit: 'attempts' },
    { metricId: 'gen_compute_time', stage: 'generation', metricName: 'Generation compute time', value: 0.4, unit: 'GPU-hrs' },
    { metricId: 'verify_oracle_attempts', stage: 'verification', metricName: 'Oracle attempts', value: 118, unit: 'runs' },
    { metricId: 'verify_compute_time', stage: 'verification', metricName: 'Verification compute time', value: 0.3, unit: 'GPU-hrs' },
    { metricId: 'probe_inferences', stage: 'probing', metricName: 'Probe inference count', value: 960, unit: 'completions' },
    { metricId: 'probe_compute_time', stage: 'probing', metricName: 'Probing compute time', value: 0.5, unit: 'GPU-hrs' },
    { metricId: 'ft_tokens', stage: 'fine_tuning', metricName: 'Training tokens', value: 1500000, unit: 'tokens' },
    { metricId: 'ft_optimizer_steps', stage: 'fine_tuning', metricName: 'Optimizer steps', value: 750, unit: 'steps' },
    { metricId: 'ft_gpu_hours', stage: 'fine_tuning', metricName: 'Training GPU hours', value: 3.4, unit: 'GPU-hrs' },
    { metricId: 'eval_compute_time', stage: 'evaluation', metricName: 'Evaluation compute time', value: 0.4, unit: 'GPU-hrs' },
  ];

  run.stageBudgets = pairs.flatMap((p) => [
    {
      metricId: p.metricId,
      stage: p.stage,
      condition: 'failure_targeted' as const,
      metricName: p.metricName,
      value: p.value,
      unit: p.unit,
      status: 'Measured' as const,
      source: 'Measured test export',
    },
    {
      metricId: p.metricId,
      stage: p.stage,
      condition: 'uniform_control' as const,
      metricName: p.metricName,
      value: p.value,
      unit: p.unit,
      status: 'Measured' as const,
      source: 'Measured test export',
    },
  ]);

  return run;
}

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

  it('scopes endpoint statistics by dataset/intervention and keeps PRIMARY Confirmatory only with registered seeds + Measured budget parity, while keeping OFF_TARGET_CLUSTER Exploratory', () => {
    const multiRun: EmpiricalRunV3 = createCompliantMeasuredRun();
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
    expect(fc01Rows[0].budgetParityPassed).toBe(true);
    expect(fc01Rows[0].statisticalTestStatus).toBe('Welch evaluated');
    expect(fc01Rows[0].confirmatoryStatus).toBe('Confirmatory');
    expect(fc01Rows[0].holmAdjustedPValue).toBeCloseTo(fc01Rows[0].rawPValue!, 12);
    expect(fc01Rows[0].inferenceStatus).toContain('Confirmatory Welch');

    // Issue A check: ALL 7 off-target cluster rows on a valid 3-seed, budget-compliant run MUST remain Exploratory
    const offTargetRows = fc01Rows.slice(1);
    expect(offTargetRows).toHaveLength(7);
    for (const row of offTargetRows) {
      expect(row.endpointTier).toBe('OFF_TARGET_CLUSTER');
      expect(row.confirmatoryStatus).toBe('Exploratory (non-confirmatory)');
      expect(row.inferenceStatus).not.toContain('Confirmatory Welch');
      expect(row.inferenceStatus).toContain(
        'off-target cluster breakdown; not a registered endpoint',
      );
    }

    expect(fc02Rows[0].targetedSeedRates).toHaveLength(2);
    expect(fc02Rows[0].targetedMean).toBeCloseTo(0.69, 12);
    expect(fc02Rows[1].endpointTier).toBe('PRIMARY');
    expect(fc02Rows[1].seedScheduleCompliant).toBe(false);
    expect(fc02Rows[1].confirmatoryStatus).toBe('Exploratory (non-confirmatory)');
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
    expect(secondaryRows[0].confirmatoryStatus).toBe('Missing observations');

    const matrix = computeEmpiricalTransferMatrix(multiRun, 'holdout-eval-v1');
    expect(matrix).toHaveLength(8);
    expect(matrix[0][0]).not.toBeNull();
    expect(matrix[1][0]).not.toBeNull();
    expect(matrix[2][0]).toBeNull();
  });

  it('keeps off-target rows Exploratory on the valid 3-seed v3 fixture and withholds Confirmatory when budget parity is unverified or mismatched', () => {
    // 1. On EMPIRICAL_V3_SCHEMA_FIXTURE: seeds are [42, 1337, 2026], Welch evaluates,
    //    but stageBudgets are Illustrative/Not established/Mismatched -> budgetParityPassed is false.
    const fixtureRows = computeClusterStatistics(
      EMPIRICAL_V3_SCHEMA_FIXTURE,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(fixtureRows[0].statisticalTestStatus).toBe('Welch evaluated');
    expect(fixtureRows[0].rawPValue).not.toBeNull();
    expect(fixtureRows[0].seedScheduleCompliant).toBe(true);
    expect(fixtureRows[0].budgetParityPassed).toBe(false);
    expect(fixtureRows[0].confirmatoryStatus).toBe('Exploratory (non-confirmatory)');
    expect(fixtureRows[0].inferenceStatus).toContain('Exploratory Welch');
    expect(fixtureRows[0].inferenceStatus).toContain('measured budget parity not verified');

    for (const offTarget of fixtureRows.slice(1)) {
      expect(offTarget.endpointTier).toBe('OFF_TARGET_CLUSTER');
      expect(offTarget.confirmatoryStatus).toBe('Exploratory (non-confirmatory)');
      expect(offTarget.inferenceStatus).not.toContain('Confirmatory Welch');
      expect(offTarget.inferenceStatus).toContain(
        'off-target cluster breakdown; not a registered endpoint',
      );
    }

    // 2. Mismatched condition budgets (different candidateAttempts / trainingTokens / computeGpuHours)
    //    must also downgrade PRIMARY Confirmatory status even when seeds & stageBudgets match.
    const mismatchedConditionRun = createCompliantMeasuredRun();
    const cond = mismatchedConditionRun.conditions.find(
      (c) => c.conditionId === 'ft-fc01-seed42',
    );
    if (cond) {
      cond.trainingTokens = 2000000;
      cond.computeGpuHours = 4.1;
    }

    const condMismatchRows = computeClusterStatistics(
      mismatchedConditionRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(condMismatchRows[0].statisticalTestStatus).toBe('Welch evaluated');
    expect(condMismatchRows[0].rawPValue).toBeCloseTo(fixtureRows[0].rawPValue!, 12);
    expect(condMismatchRows[0].seedScheduleCompliant).toBe(true);
    expect(condMismatchRows[0].budgetParityPassed).toBe(false);
    expect(condMismatchRows[0].confirmatoryStatus).toBe('Exploratory (non-confirmatory)');
    expect(condMismatchRows[0].inferenceStatus).toContain('Exploratory Welch');

    const mismatchAudit = buildStatisticalAudit(
      mismatchedConditionRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(mismatchAudit.seedScheduleCompliant).toBe(true);
    expect(mismatchAudit.budgetParityPassed).toBe(false);
    expect(mismatchAudit.primaryConfirmatory).toBe(false);
    expect(mismatchAudit.budgetParityIssues.length).toBeGreaterThanOrEqual(2);
    expect(
      mismatchAudit.registeredEndpoints.find(
        (e) => e.name === 'Cluster-specific Pass@1 improvement',
      )?.explorerStatus,
    ).toBe('Partial (Descriptive)');

    // 3. Missing (null) condition telemetry must never pass as budget parity
    const missingTokensRun = createCompliantMeasuredRun();
    const condNull = missingTokensRun.conditions.find((c) => c.conditionId === 'uc-seed42');
    if (condNull) condNull.trainingTokens = null;
    const missingRows = computeClusterStatistics(
      missingTokensRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(missingRows[0].budgetParityPassed).toBe(false);
    expect(missingRows[0].confirmatoryStatus).toBe('Exploratory (non-confirmatory)');
  });

  it('downgrades 3 arbitrary unregistered seeds to Exploratory Welch and reports registered endpoint coverage', () => {
    const unregisteredRun = createCompliantMeasuredRun();
    // Replace FT seed 2026 with unregistered seed 9999 (still n=3 per arm + compliant budgets!)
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
    expect(rows[0].budgetParityPassed).toBe(true);
    expect(rows[0].confirmatoryStatus).toBe('Exploratory (non-confirmatory)');
    expect(rows[0].inferenceStatus).toContain('Exploratory Welch');
    expect(rows[0].inferenceStatus).toContain('unregistered seed schedule');

    const audit = buildStatisticalAudit(
      unregisteredRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(audit.seedScheduleCompliant).toBe(false);
    expect(audit.primaryConfirmatory).toBe(false);
    expect(audit.registeredEndpoints).toHaveLength(6);
    expect(
      audit.registeredEndpoints.find((e) => e.name === 'Pass@10')?.explorerStatus,
    ).toBe('Not evaluated');
    expect(
      audit.registeredEndpoints.find((e) => e.name === 'Difficulty-Stratified Improvement')
        ?.explorerStatus,
    ).toBe('Not evaluated');
  });

  it('never marks PRIMARY endpoint coverage as Evaluated/Confirmatory when zero variance across seeds makes Welch unevaluable', () => {
    const zeroVarRun = createCompliantMeasuredRun();
    // Set identical PRIMARY cluster outcomes across all 3 seeds within each arm (zero variance!)
    zeroVarRun.observations.forEach((o) => {
      if (o.evaluationCluster === 'FC_01_MICRO_CORRECTNESS') {
        o.successes = o.policy === 'failure_targeted' ? 30 : 22;
        o.trials = 50;
      }
    });

    const rows = computeClusterStatistics(
      zeroVarRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(rows[0].seedScheduleCompliant).toBe(true);
    expect(rows[0].budgetParityPassed).toBe(true);
    expect(rows[0].statisticalTestStatus).toBe('Zero variance');
    expect(rows[0].confirmatoryStatus).toBe('Descriptive only');
    expect(rows[0].rawPValue).toBeNull();

    const audit = buildStatisticalAudit(
      zeroVarRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(audit.seedScheduleCompliant).toBe(true);
    expect(audit.budgetParityPassed).toBe(true);
    expect(audit.primaryStatisticalTestStatus).toBe('Zero variance');
    expect(audit.primaryConfirmatory).toBe(false);

    const primaryCoverage = audit.registeredEndpoints.find(
      (e) => e.name === 'Cluster-specific Pass@1 improvement',
    );
    expect(primaryCoverage?.explorerStatus).toBe('Partial (Descriptive)');
    expect(primaryCoverage?.note).toContain('zero variance');
    expect(primaryCoverage?.note).not.toContain('Evaluated as Confirmatory');
    expect(audit.limitations.some((l) => l.includes('zero variance'))).toBe(true);
  });

  it('withholds Confirmatory status when condition budgets and stageBudgets both match across arms internally but disagree with each other', () => {
    const conflictingRun = createCompliantMeasuredRun();
    // Conditions say 120 attempts / 1,500,000 tokens / 3.4 GPU-hrs in BOTH arms,
    // while stageBudgets say 500 attempts / 2,000,000 tokens / 6.0 GPU-hrs in BOTH arms!
    conflictingRun.stageBudgets.forEach((b) => {
      if (b.metricId === 'gen_attempts') b.value = 500;
      if (b.metricId === 'ft_tokens') b.value = 2000000;
      if (b.metricId === 'ft_gpu_hours') b.value = 6.0;
    });

    const rows = computeClusterStatistics(
      conflictingRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(rows[0].statisticalTestStatus).toBe('Welch evaluated');
    expect(rows[0].budgetParityPassed).toBe(false);
    expect(rows[0].confirmatoryStatus).toBe('Exploratory (non-confirmatory)');

    const audit = buildStatisticalAudit(
      conflictingRun,
      'holdout-eval-v1',
      'FC_01_MICRO_CORRECTNESS',
    );
    expect(audit.budgetParityPassed).toBe(false);
    expect(audit.primaryConfirmatory).toBe(false);
    expect(
      audit.budgetParityIssues.some((i) => i.includes('Cross-representation mismatch')),
    ).toBe(true);
  });
});
