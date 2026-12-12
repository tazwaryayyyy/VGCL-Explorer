import { describe, expect, it } from 'vitest';
import {
  buildExposureVectors,
  buildPresetConfiguration,
  evaluateScenario,
  validateScenarioConfiguration,
} from '../src/simulation/scenario';
import {
  createIdentityMatrix,
  createZeroMatrix,
  normalizeRowStochasticMatrix,
} from '../src/simulation/transfer';

describe('Scenario Explorer Mathematical Model (vgcl.scenario.v2)', () => {
  it('produces zero gain and zero policy delta for the Neutral preset under matched budget', () => {
    const config = buildPresetConfiguration('neutral');
    const output = evaluateScenario(config);

    expect(config.modelVersion).toBe('vgcl.scenario.v2');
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

  it('allocates 100% of targetedPerRunBudget in single_target and tracks 8 * B_T suite exposure in eight_target_sweep', () => {
    const single = buildPresetConfiguration('favourable');
    single.targetCluster = 'FC_03_TERMINATION';
    const singleVecs = buildExposureVectors(single);
    expect(singleVecs.targetedExposureVector).toEqual([0, 0, 160, 0, 0, 0, 0, 0]);
    expect(singleVecs.uniformExposureVector).toEqual([20, 20, 20, 20, 20, 20, 20, 20]);
    expect(singleVecs.targetedSuiteExposure).toBe(160);
    expect(singleVecs.uniformSuiteExposure).toBe(160);

    const sweep = { ...single, allocationMode: 'eight_target_sweep' as const };
    const sweepVecs = buildExposureVectors(sweep);
    expect(sweepVecs.targetedExposureVector).toEqual([20, 20, 20, 20, 20, 20, 20, 20]);
    expect(sweepVecs.targetedSuiteExposure).toBe(1280);
    expect(sweepVecs.uniformSuiteExposure).toBe(160);
  });

  it('evaluates nonlinear L(E_tilde) inside each of the 8 single-target runs before averaging in eight_target_sweep', () => {
    const base = buildPresetConfiguration('neutral');
    base.targetedPerRunBudget = 160;
    base.uniformPerRunBudget = 160;
    base.learningResponseSlope = 1.0;
    base.learningSaturationScale = 40;
    base.attributionConfusionMatrix = createIdentityMatrix(8);
    const diag = createZeroMatrix(8);
    for (let i = 0; i < 8; i++) diag[i][i] = 1.0;
    base.transferAssumptionMatrix = diag;

    const singleOut = evaluateScenario({ ...base, allocationMode: 'single_target' });
    const sweepOut = evaluateScenario({ ...base, allocationMode: 'eight_target_sweep' });

    // Single target puts all 160 on FC_01: L(160) = 1 - exp(-4), others = 0 => mean = (1 - exp(-4)) / 8
    const expectedSingleMean = (1 - Math.exp(-4)) / 8;
    expect(singleOut.meanTargetedGain).toBeCloseTo(expectedSingleMean, 12);

    // Eight-target sweep averages 8 independent single-target runs, so every cluster receives
    // 1/8 * (1 - exp(-4)) gain (NOT 1 - exp(-20/40) from naive uniform-average pre-nonlinear exposure!).
    const naiveEqualSplitGain = 1 - Math.exp(-20 / 40);
    expect(sweepOut.meanTargetedGain).toBeCloseTo(expectedSingleMean, 12);
    expect(sweepOut.clusterResults[0].targetedAttributionAdjustedGain).toBeCloseTo(
      expectedSingleMean,
      12,
    );
    expect(sweepOut.clusterResults[0].targetedAttributionAdjustedGain).not.toBeCloseTo(
      naiveEqualSplitGain,
      3,
    );
    // Uniform at B_U=160 gives L(20) on each cluster => higher per-cluster gain than 1/8 * L(160) due to concavity!
    expect(sweepOut.meanUniformGain).toBeCloseTo(naiveEqualSplitGain, 12);
    expect(sweepOut.meanPolicyDelta).toBeCloseTo(expectedSingleMean - naiveEqualSplitGain, 12);
  });

  it('handles zero-budget and max-budget sensitivity bounds cleanly without inverted intervals', () => {
    const zeroBudget = buildPresetConfiguration('favourable');
    zeroBudget.targetedPerRunBudget = 0;
    zeroBudget.uniformPerRunBudget = 0;
    const zeroOut = evaluateScenario(zeroBudget);
    const budgetSensZero = zeroOut.sensitivity[0];
    expect(Number(budgetSensZero.lowValueLabel)).toBeLessThanOrEqual(
      Number(budgetSensZero.highValueLabel),
    );
    expect(budgetSensZero.parameter).not.toContain('±50%');

    const maxBudget = buildPresetConfiguration('favourable');
    maxBudget.targetedPerRunBudget = 4000;
    maxBudget.uniformPerRunBudget = 4000;
    const maxOut = evaluateScenario(maxBudget);
    const budgetSensMax = maxOut.sensitivity[0];
    expect(Number(budgetSensMax.highValueLabel)).toBe(4000);
    expect(budgetSensMax.parameter).not.toContain('±50%');
  });

  it('flags mismatched per-run budgets transparently', () => {
    const config = buildPresetConfiguration('favourable');
    config.targetedPerRunBudget = 320;
    config.uniformPerRunBudget = 160;
    const output = evaluateScenario(config);
    expect(output.budgetMatched).toBe(false);
    expect(output.budgetMismatchNote).toContain('Per-run budget mismatch');
  });

  it('produces zero cross-cluster contribution when off-diagonal transfer entries are zero', () => {
    const config = buildPresetConfiguration('favourable');
    const diagOnly = createZeroMatrix(8);
    for (let i = 0; i < 8; i++) diagOnly[i][i] = 0.25;
    config.transferAssumptionMatrix = diagOnly;

    const output = evaluateScenario(config);
    output.clusterResults.forEach((row) => {
      expect(row.targetedCrossClusterContribution).toBe(0);
      expect(row.targetedNegativeTransferContribution).toBe(0);
    });
    expect(output.clusterResults[0].targetedWithinClusterContribution).toBeGreaterThan(0);
  });

  it('represents negative transfer explicitly in Adverse preset', () => {
    const config = buildPresetConfiguration('adverse');
    const output = evaluateScenario(config);

    const totalNeg = output.clusterResults.reduce(
      (s, r) => s + r.targetedNegativeTransferContribution,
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
    badConfusionRow.attributionConfusionMatrix[0][0] = 2;
    expect(validateScenarioConfiguration(badConfusionRow).length).toBeGreaterThan(0);
    expect(() => evaluateScenario(badConfusionRow)).toThrow();

    const negConfusion = buildPresetConfiguration('neutral');
    negConfusion.attributionConfusionMatrix[0][1] = -0.2;
    expect(() =>
      normalizeRowStochasticMatrix(negConfusion.attributionConfusionMatrix),
    ).toThrow();
  });
});
