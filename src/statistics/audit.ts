import { evaluateEmpiricalBudgetCompliance } from '../imports/budgets';
import { ClusterId, EmpiricalRunV3, StatisticalTestStatus } from '../types/vgcl';
import {
  computeClusterStatistics,
  getAvailableEvaluationDatasets,
  getAvailableInterventionClusters,
  matchesPreregisteredSeedSchedule,
  PREREGISTERED_TRAINING_SEEDS,
} from './endpoints';

export interface RegisteredEndpointCoverage {
  name: string;
  registeredTier: 'PRIMARY' | 'SECONDARY';
  explorerStatus: 'Evaluated' | 'Partial (Descriptive)' | 'Not evaluated';
  note: string;
}

export interface StatisticalAuditReport {
  seedsPerArm: { targeted: number; uniform: number };
  observedTargetedSeeds: number[];
  observedUniformSeeds: number[];
  seedScheduleCompliant: boolean;
  budgetParityPassed: boolean;
  budgetParityIssues: string[];
  primaryStatisticalTestStatus: StatisticalTestStatus;
  primaryConfirmatory: boolean;
  datasets: string[];
  interventionsPresent: ClusterId[];
  registeredEndpoints: RegisteredEndpointCoverage[];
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

  const observedTargetedSeeds = Array.from(
    new Set(
      run.observations
        .filter(
          (o) =>
            o.policy === 'failure_targeted' &&
            (!activeDataset || o.evaluationDataset.trim() === activeDataset) &&
            (!activeIntervention || o.interventionCluster === activeIntervention),
        )
        .map((o) => o.trainingSeed),
    ),
  ).sort((a, b) => a - b);

  const observedUniformSeeds = Array.from(
    new Set(
      run.observations
        .filter(
          (o) =>
            o.policy === 'uniform_control' &&
            (!activeDataset || o.evaluationDataset.trim() === activeDataset),
        )
        .map((o) => o.trainingSeed),
    ),
  ).sort((a, b) => a - b);

  const seedScheduleCompliant =
    matchesPreregisteredSeedSchedule(observedTargetedSeeds) &&
    matchesPreregisteredSeedSchedule(observedUniformSeeds);

  const budgetCompliance = evaluateEmpiricalBudgetCompliance(
    run,
    activeIntervention ?? 'FC_01_MICRO_CORRECTNESS',
  );
  const budgetParityPassed = budgetCompliance.passed;
  const budgetParityIssues = budgetCompliance.issues;

  const clusterRows = computeClusterStatistics(run, activeDataset, activeIntervention);
  const primaryRow = clusterRows.find((r) => r.endpointTier === 'PRIMARY');
  const primaryStatisticalTestStatus: StatisticalTestStatus =
    primaryRow?.statisticalTestStatus ?? 'Missing observations';
  const primaryConfirmatory = primaryRow?.confirmatoryStatus === 'Confirmatory';

  let primaryExplorerStatus: RegisteredEndpointCoverage['explorerStatus'];
  let primaryNote: string;

  if (primaryStatisticalTestStatus === 'Missing observations') {
    primaryExplorerStatus = 'Not evaluated';
    primaryNote =
      'Not evaluated: no observations present for the active dataset and intervention cluster.';
  } else if (primaryStatisticalTestStatus === 'Zero variance') {
    primaryExplorerStatus = 'Partial (Descriptive)';
    primaryNote =
      'Descriptive only: zero variance across seeds renders Welch’s t-test undefined, so Confirmatory inference cannot be claimed even when seeds and budgets comply.';
  } else if (primaryStatisticalTestStatus === 'Insufficient sample size') {
    primaryExplorerStatus = 'Partial (Descriptive)';
    primaryNote =
      'Descriptive only: fewer than 2 seeds with valid trials in one or both arms; Welch’s t-test is not evaluable.';
  } else if (primaryConfirmatory) {
    primaryExplorerStatus = 'Evaluated';
    primaryNote =
      'Evaluated as Confirmatory (protocol-compliant confirmatory analysis: eligible for registered inference; outcome and statistical significance are reported separately) for the active intervention cluster under pre-registered seeds [42, 1337, 2026], verified Measured 7-axis + condition-level budget parity, and an evaluable Welch test.';
  } else {
    primaryExplorerStatus = 'Partial (Descriptive)';
    primaryNote = `Evaluated as Exploratory only: ${[
      !seedScheduleCompliant
        ? 'observed seeds do not match [42, 1337, 2026]'
        : null,
      !budgetParityPassed
        ? `measured identical-budget parity is not established (${budgetParityIssues.length} issue${budgetParityIssues.length === 1 ? '' : 's'})`
        : null,
    ]
      .filter(Boolean)
      .join('; ')}.`;
  }

