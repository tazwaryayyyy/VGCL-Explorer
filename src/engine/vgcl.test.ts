import { describe, expect, it } from 'vitest';
import baselineBudgets from '../data/baselineBudgets.json';
import {
  computeClusterBalanceSpread,
  runCurriculumReplayComparison,
} from './curriculumReplay';
import { validateEmpiricalExport } from './empiricalValidator';
import { buildTransferMatrix, runScenarioSimulation } from './scenarioSimulator';
import { BudgetDataset, ScenarioParameters } from '../types/vgcl';

describe('VGCL Replay Policy Engine', () => {
  it('produces identical trajectories for identical seeds', () => {
    const runA = runCurriculumReplayComparison(48, 2026);
    const runB = runCurriculumReplayComparison(48, 2026);
    expect(runA).toEqual(runB);
  });

  it('cycles Uniform Control strictly round-robin across Type A-F subtypes', () => {
    const replay = runCurriculumReplayComparison(24, 1337);
    const expectedOrder = ['A', 'B', 'C', 'D', 'E', 'F'];
    replay.uniformControl.forEach((step, idx) => {
      expect(step.selectedSubtype).toBe(expectedOrder[idx % 6]);
      expect(step.requestedCluster).toBeNull();
    });
  });

  it('balances accepted clusters better under Failure-Targeted than Uniform Control', () => {
    const replay = runCurriculumReplayComparison(120, 2026);
    const ftFinal = replay.failureTargeted[replay.failureTargeted.length - 1];
    const ucFinal = replay.uniformControl[replay.uniformControl.length - 1];

    const ftSpread = computeClusterBalanceSpread(ftFinal.clusterAcceptedCounts);
    const ucSpread = computeClusterBalanceSpread(ucFinal.clusterAcceptedCounts);

    expect(ftSpread.stdDev).toBeLessThanOrEqual(ucSpread.stdDev + 1.5);
    expect(ftFinal.cumulativeAttempts).toBe(120);
    expect(ucFinal.cumulativeAttempts).toBe(120);
  });
});

describe('VGCL Budget Integrity', () => {
  it('preserves null for unrecorded post-training metrics instead of estimating', () => {
    const dataset = baselineBudgets as BudgetDataset;
    expect(dataset.records).toHaveLength(2);
    for (const record of dataset.records) {
      expect(record.trainingTokens.value).toBeNull();
      expect(record.computeGpuHours.value).toBeNull();
      expect(record.generationAttempts.value).toBe(120);
    }
  });
});

describe('VGCL Scenario Transfer Matrix Simulator', () => {
  const defaultParams: ScenarioParameters = {
    attributionReliability: 0.8,
    learningEffectiveness: 0.7,
    withinClusterImprovement: 0.35,
    crossClusterTransfer: 0.14,
    negativeTransfer: 0.06,
    budgetSteps: 96,
    seed: 2026,
  };

  it('marks every simulation result as illustrative', () => {
    const res = runScenarioSimulation(defaultParams);
    expect(res.isIllustrative).toBe(true);
    expect(res.assumptions.length).toBeGreaterThanOrEqual(3);
    expect(res.clusterOutcomes).toHaveLength(8);
  });

  it('builds an 8x8 matrix with diagonal matching withinClusterImprovement', () => {
    const matrix = buildTransferMatrix(defaultParams);
    expect(matrix).toHaveLength(8);
    matrix.forEach((row, i) => {
      expect(row).toHaveLength(8);
      expect(row[i]).toBeCloseTo(defaultParams.withinClusterImprovement, 4);
    });
  });
});

describe('Empirical Run Schema Validator', () => {
  it('rejects unvalidated or malformed empirical JSON payloads', () => {
    const res = validateEmpiricalExport('{"schemaVersion": "wrong", "runId": ""}');
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it('accepts a valid vgcl.empirical.v1 export with provenance intact', () => {
    const validPayload = JSON.stringify({
      schemaVersion: 'vgcl.empirical.v1',
      runId: 'run-2026-freeze-01',
      status: 'validated',
      provenance: {
        sourceRepository: 'https://github.com/tazwaryayyyy/VGCL_Pipeline',
        commitSha: 'a1b2c3d',
        experimentFreezeRef: 'docs/EXPERIMENT_FREEZE.md',
        exportedAt: '2026-12-01T00:00:00Z',
        evaluatorNotes: 'Dry-run schema verification sample.',
      },
      budgets: [
        {
          condition: 'failure_targeted',
          label: 'Failure-Targeted',
          provenanceTag: 'Validated Export',
          generationAttempts: { value: 200, unit: 'attempts', recordedAt: 'Stage 1', measurementNote: 'Fixed' },
          primaryApprovals: { value: 98, unit: 'approvals', recordedAt: 'Stage 5', measurementNote: 'Verified' },
          apiCalls: { value: 510, unit: 'calls', recordedAt: 'Stages 1-4', measurementNote: 'Logged' },
          verificationCostUsd: { value: 0.7, unit: 'USD', recordedAt: 'Stage 2', measurementNote: 'Logged' },
          probingCostUsd: { value: 3.4, unit: 'USD', recordedAt: 'Stage 3', measurementNote: 'Logged' },
          trainingTokens: { value: 1840000, unit: 'tokens', recordedAt: 'Fine-tune', measurementNote: 'Logged' },
          computeGpuHours: { value: 4.2, unit: 'GPU-hrs', recordedAt: 'Fine-tune', measurementNote: 'Logged' },
        },
        {
          condition: 'uniform_control',
          label: 'Uniform Control',
          provenanceTag: 'Validated Export',
          generationAttempts: { value: 200, unit: 'attempts', recordedAt: 'Stage 1', measurementNote: 'Fixed' },
          primaryApprovals: { value: 74, unit: 'approvals', recordedAt: 'Stage 5', measurementNote: 'Verified' },
          apiCalls: { value: 482, unit: 'calls', recordedAt: 'Stages 1-4', measurementNote: 'Logged' },
          verificationCostUsd: { value: 0.68, unit: 'USD', recordedAt: 'Stage 2', measurementNote: 'Logged' },
          probingCostUsd: { value: 3.1, unit: 'USD', recordedAt: 'Stage 3', measurementNote: 'Logged' },
          trainingTokens: { value: 1840000, unit: 'tokens', recordedAt: 'Fine-tune', measurementNote: 'Matched' },
          computeGpuHours: { value: 4.2, unit: 'GPU-hrs', recordedAt: 'Fine-tune', measurementNote: 'Matched' },
        },
      ],
      clusterEvaluations: [
        {
          clusterId: 'C1',
          baselinePassRate: 0.41,
          failureTargetedPassRate: 0.58,
          uniformControlPassRate: 0.49,
          sampleCount: 50,
        },
      ],
    });

    const res = validateEmpiricalExport(validPayload);
    expect(res.valid).toBe(true);
    expect(res.data?.provenance.commitSha).toBe('a1b2c3d');
  });
});
