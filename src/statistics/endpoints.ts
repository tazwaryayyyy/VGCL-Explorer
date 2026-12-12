import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import {
  ClusterId,
  EmpiricalClusterStatisticalRow,
  EmpiricalRunV3,
  EndpointTier,
} from '../types/vgcl';
import {
  computeCohensD,
  computeHedgesG,
  holmBonferroniAdjust,
  mean,
  sampleStandardDeviation,
  welchTTest,
} from './effectSizes';

export function getAvailableEvaluationDatasets(run: EmpiricalRunV3): string[] {
  const set = new Set<string>();
  for (const b of run.baselineEvaluations) {
    set.add(b.evaluationDataset.trim());
  }
  for (const o of run.observations) {
    set.add(o.evaluationDataset.trim());
  }
  return Array.from(set);
}

export function getAvailableInterventionClusters(run: EmpiricalRunV3): ClusterId[] {
  const set = new Set<ClusterId>();
  for (const c of run.conditions) {
    if (c.policy === 'failure_targeted' && c.targetCluster !== null) {
      set.add(c.targetCluster);
    }
  }
  return CANONICAL_CLUSTER_IDS.filter((id) => set.has(id));
}

function aggregateRatesBySeed(
  observations: EmpiricalRunV3['observations'],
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
    .map(([, counts]) => counts.successes / counts.trials);
}

/**
 * Computes dataset- and intervention-scoped statistical comparison across all 8 evaluation clusters.
 * Never pools observations across distinct evaluationDatasets or distinct targeted interventions.
 * Holm-Bonferroni adjustment is applied within each EndpointTier (PRIMARY vs SECONDARY), matching upstream statistical_analysis.py.
 */
export function computeClusterStatistics(
  run: EmpiricalRunV3,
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

  const rawRows: EmpiricalClusterStatisticalRow[] = CANONICAL_CLUSTER_IDS.map((evalCluster) => {
    const endpointTier: EndpointTier =
      evalCluster === selectedIntervention ? 'PRIMARY' : 'SECONDARY';
    const rawBaseline = baselineByCluster.get(evalCluster);
    const baselineRate = rawBaseline !== undefined ? rawBaseline : null;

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

    const targetedMean = mean(targetedSeedRates);
    const targetedSd = sampleStandardDeviation(targetedSeedRates);
    const uniformMean = mean(uniformSeedRates);
    const uniformSd = sampleStandardDeviation(uniformSeedRates);
    const absoluteDifference =
      targetedMean !== null && uniformMean !== null
        ? targetedMean - uniformMean
        : null;

    const cohensD = computeCohensD(targetedSeedRates, uniformSeedRates);
    const hedgesG = computeHedgesG(targetedSeedRates, uniformSeedRates);
    const welch = welchTTest(targetedSeedRates, uniformSeedRates);

    let inferenceStatus = 'Missing observations for scope';
    if (targetedSeedRates.length > 0 || uniformSeedRates.length > 0) {
      if (targetedSeedRates.length < 2 || uniformSeedRates.length < 2) {
        inferenceStatus = `Descriptive only (n_FT=${targetedSeedRates.length}, n_UC=${uniformSeedRates.length}; >= 2 seeds required for Welch, 3 pre-registered)`;
      } else if (welch === null) {
        inferenceStatus = 'Zero variance across seeds';
      } else if (targetedSeedRates.length < 3 || uniformSeedRates.length < 3) {
        inferenceStatus = `Exploratory Welch df=${welch.df.toFixed(2)} (n_FT=${targetedSeedRates.length}, n_UC=${uniformSeedRates.length}; below 3-seed pre-registered minimum)`;
      } else {
        inferenceStatus = `Confirmatory Welch df=${welch.df.toFixed(2)} (n_FT=${targetedSeedRates.length}, n_UC=${uniformSeedRates.length})`;
      }
    }

    return {
      evaluationDataset: selectedDataset,
      interventionCluster: selectedIntervention,
      evaluationCluster: evalCluster,
      endpointTier,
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
      holmAdjustedPValue: null,
      inferenceStatus,
    };
  });

  // Apply Holm-Bonferroni multiplicity correction strictly within each endpoint tier (PRIMARY vs SECONDARY)
  for (const tier of ['PRIMARY', 'SECONDARY'] as const) {
    const tierIndices = rawRows
      .map((r, idx) => (r.endpointTier === tier ? idx : -1))
      .filter((idx) => idx >= 0);
    if (tierIndices.length === 0) continue;
    const adjusted = holmBonferroniAdjust(tierIndices.map((idx) => rawRows[idx].rawPValue));
    tierIndices.forEach((rowIdx, pos) => {
      rawRows[rowIdx].holmAdjustedPValue = adjusted[pos];
    });
  }

  return rawRows;
}

/**
 * Computes the 8x8 empirical transfer matrix M[k, j] = mean_seed(P(Solve(E_j) | C_k)) - P(Solve(E_j) | Base)
 * strictly scoped to a single evaluationDataset at full precision. Unprobed interventions or missing baselines remain null.
 */
export function computeEmpiricalTransferMatrix(
  run: EmpiricalRunV3,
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

      return ftMean - baseRate;
    }),
  );
}
