import { evaluateEmpiricalBudgetCompliance } from '../imports/budgets';
import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import {
  ClusterId,
  ConfirmatoryExperimentStatus,
  EmpiricalClusterStatisticalRow,
  EmpiricalRunV3,
  EndpointTier,
  StatisticalTestStatus,
} from '../types/vgcl';
import {
  computeCohensD,
  computeHedgesG,
  holmBonferroniAdjust,
  mean,
  sampleStandardDeviation,
  welchTTest,
} from './effectSizes';

export const PREREGISTERED_TRAINING_SEEDS = [42, 1337, 2026] as const;

export function matchesPreregisteredSeedSchedule(seeds: readonly number[]): boolean {
  const uniqueSorted = Array.from(new Set(seeds)).sort((a, b) => a - b);
  return (
    uniqueSorted.length === PREREGISTERED_TRAINING_SEEDS.length &&
    PREREGISTERED_TRAINING_SEEDS.every((expected, idx) => uniqueSorted[idx] === expected)
  );
}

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

function aggregateSeedsAndRates(
  observations: EmpiricalRunV3['observations'],
): { seeds: number[]; rates: number[] } {
  const bySeed = new Map<number, { successes: number; trials: number }>();
  for (const o of observations) {
    const curr = bySeed.get(o.trainingSeed) ?? { successes: 0, trials: 0 };
    curr.successes += o.successes;
    curr.trials += o.trials;
    bySeed.set(o.trainingSeed, curr);
  }
  const sortedEntries = Array.from(bySeed.entries())
    .sort(([a], [b]) => a - b)
    .filter(([, counts]) => counts.trials > 0);
  return {
    seeds: sortedEntries.map(([seed]) => seed),
    rates: sortedEntries.map(([, counts]) => counts.successes / counts.trials),
  };
}