  const registeredEndpoints: RegisteredEndpointCoverage[] = [
    {
      name: 'Cluster-specific Pass@1 improvement',
      registeredTier: 'PRIMARY',
      explorerStatus: primaryExplorerStatus,
      note: primaryNote,
    },
    {
      name: 'Overall Pass@1',
      registeredTier: 'SECONDARY',
      explorerStatus: 'Not evaluated',
      note: 'Requires overall benchmark Pass@1 series and SECONDARY-family Holm adjustment across all registered secondary endpoints.',
    },
    {
      name: 'Pass@10',
      registeredTier: 'SECONDARY',
      explorerStatus: 'Not evaluated',
      note: 'Not represented in vgcl.empirical.v3 per-cluster greedy Pass@1 observations.',
    },
    {
      name: 'Transfer Matrix Density',
      registeredTier: 'SECONDARY',
      explorerStatus: 'Not evaluated',
      note: 'Requires complete 8-intervention coverage and registered density threshold test.',
    },
    {
      name: 'Cross-Cluster Transfer',
      registeredTier: 'SECONDARY',
      explorerStatus: 'Partial (Descriptive)',
      note: 'Explorer reports the 7 off-target cluster Pass@1 rows and partial 8×8 M[k,j] matrix; off-target rows are Exploratory only and not the full registered SECONDARY endpoint family.',
    },
    {
      name: 'Difficulty-Stratified Improvement',
      registeredTier: 'SECONDARY',
      explorerStatus: 'Not evaluated',
      note: 'Per-difficulty evaluation strata are not present in vgcl.empirical.v3.',
    },
  ];

  const limitations: string[] = [
    'Scope limitation: VGCL Explorer currently performs primary cluster-level Pass@1 analysis and partial off-target cluster transfer breakdown—it is NOT a complete reproduction of all pre-registered SECONDARY endpoints (Overall Pass@1, Pass@10, Transfer Matrix Density, Cross-Cluster Transfer, Difficulty-Stratified Improvement).',
    `Active scope (${activeDataset ?? 'none'}, ${activeIntervention ?? 'none'}): FT seeds [${observedTargetedSeeds.join(', ') || 'none'}] vs UC seeds [${observedUniformSeeds.join(', ') || 'none'}] (pre-registered schedule is [${PREREGISTERED_TRAINING_SEEDS.join(', ')}]; 3-seed Welch tests cannot verify normality).`,
    "Primary standardized effect size is Cohen's d (pre-registered metric); Hedges' g is reported as a supplementary small-sample bias correction.",
    'Holm-Bonferroni adjustment in the table below applies separately to the PRIMARY targeted cluster row and the 7 OFF_TARGET_CLUSTER Pass@1 breakdown rows, rather than the unrepresented registered SECONDARY endpoint family.',
    'Baseline subtraction M[k,j] = mean_seed(p_ft(E_j | C_k)) - p_base(E_j) computes seed-averaged transfer strictly within a single evaluationDataset without pooling across benchmarks or folding baseline binomial uncertainty into single-arm intervals.',
  ];

  if (primaryStatisticalTestStatus === 'Zero variance') {
    limitations.push(
      'Primary endpoint test unevaluable: zero variance across seeds in both arms renders Welch’s t-test undefined; primary endpoint status is Descriptive only rather than Confirmatory.',
    );
  } else if (primaryStatisticalTestStatus === 'Insufficient sample size') {
    limitations.push(
      'Primary endpoint test unevaluable: fewer than 2 seeds with valid trials in one or both arms; primary endpoint status is Descriptive only.',
    );
  }

  if (!seedScheduleCompliant) {
    limitations.push(
      `Seed schedule non-compliance: observed seeds (FT=[${observedTargetedSeeds.join(', ')}], UC=[${observedUniformSeeds.join(', ')}]) do not match the pre-registered schedule [42, 1337, 2026]; Welch inference is downgraded to Exploratory.`,
    );
  }

  if (!budgetParityPassed) {
    limitations.push(
      `Budget parity non-compliance: measured identical-budget prerequisites are not verified (${budgetParityIssues.slice(0, 3).join('; ')}${budgetParityIssues.length > 3 ? `; +${budgetParityIssues.length - 3} more` : ''}); primary Welch inference is downgraded to Exploratory.`,
    );
  }

  if (interventionsPresent.length < 8) {
    limitations.push(
      `Only ${interventionsPresent.length} of 8 targeted intervention clusters present (${interventionsPresent.map((c) => c.slice(0, 5)).join(', ')}); cross-cluster intervention coverage is incomplete.`,
    );
  }

  return {
    seedsPerArm: {
      targeted: observedTargetedSeeds.length,
      uniform: observedUniformSeeds.length,
    },
    observedTargetedSeeds,
    observedUniformSeeds,
    seedScheduleCompliant,
    budgetParityPassed,
    budgetParityIssues,
    primaryStatisticalTestStatus,
    primaryConfirmatory,
    datasets,
    interventionsPresent,
    registeredEndpoints,
    limitations,
  };
}
