import { getCompatibleClustersForSubtype } from '../protocol/compatibility';
import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import { createSeededRng } from '../simulation/random';
import {
  CandidateAttemptOutcome,
  ClusterId,
  CurriculumPolicy,
  PersistedAcceptedCounts,
  ReplayBudgetMode,
  ReplayComparisonOutput,
  ReplayOutcomeTotalsBySubtype,
  ReplayStepRecord,
  SchedulerLocalState,
  SubtypeId,
} from '../types/vgcl';
import { selectTargetedSubtype } from './targeted';
import { selectUniformSubtype } from './uniform';

export function createEmptyAcceptedCounts(): PersistedAcceptedCounts {
  return { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
}

export function createFreshSchedulerState(): SchedulerLocalState {
  return {
    A: { attempts: 0, approved: 0 },
    B: { attempts: 0, approved: 0 },
    C: { attempts: 0, approved: 0 },
    D: { attempts: 0, approved: 0 },
    E: { attempts: 0, approved: 0 },
    F: { attempts: 0, approved: 0 },
  };
}

export function createEmptyOutcomeTotals(): ReplayOutcomeTotalsBySubtype {
  return {
    A: { rejected: 0, fallbackAccepted: 0 },
    B: { rejected: 0, fallbackAccepted: 0 },
    C: { rejected: 0, fallbackAccepted: 0 },
    D: { rejected: 0, fallbackAccepted: 0 },
    E: { rejected: 0, fallbackAccepted: 0 },
    F: { rejected: 0, fallbackAccepted: 0 },
  };
}

export function cloneAcceptedCounts(
  counts: PersistedAcceptedCounts,
): PersistedAcceptedCounts {
  return { ...counts };
}

export function cloneSchedulerState(
  state: SchedulerLocalState,
): SchedulerLocalState {
  const copy = createFreshSchedulerState();
  for (const s of CANONICAL_SUBTYPE_IDS) {
    copy[s] = { ...state[s] };
  }
  return copy;
}

export function cloneOutcomeTotals(
  totals: ReplayOutcomeTotalsBySubtype,
): ReplayOutcomeTotalsBySubtype {
  const copy = createEmptyOutcomeTotals();
  for (const s of CANONICAL_SUBTYPE_IDS) {
    copy[s] = { ...totals[s] };
  }
  return copy;
}

export interface AttemptOutcomeInput {
  outcome: CandidateAttemptOutcome;
  observedCluster: ClusterId | null;
}

export type OutcomeResolver = (args: {
  policy: CurriculumPolicy;
  stepIndex: number;
  selectedSubtype: SubtypeId;
  targetCluster: ClusterId | null;
  rng: () => number;
}) => AttemptOutcomeInput;

/**
 * Illustrative synthetic candidate-outcome sampler used solely for interactive replay
 * when no external Python trace is supplied.
 * - Structural deduplication (`rejected_dedup`) occurs in Zone 1 BEFORE remote probing
 *   and therefore NEVER receives an observed probe failure cluster.
 * - Cluster drift uses an independent second RNG draw so categorical selection is unbiased.
 */
export const defaultReplayOutcomeResolver: OutcomeResolver = ({
  selectedSubtype,
  targetCluster,
  rng,
}) => {
  const outcomeRoll = rng();

  let outcome: CandidateAttemptOutcome;
  if (outcomeRoll < 0.04) {
    outcome = 'infra_failure';
  } else if (outcomeRoll < 0.22) {
    outcome = 'rejected_verification';
  } else if (outcomeRoll < 0.44) {
    outcome = 'rejected_probe_passed';
  } else if (outcomeRoll < 0.52) {
    outcome = 'rejected_dedup';
  } else if (outcomeRoll < 0.58) {
    outcome = 'auxiliary_fallback';
  } else {
    outcome = 'primary_approved';
  }

  let observedCluster: ClusterId | null = null;
  if (outcome === 'primary_approved' || outcome === 'auxiliary_fallback') {
    const compatibleClusters = getCompatibleClustersForSubtype(selectedSubtype);
    const alignmentRoll = rng();
    if (
      targetCluster &&
      compatibleClusters.includes(targetCluster) &&
      alignmentRoll < 0.72
    ) {
      observedCluster = targetCluster;
    } else {
      // Independent draw for unbiased uniform selection over non-target compatible clusters
      const driftPool = targetCluster
        ? compatibleClusters.filter((c) => c !== targetCluster)
        : compatibleClusters;
      const pool = driftPool.length > 0 ? driftPool : compatibleClusters;
      const driftPickRoll = rng();
      observedCluster =
        pool[Math.min(pool.length - 1, Math.floor(driftPickRoll * pool.length))] ??
        'FC_08_UNKNOWN';
    }
  }

  return { outcome, observedCluster };
};

export function executePolicyReplay(args: {
  policy: CurriculumPolicy;
  targetCluster: ClusterId;
  budgetMode: ReplayBudgetMode;
  budgetTarget: number;
  seed: number;
  initialAcceptedCounts?: PersistedAcceptedCounts;
  outcomeResolver?: OutcomeResolver;
  maxSafetyIterations?: number;
}): ReplayStepRecord[] {
  const {
    policy,
    targetCluster,
    budgetMode,
    budgetTarget,
    seed,
    initialAcceptedCounts,
    outcomeResolver = defaultReplayOutcomeResolver,
    maxSafetyIterations = 500,
  } = args;

  const rng = createSeededRng(seed);
  const persistedAccepted = initialAcceptedCounts
    ? cloneAcceptedCounts(initialAcceptedCounts)
    : createEmptyAcceptedCounts();
  // Every fresh scheduler invocation initializes local attempts and approved counters to zero.
  const schedulerLocal = createFreshSchedulerState();
  const outcomeTotals = createEmptyOutcomeTotals();
  const steps: ReplayStepRecord[] = [];

  let cumulativeAttempts = 0;
  let cumulativePrimaryApprovals = 0;
  let cumulativeAuxiliary = 0;
  let cumulativeRejections = 0;
  let cumulativeInfraFailures = 0;

  while (steps.length < maxSafetyIterations) {
    if (budgetMode === 'candidate_attempts' && cumulativeAttempts >= budgetTarget) {
      break;
    }
    if (
      budgetMode === 'primary_approvals' &&
      cumulativePrimaryApprovals >= budgetTarget
    ) {
      break;
    }

    const stepIndex = steps.length + 1;
    const selectionDetail =
      policy === 'failure_targeted'
        ? selectTargetedSubtype(targetCluster, persistedAccepted, schedulerLocal, rng)
        : selectUniformSubtype(persistedAccepted);

    const selectedSubtype = selectionDetail.selectedSubtype;
    const { outcome, observedCluster } = outcomeResolver({
      policy,
      stepIndex,
      selectedSubtype,
      targetCluster: policy === 'failure_targeted' ? targetCluster : null,
      rng,
    });

    schedulerLocal[selectedSubtype].attempts += 1;
    cumulativeAttempts += 1;

    let advancesAcceptedCounter = false;
    if (outcome === 'primary_approved') {
      persistedAccepted[selectedSubtype] += 1;
      schedulerLocal[selectedSubtype].approved += 1;
      cumulativePrimaryApprovals += 1;
      advancesAcceptedCounter = true;
    } else if (outcome === 'auxiliary_fallback') {
      outcomeTotals[selectedSubtype].fallbackAccepted += 1;
      cumulativeAuxiliary += 1;
    } else if (outcome === 'infra_failure') {
      cumulativeInfraFailures += 1;
    } else {
      outcomeTotals[selectedSubtype].rejected += 1;
      cumulativeRejections += 1;
    }

    steps.push({
      stepIndex,
      policy,
      candidateId: `${policy === 'failure_targeted' ? 'FT' : 'UC'}-${String(stepIndex).padStart(4, '0')}`,
      selectedSubtype,
      targetCluster: policy === 'failure_targeted' ? targetCluster : null,
      outcome,
      observedCluster,
      advancesAcceptedCounter,
      selectionDetail,
      persistedAcceptedAfter: cloneAcceptedCounts(persistedAccepted),
      schedulerLocalAfter: cloneSchedulerState(schedulerLocal),
      outcomeTotalsAfter: cloneOutcomeTotals(outcomeTotals),
      cumulativeAttempts,
      cumulativePrimaryApprovals,
      cumulativeAuxiliary,
      cumulativeRejections,
      cumulativeInfraFailures,
    });
  }

  return steps;
}

export function runPolicyComparisonReplay(args: {
  targetCluster: ClusterId;
  budgetMode: ReplayBudgetMode;
  budgetTarget: number;
  seed: number;
  initialAcceptedCounts?: PersistedAcceptedCounts;
  outcomeResolver?: OutcomeResolver;
}): ReplayComparisonOutput {
  const initialAcceptedCounts = args.initialAcceptedCounts
    ? cloneAcceptedCounts(args.initialAcceptedCounts)
    : createEmptyAcceptedCounts();

  const targetedSteps = executePolicyReplay({
    policy: 'failure_targeted',
    targetCluster: args.targetCluster,
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed,
    initialAcceptedCounts,
    outcomeResolver: args.outcomeResolver,
  });

  const uniformSteps = executePolicyReplay({
    policy: 'uniform_control',
    targetCluster: args.targetCluster,
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed + 101,
    initialAcceptedCounts,
    outcomeResolver: args.outcomeResolver,
  });

  return {
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed,
    targetCluster: args.targetCluster,
    initialAcceptedCounts,
    targetedSteps,
    uniformSteps,
    note:
      args.budgetMode === 'candidate_attempts'
        ? 'Fixed candidate-attempt budget: both arms stop after identical attempt counts regardless of approval yield.'
        : 'Fixed primary-approved curriculum size (num_samples): each arm continues attempting generation until reaching target primary approvals.',
  };
}

export function exportReplayAsCsv(output: ReplayComparisonOutput): string {
  const header = [
    'policy',
    'step',
    'candidate_id',
    'target_cluster',
    'selected_subtype',
    'outcome',
    'observed_cluster',
    'advances_accepted_counter',
    'cumulative_attempts',
    'cumulative_primary_approvals',
    'cumulative_auxiliary',
    'cumulative_rejections',
    'cumulative_infra_failures',
  ].join(',');

  const rows = [...output.targetedSteps, ...output.uniformSteps].map((r) =>
    [
      r.policy,
      r.stepIndex,
      r.candidateId,
      r.targetCluster ?? '',
      r.selectedSubtype,
      r.outcome,
      r.observedCluster ?? '',
      r.advancesAcceptedCounter,
      r.cumulativeAttempts,
      r.cumulativePrimaryApprovals,
      r.cumulativeAuxiliary,
      r.cumulativeRejections,
      r.cumulativeInfraFailures,
    ].join(','),
  );

  return [header, ...rows].join('\n');
}
