import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import {
  ClusterId,
  EmpiricalClusterStatisticalRow,
  EmpiricalRunV2,
} from '../types/vgcl';
import {
  computeCohensD,
  computeHedgesG,
  holmBonferroniAdjust,
  mean,
  sampleStandardDeviation,
  welchTTest,
} from './effectSizes';

export function getAvailableEvaluationDatasets(run: EmpiricalRunV2): string[] {
  const set = new Set<string>();
  for (const b of run.baselineEvaluations) {
    set.add(b.evaluationDataset.trim());
  }
  for (const o of run.observations) {
    set.add(o.evaluationDataset.trim());
  }
  return Array.from(set);
}

export function getAvailableInterventionClusters(run: EmpiricalRunV2): ClusterId[] {
  const set = new Set<ClusterId>();
  for (const c of run.conditions) {
    if (c.policy === 'failure_targeted' && c.targetCluster !== null) {
      set.add(c.targetCluster);
    }
  }
  return CANONICAL_CLUSTER_IDS.filter((id) => set.has(id));
}

function aggregateRatesBySeed(
  observations: EmpiricalRunV2['observations'],
): number[] {
  const bySeed = new Map<number, { successes: number; trials: number }>();
  for (const o of observations) {
    const curr = bySeed.get(o.trainingSeed) ?? { successes: 0, trials: 0 };
    curr.successes += o.successes;
    curr.trials += o.trials;
    bySeed.set(o.trainingSeed, curr);
  }
  return Array.from(bySeed.entries())
    .sort(([a], [b]) => a - b)
    .filter(([, counts]) => counts.trials > 0)
    .map(([, counts]) => Number((counts.successes / counts.trials).toFixed(6)));
}

/**
 * Computes dataset- and intervention-scoped statistical comparison across all 8 evaluation clusters.
 * Never pools observations across distinct evaluationDatasets or distinct targeted interventions.
 * Missing observations or baselines remain null rather than collapsing to 0.
 */
export function computeClusterStatistics(
  run: EmpiricalRunV2,
  evaluationDataset?: string,
  interventionCluster?: ClusterId,
): EmpiricalClusterStatisticalRow[] {
  const availableDatasets = getAvailableEvaluationDatasets(run);
  const availableInterventions = getAvailableInterventionClusters(run);

  const selectedDataset = evaluationDataset ?? availableDatasets[0] ?? '';
  const selectedIntervention =
    interventionCluster ?? availableInterventions[0] ?? 'FC_01_MICRO_CORRECTNESS';

  const baselineByCluster = new Map<ClusterId, number>();
  for (const b of run.baselineEvaluations) {
    if (b.evaluationDataset.trim() === selectedDataset && b.trials > 0) {
      baselineByCluster.set(b.evaluationCluster, b.successes / b.trials);
    }
  }

  const rawRows = CANONICAL_CLUSTER_IDS.map((evalCluster) => {
    const rawBaseline = baselineByCluster.get(evalCluster);
    const baselineRate =
      rawBaseline !== undefined ? Number(rawBaseline.toFixed(4)) : null;

    const targetedSeedRates = aggregateRatesBySeed(
      run.observations.filter(
        (o) =>
          o.policy === 'failure_targeted' &&
          o.evaluationDataset.trim() === selectedDataset &&
          o.interventionCluster === selectedIntervention &&
          o.evaluationCluster === evalCluster,
      ),
    );

    const uniformSeedRates = aggregateRatesBySeed(
      run.observations.filter(
        (o) =>
          o.policy === 'uniform_control' &&
          o.evaluationDataset.trim() === selectedDataset &&
          o.evaluationCluster === evalCluster,
      ),
    );

    const tMeanRaw = mean(targetedSeedRates);
    const tSdRaw = sampleStandardDeviation(targetedSeedRates);
    const uMeanRaw = mean(uniformSeedRates);
    const uSdRaw = sampleStandardDeviation(uniformSeedRates);

    const targetedMean = tMeanRaw !== null ? Number(tMeanRaw.toFixed(4)) : null;
    const targetedSd = tSdRaw !== null ? Number(tSdRaw.toFixed(4)) : null;
    const uniformMean = uMeanRaw !== null ? Number(uMeanRaw.toFixed(4)) : null;
    const uniformSd = uSdRaw !== null ? Number(uSdRaw.toFixed(4)) : null;
    const absoluteDifference =
      tMeanRaw !== null && uMeanRaw !== null
        ? Number((tMeanRaw - uMeanRaw).toFixed(4))
        : null;

    const cohensD = computeCohensD(targetedSeedRates, uniformSeedRates);
    const hedgesG = computeHedgesG(targetedSeedRates, uniformSeedRates);
    const welch = welchTTest(targetedSeedRates, uniformSeedRates);

    let inferenceStatus = 'Missing observations for scope';
    if (targetedSeedRates.length > 0 || uniformSeedRates.length > 0) {
      if (targetedSeedRates.length < 2 || uniformSeedRates.length < 2) {
        inferenceStatus = `Descriptive only (n_FT=${targetedSeedRates.length}, n_UC=${uniformSeedRates.length}; >= 2 seeds required)`;
      } else if (welch === null) {
        inferenceStatus = 'Zero variance across seeds';
      } else {
        inferenceStatus = `Welch df=${welch.df} (n_FT=${targetedSeedRates.length}, n_UC=${uniformSeedRates.length})`;
      }
    }

    return {
      evaluationDataset: selectedDataset,
      interventionCluster: selectedIntervention,
      evaluationCluster: evalCluster,
      baselineRate,
      targetedSeedRates,
      uniformSeedRates,
      targetedMean,
      targetedSd,
      uniformMean,
      uniformSd,
      absoluteDifference,
      cohensD,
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
 * Computes the 8x8 empirical transfer matrix M[k, j] = mean_seed(P(Solve(E_j) | C_k)) - P(Solve(E_j) | Base)
 * strictly scoped to a single evaluationDataset. Unprobed interventions or missing baselines remain null.
 */
export function computeEmpiricalTransferMatrix(
  run: EmpiricalRunV2,
  evaluationDataset?: string,
): (number | null)[][] {
  const availableDatasets = getAvailableEvaluationDatasets(run);
  const selectedDataset = evaluationDataset ?? availableDatasets[0] ?? '';

  const baselineByCluster = new Map<ClusterId, number>();
  for (const b of run.baselineEvaluations) {
    if (b.evaluationDataset.trim() === selectedDataset && b.trials > 0) {
      baselineByCluster.set(b.evaluationCluster, b.successes / b.trials);
    }
  }

  return CANONICAL_CLUSTER_IDS.map((interventionCluster) =>
    CANONICAL_CLUSTER_IDS.map((evaluationCluster) => {
      const baseRate = baselineByCluster.get(evaluationCluster);
      if (baseRate === undefined) return null;

      const matching = run.observations.filter(
        (o) =>
          o.policy === 'failure_targeted' &&
          o.evaluationDataset.trim() === selectedDataset &&
          o.interventionCluster === interventionCluster &&
          o.evaluationCluster === evaluationCluster,
      );
      if (matching.length === 0) return null;

      const seedRates = aggregateRatesBySeed(matching);
      const ftMean = mean(seedRates);
      if (ftMean === null) return null;

      return Number((ftMean - baseRate).toFixed(4));
    }),
  );
}
