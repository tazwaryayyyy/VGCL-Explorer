import { ClusterId, EmpiricalRunV3 } from '../types/vgcl';
import {
  getAvailableEvaluationDatasets,
  getAvailableInterventionClusters,
} from './endpoints';

export interface StatisticalAuditReport {
  seedsPerArm: { targeted: number; uniform: number };
  datasets: string[];
  interventionsPresent: ClusterId[];
  limitations: string[];
}

export function buildStatisticalAudit(
  run: EmpiricalRunV3,
  evaluationDataset?: string,
  interventionCluster?: ClusterId,
): StatisticalAuditReport {
  const datasets = getAvailableEvaluationDatasets(run);
  const interventionsPresent = getAvailableInterventionClusters(run);
  const activeIntervention = interventionCluster ?? interventionsPresent[0];
  const activeDataset = evaluationDataset ?? datasets[0];

  const ftSeeds = new Set(
    run.observations
      .filter(
        (o) =>
          o.policy === 'failure_targeted' &&
          (!activeDataset || o.evaluationDataset.trim() === activeDataset) &&
          (!activeIntervention || o.interventionCluster === activeIntervention),
      )
      .map((o) => o.trainingSeed),
  );
  const ucSeeds = new Set(
    run.observations
      .filter(
        (o) =>
          o.policy === 'uniform_control' &&
          (!activeDataset || o.evaluationDataset.trim() === activeDataset),
      )
      .map((o) => o.trainingSeed),
  );

  const limitations: string[] = [
    `Active scope (${activeDataset ?? 'none'}, ${activeIntervention ?? 'none'}): ${ftSeeds.size} Failure-Targeted seeds vs ${ucSeeds.size} Uniform Control seeds (pre-registered design specifies 3 seeds [42, 1337, 2026] per arm; small-n Welch tests have low statistical power).`,
    "Primary standardized effect size is Cohen's d (pre-registered metric); Hedges' g is reported as a supplementary small-sample bias correction.",
    'Holm-Bonferroni multiplicity adjustment is scoped separately within Endpoint Tiers: PRIMARY (the targeted intervention cluster) vs SECONDARY (the 7 non-targeted clusters), matching statistical_analysis.py.',
    'Baseline subtraction M[k,j] = mean_seed(p_ft(E_j | C_k)) - p_base(E_j) computes seed-averaged transfer strictly within a single evaluationDataset without pooling across benchmarks or folding baseline binomial uncertainty into single-arm intervals.',
  ];

  if (interventionsPresent.length < 8) {
    limitations.push(
      `Only ${interventionsPresent.length} of 8 targeted intervention clusters present (${interventionsPresent.map((c) => c.slice(0, 5)).join(', ')}); confirmatory PRIMARY/SECONDARY endpoint evaluation across all 8 clusters is incomplete.`,
    );
  }

  if (ftSeeds.size < 3 || ucSeeds.size < 3) {
    limitations.push(
      'Fewer than 3 training seeds detected in the active comparison scope; inference is marked exploratory rather than confirmatory.',
    );
  }

  return {
    seedsPerArm: { targeted: ftSeeds.size, uniform: ucSeeds.size },
    datasets,
    interventionsPresent,
    limitations,
  };
}