/**
 * Computes dataset- and intervention-scoped Pass@1 comparison across all 8 evaluation clusters.
 * Never pools observations across distinct evaluationDatasets or distinct targeted interventions.
 * Separates statistical test evaluation (Welch t, Cohen d, Hedges g) from protocol Confirmatory status:
 * ONLY the PRIMARY targeted cluster row can be Confirmatory, and ONLY when BOTH the pre-registered seed
 * schedule [42, 1337, 2026] AND measured identical-budget parity across conditions and stageBudgets hold.
 * All 7 OFF_TARGET_CLUSTER rows remain Exploratory regardless of seed/budget compliance.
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

  const budgetCompliance = evaluateEmpiricalBudgetCompliance(run, selectedIntervention);
  const budgetParityPassed = budgetCompliance.passed;

  const baselineByCluster = new Map<ClusterId, number>();
  for (const b of run.baselineEvaluations) {
    if (b.evaluationDataset.trim() === selectedDataset && b.trials > 0) {
      baselineByCluster.set(b.evaluationCluster, b.successes / b.trials);
    }
  }

  const rawRows: EmpiricalClusterStatisticalRow[] = CANONICAL_CLUSTER_IDS.map((evalCluster) => {
    const endpointTier: EndpointTier =
      evalCluster === selectedIntervention ? 'PRIMARY' : 'OFF_TARGET_CLUSTER';
    const rawBaseline = baselineByCluster.get(evalCluster);
    const baselineRate = rawBaseline !== undefined ? rawBaseline : null;

    const targeted = aggregateSeedsAndRates(
      run.observations.filter(
        (o) =>
          o.policy === 'failure_targeted' &&
          o.evaluationDataset.trim() === selectedDataset &&
          o.interventionCluster === selectedIntervention &&
          o.evaluationCluster === evalCluster,
      ),
    );

    const uniform = aggregateSeedsAndRates(
      run.observations.filter(
        (o) =>
          o.policy === 'uniform_control' &&
          o.evaluationDataset.trim() === selectedDataset &&
          o.evaluationCluster === evalCluster,
      ),
    );

    const targetedSeeds = targeted.seeds;
    const uniformSeeds = uniform.seeds;
    const targetedSeedRates = targeted.rates;
    const uniformSeedRates = uniform.rates;
    const seedScheduleCompliant =
      matchesPreregisteredSeedSchedule(targetedSeeds) &&
      matchesPreregisteredSeedSchedule(uniformSeeds);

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

    let statisticalTestStatus: StatisticalTestStatus = 'Missing observations';
    let confirmatoryStatus: ConfirmatoryExperimentStatus = 'Missing observations';
    let inferenceStatus = 'Missing observations for scope';

    if (targetedSeedRates.length > 0 || uniformSeedRates.length > 0) {
      if (targetedSeedRates.length < 2 || uniformSeedRates.length < 2) {
        statisticalTestStatus = 'Insufficient sample size';
        confirmatoryStatus = 'Descriptive only';
        inferenceStatus = `Descriptive only (n_FT=${targetedSeedRates.length}, n_UC=${uniformSeedRates.length}; >= 2 seeds required for Welch, pre-registered [42, 1337, 2026])`;
      } else if (welch === null) {
        statisticalTestStatus = 'Zero variance';
        confirmatoryStatus = 'Descriptive only';
        inferenceStatus = 'Zero variance across seeds (Welch test undefined)';
      } else {
        statisticalTestStatus = 'Welch evaluated';

        const complianceCaveats: string[] = [];
        if (targetedSeedRates.length < 3 || uniformSeedRates.length < 3) {
          complianceCaveats.push(
            `n_FT=${targetedSeedRates.length}, n_UC=${uniformSeedRates.length}; below pre-registered [42, 1337, 2026] schedule`,
          );
        } else if (!seedScheduleCompliant) {
          complianceCaveats.push(
            `unregistered seed schedule FT=[${targetedSeeds.join(',')}], UC=[${uniformSeeds.join(',')}]; expected [42, 1337, 2026]`,
          );
        }
        if (!budgetParityPassed) {
          complianceCaveats.push(
            `measured budget parity not verified (${budgetCompliance.issues.length} issue${budgetCompliance.issues.length === 1 ? '' : 's'})`,
          );
        }

        if (endpointTier !== 'PRIMARY') {
          confirmatoryStatus = 'Exploratory (non-confirmatory)';
          inferenceStatus =
            complianceCaveats.length === 0
              ? `Exploratory Welch df=${welch.df.toFixed(2)} (off-target cluster breakdown; not a registered endpoint)`
              : `Exploratory Welch df=${welch.df.toFixed(2)} (off-target cluster breakdown; not a registered endpoint; ${complianceCaveats.join('; ')})`;
        } else if (complianceCaveats.length > 0) {
          confirmatoryStatus = 'Exploratory (non-confirmatory)';
          inferenceStatus = `Exploratory Welch df=${welch.df.toFixed(2)} (${complianceCaveats.join('; ')})`;
        } else {
          confirmatoryStatus = 'Confirmatory';
          inferenceStatus = `Confirmatory Welch df=${welch.df.toFixed(2)} (protocol-compliant confirmatory analysis: eligible for registered inference; outcome and statistical significance reported separately; seeds [42, 1337, 2026], measured budget parity verified)`;
        }
      }
    }

    return {
      evaluationDataset: selectedDataset,
      interventionCluster: selectedIntervention,
      evaluationCluster: evalCluster,
      endpointTier,
      baselineRate,
      targetedSeeds,
      uniformSeeds,
      seedScheduleCompliant,
      budgetParityPassed,
      statisticalTestStatus,
      confirmatoryStatus,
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

  // Apply Holm-Bonferroni multiplicity correction within PRIMARY and OFF_TARGET_CLUSTER groupings
  for (const tier of ['PRIMARY', 'OFF_TARGET_CLUSTER'] as const) {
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

      const { rates: seedRates } = aggregateSeedsAndRates(matching);
      const ftMean = mean(seedRates);
      if (ftMean === null) return null;

      return ftMean - baseRate;
    }),
  );
}
