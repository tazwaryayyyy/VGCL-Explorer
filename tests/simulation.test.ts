import { describe, expect, it } from 'vitest';
import {
  buildExposureVectors,
  buildPresetConfiguration,
  evaluateScenario,
  validateScenarioConfiguration,
} from '../src/simulation/scenario';
import {
  createZeroMatrix,
  normalizeRowStochasticMatrix,
} from '../src/simulation/transfer';

describe('Scenario Explorer Mathematical Model', () => {
  it('produces zero gain and zero policy delta for the Neutral preset under matched budget', () => {
    const config = buildPresetConfiguration('neutral');
    const output = evaluateScenario(config);

    expect(output.isIllustrative).toBe(true);
    expect(output.budgetMatched).toBe(true);
    expect(output.budgetMismatchNote).toBeNull();
    expect(output.meanTargetedGain).toBe(0);
    expect(output.meanUniformGain).toBe(0);
    expect(output.meanPolicyDelta).toBe(0);
    expect(output.clusterResults).toHaveLength(8);
    output.clusterResults.forEach((row) => {
      expect(row.differenceFromZero).toBe(0);
    });
  });

  it('allocates 100% of targetedTotalBudget to fixed targetCluster in single_target mode and B_T/8 in eight_run_suite mode', () => {
    const single = buildPresetConfiguration('favourable');
    single.targetCluster = 'FC_03_TERMINATION';
    const singleVecs = buildExposureVectors(single);
    expect(singleVecs.targetedExposureVector).toEqual([0, 0, 160, 0, 0, 0, 0, 0]);
    expect(singleVecs.uniformExposureVector).toEqual([20, 20, 20, 20, 20, 20, 20, 20]);

    const suite = { ...single, allocationMode: 'eight_run_suite' as const };
    const suiteVecs = buildExposureVectors(suite);
    expect(suiteVecs.targetedExposureVector).toEqual([20, 20, 20, 20, 20, 20, 20, 20]);
  });

  it('flags mismatched total budgets transparently', () => {
    const config = buildPresetConfiguration('favourable');
    config.targetedTotalBudget = 320;
    config.uniformTotalBudget = 160;
    const output = evaluateScenario(config);
    expect(output.budgetMatched).toBe(false);
    expect(output.budgetMismatchNote).toContain('Budget mismatch');
  });

  it('produces zero cross-cluster contribution when off-diagonal transfer entries are zero', () => {
    const config = buildPresetConfiguration('favourable');
    const diagOnly = createZeroMatrix(8);
    for (let i = 0; i < 8; i++) diagOnly[i][i] = 0.25;
    config.transferAssumptionMatrix = diagOnly;

    const output = evaluateScenario(config);
    output.clusterResults.forEach((row) => {
      expect(row.crossClusterContribution).toBe(0);
      expect(row.negativeTransferContribution).toBe(0);
    });
    expect(output.clusterResults[0].withinClusterContribution).toBeGreaterThan(0);
  });

  it('represents negative transfer explicitly in Adverse preset', () => {
    const config = buildPresetConfiguration('adverse');
    const output = evaluateScenario(config);

    const totalNeg = output.clusterResults.reduce(
      (s, r) => s + r.negativeTransferContribution,
      0,
    );
    expect(totalNeg).toBeLessThan(0);
  });

  it('rejects invalid scalar and matrix inputs rather than silently clamping or normalizing', () => {
    const badSlope = buildPresetConfiguration('favourable');
    badSlope.learningResponseSlope = 999;
    expect(validateScenarioConfiguration(badSlope).length).toBeGreaterThan(0);
    expect(() => evaluateScenario(badSlope)).toThrow();

    const badTransfer = buildPresetConfiguration('favourable');
    badTransfer.transferAssumptionMatrix[0][0] = 5;
    expect(validateScenarioConfiguration(badTransfer).length).toBeGreaterThan(0);
    expect(() => evaluateScenario(badTransfer)).toThrow();

    const badConfusionRow = buildPresetConfiguration('favourable');
    badConfusionRow.attributionConfusionMatrix[0][0] = 2; // row sum > 1 & entry > 1
    expect(validateScenarioConfiguration(badConfusionRow).length).toBeGreaterThan(0);
    expect(() => evaluateScenario(badConfusionRow)).toThrow();

    const negConfusion = buildPresetConfiguration('neutral');
    negConfusion.attributionConfusionMatrix[0][1] = -0.2;
    expect(() =>
      normalizeRowStochasticMatrix(negConfusion.attributionConfusionMatrix),
    ).toThrow();
  });
});
