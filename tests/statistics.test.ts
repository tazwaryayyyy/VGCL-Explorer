import { describe, expect, it } from 'vitest';
import { EMPIRICAL_V2_SCHEMA_FIXTURE } from '../src/data/fixtures/empiricalV2Fixture';
import {
  createIllustrativeBudgetFixture,
  createUnrecordedBudgetLedger,
  evaluateBudgetParity,
} from '../src/imports/budgets';
import {
  computeHedgesG,
  holmBonferroniAdjust,
  welchTTest,
} from '../src/statistics/effectSizes';
import {
  computeClusterStatistics,
  computeEmpiricalTransferMatrix,
} from '../src/statistics/endpoints';

describe('Budget Parity & Missing Measurement Rules', () => {
  it('returns Not established for all 5 axes when measurements are unrecorded', () => {
    const ledger = createUnrecordedBudgetLedger();
    const parity = evaluateBudgetParity(ledger);
    expect(parity).toHaveLength(5);
    parity.forEach((axis) => {
      expect(axis.verdict).toBe('Not established');
    });
  });

  it('keeps unrecorded training fields as Not established even when generation attempts match', () => {
    const fixture = createIllustrativeBudgetFixture();
    const parity = evaluateBudgetParity(fixture);
    const genAxis = parity.find((p) => p.id === 'parity_generation');
    const gpuAxis = parity.find((p) => p.id === 'parity_compute');
    expect(genAxis?.verdict).toBe('Matched');
    expect(gpuAxis?.verdict).toBe('Not established');
  });
});

describe('Statistical Calculations (Welch t, Hedges g, Holm-Bonferroni)', () => {
  it('computes Welch t-test, Hedges g, and Holm-Bonferroni correction accurately', () => {
    const ft = [0.6, 0.64, 0.62];
    const uc = [0.46, 0.48, 0.5];

    const tRes = welchTTest(ft, uc);
    expect(tRes).not.toBeNull();
    expect(tRes!.t).toBeGreaterThan(5);
    expect(tRes!.pValue).toBeLessThan(0.05);

    const g = computeHedgesG(ft, uc);
    expect(g).not.toBeNull();
    expect(g!).toBeGreaterThan(3);

    const adjusted = holmBonferroniAdjust([0.01, 0.04, 0.2, null]);
    expect(adjusted[0]).toBe(0.03);
    expect(adjusted[1]).toBe(0.08);
    expect(adjusted[2]).toBe(0.2);
    expect(adjusted[3]).toBeNull();
  });

  it('computes per-cluster statistics and 8x8 empirical transfer matrix from v2 fixture', () => {
    const rows = computeClusterStatistics(EMPIRICAL_V2_SCHEMA_FIXTURE);
    expect(rows).toHaveLength(8);
    expect(rows[0].targetedSeedRates).toHaveLength(3);
    expect(rows[0].uniformSeedRates).toHaveLength(3);

    const matrix = computeEmpiricalTransferMatrix(EMPIRICAL_V2_SCHEMA_FIXTURE);
    expect(matrix).toHaveLength(8);
    // Only FC_01 was intervened upon in the fixture; rows 1..7 remain null
    expect(matrix[0][0]).not.toBeNull();
    expect(matrix[1][0]).toBeNull();
  });
});
