import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import {
  ClusterId,
  EmpiricalClusterStatisticalRow,
  EmpiricalRunV2,
} from '../types/vgcl';
import {
  computeHedgesG,
  holmBonferroniAdjust,
  mean,
  sampleStandardDeviation,
  welchTTest,
} from './effectSizes';

export function computeClusterStatistics(
  run: EmpiricalRunV2,
): EmpiricalClusterStatisticalRow[] {
  const baselineByCluster = new Map<ClusterId, number>();
  for (const b of run.baselineEvaluations) {
    baselineByCluster.set(b.evaluationCluster, b.successes / b.trials);
  }

  const rawRows = CANONICAL_CLUSTER_IDS.map((clusterId) => {
    const baselineRate = baselineByCluster.get(clusterId) ?? 0;

    const targetedSeedRates = run.observations
      .filter(
        (o) =>
          o.policy === 'failure_targeted' && o.evaluationCluster === clusterId,
      )
      .map((o) => Number((o.successes / o.trials).toFixed(4)));

    const uniformSeedRates = run.observations
      .filter(
        (o) =>
          o.policy === 'uniform_control' && o.evaluationCluster === clusterId,
      )
      .map((o) => Number((o.successes / o.trials).toFixed(4)));

    const targetedMean = Number(mean(targetedSeedRates).toFixed(4));
    const targetedSd = Number(sampleStandardDeviation(targetedSeedRates).toFixed(4));
    const uniformMean = Number(mean(uniformSeedRates).toFixed(4));
    const uniformSd = Number(sampleStandardDeviation(uniformSeedRates).toFixed(4));
    const absoluteDifference = Number((targetedMean - uniformMean).toFixed(4));

    const hedgesG = computeHedgesG(targetedSeedRates, uniformSeedRates);
    const welch = welchTTest(targetedSeedRates, uniformSeedRates);

    let inferenceStatus = 'Descriptive only (insufficient seeds)';
    if (targetedSeedRates.length >= 2 && uniformSeedRates.length >= 2) {
      if (welch === null) {
        inferenceStatus = 'Zero variance across seeds';
      } else {
        inferenceStatus = `Welch df=${welch.df} (n_FT=${targetedSeedRates.length}, n_UC=${uniformSeedRates.length})`;
      }
    }

    return {
      evaluationCluster: clusterId,
      baselineRate: Number(baselineRate.toFixed(4)),
      targetedSeedRates,
      uniformSeedRates,
      targetedMean,
      targetedSd,
      uniformMean,
      uniformSd,
      absoluteDifference,
      hedgesG,
      welchT: welch?.t ?? null,
      welchDf: welch?.df ?? null,
      rawPValue: welch?.pValue ?? null,
      holmAdjustedPValue: null as number | null,
      inferenceStatus,
    };
  });

  const holmAdjusted = holmBonferroniAdjust(rawRows.map((r) => r.rawPValue));
  return rawRows.map((row, idx) => ({
    ...row,
    holmAdjustedPValue: holmAdjusted[idx],
  }));
}

/**
 * Computes the 8x8 empirical transfer matrix M[k, j] = P(Solve(E_j) | theta + dtheta(C_k)) - P(Solve(E_j) | theta)
 * from raw observation counts. Cells without intervention coverage on C_k remain null.
 */
export function computeEmpiricalTransferMatrix(run: EmpiricalRunV2): (number | null)[][] {
  const baselineByCluster = new Map<ClusterId, number>();
  for (const b of run.baselineEvaluations) {
    baselineByCluster.set(b.evaluationCluster, b.successes / b.trials);
  }

  return CANONICAL_CLUSTER_IDS.map((interventionCluster) =>
    CANONICAL_CLUSTER_IDS.map((evaluationCluster) => {
      const matching = run.observations.filter(
        (o) =>
          o.policy === 'failure_targeted' &&
          o.interventionCluster === interventionCluster &&
          o.evaluationCluster === evaluationCluster,
      );
      if (matching.length === 0) return null;

      const totalSuccesses = matching.reduce((s, o) => s + o.successes, 0);
      const totalTrials = matching.reduce((s, o) => s + o.trials, 0);
      if (totalTrials <= 0) return null;

      const ftRate = totalSuccesses / totalTrials;
      const baseRate = baselineByCluster.get(evaluationCluster) ?? 0;
      return Number((ftRate - baseRate).toFixed(4));
    }),
  );
}
