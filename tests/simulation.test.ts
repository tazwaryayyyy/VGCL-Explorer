import { describe, expect, it } from 'vitest';
import {
  buildPresetConfiguration,
  evaluateScenario,
} from '../src/simulation/scenario';
import { createZeroMatrix } from '../src/simulation/transfer';

describe('Scenario Explorer Mathematical Model', () => {
  it('produces zero gain and zero policy delta for the Neutral preset', () => {
    const config = buildPresetConfiguration('neutral');
    const output = evaluateScenario(config);

    expect(output.isIllustrative).toBe(true);
    expect(output.meanTargetedGain).toBe(0);
    expect(output.meanUniformGain).toBe(0);
    expect(output.meanPolicyDelta).toBe(0);
    expect(output.clusterResults).toHaveLength(8);
    output.clusterResults.forEach((row) => {
      expect(row.differenceFromZero).toBe(0);
    });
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
      expect(row.withinClusterContribution).toBeGreaterThan(0);
    });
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

  it('clamps out-of-range matrix/scalar inputs and reproduces identical results', () => {
    const config = buildPresetConfiguration('favourable');
    config.learningResponseSlope = 999; // clamped to 5
    config.transferAssumptionMatrix[0][0] = 5; // clamped to 1

    const out1 = evaluateScenario(config);
    const out2 = evaluateScenario(config);

    expect(out1).toEqual(out2);
    expect(out1.config.learningResponseSlope).toBe(5);
    expect(out1.config.transferAssumptionMatrix[0][0]).toBe(1);
  });
});
