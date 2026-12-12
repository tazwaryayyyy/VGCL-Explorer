import { getCompatibleClustersForSubtype } from '../protocol/compatibility';
import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import { createSeededRng } from '../simulation/random';
import {
  AttemptOutcomeInput,
  ClusterId,
  CurriculumPolicy,
  PersistedAcceptedCounts,
  ReplayArmExecution,
  ReplayBudgetMode,
  ReplayComparisonOutput,
  ReplayOutcomeTotalsBySubtype,
  ReplayStepRecord,
  SchedulerLocalState,
  SubtypeId,
} from '../types/vgcl';
import { selectTargetedSubtype } from './targeted';
import { selectUniformSubtype } from './uniform';

export const SYNTHETIC_OUTCOME_PROBABILITIES = {
  infra_failure: 0.04,
  rejected_verification: 0.18,
  rejected_probe_passed: 0.22,
  rejected_dedup: 0.08,
  auxiliary_fallback: 0.06,
  primary_approved: 0.42,
} as const;

export const SYNTHETIC_TARGET_ALIGNMENT_PROBABILITY = 0.72;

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

export type OutcomeResolver = (args: {
  policy: CurriculumPolicy;
  stepIndex: number;
  selectedSubtype: SubtypeId;
  targetCluster: ClusterId | null;
  rng: () => number;
}) => AttemptOutcomeInput;

function validateOutcomeForStageAndPolicy(
  policy: CurriculumPolicy,
  targetCluster: ClusterId,
  result: AttemptOutcomeInput,
): void {
  if (
    result.outcome === 'infra_failure' ||
    result.outcome === 'rejected_verification' ||
    result.outcome === 'rejected_dedup' ||
    result.outcome === 'rejected_probe_passed'
  ) {
    const obsCluster: string | null = result.observedCluster;
    if (obsCluster !== null) {
      throw new Error(
        `Invalid replay outcome: "${result.outcome}" cannot carry observedCluster "${obsCluster}".`,
      );
    }
    return;
  }

  if (result.outcome === 'primary_approved') {
    const obsCluster: ClusterId | null = result.observedCluster;
    if (obsCluster === null) {
      throw new Error(
        'Invalid replay outcome: "primary_approved" requires a non-null observedCluster.',
      );
    }
    if (policy === 'failure_targeted' && obsCluster !== targetCluster) {
      throw new Error(
        `Invalid targeted primary approval: observedCluster (${obsCluster}) does not match targetCluster (${targetCluster}); upstream routes mismatched probes to auxiliary_fallback.`,
      );
    }
  }
}

/**
 * Illustrative synthetic candidate-outcome sampler used solely for interactive replay
 * when no external Python trace is supplied.
 * - Pre-probe / passing outcomes (`infra_failure`, `rejected_verification`, `rejected_dedup`,
 *   `rejected_probe_passed`) never receive an observed failure cluster.
 * - For `failure_targeted`, candidates whose synthetic probe drifts to a non-target cluster
 *   are routed to `auxiliary_fallback` (matching upstream UNVERIFIED / AUXILIARY_NON_PRIMARY),
 *   never `primary_approved`.
 */
export const defaultReplayOutcomeResolver: OutcomeResolver = ({
  policy,
  selectedSubtype,
  targetCluster,
  rng,
}) => {
  const outcomeRoll = rng();
  const c1 = SYNTHETIC_OUTCOME_PROBABILITIES.infra_failure;
  const c2 = c1 + SYNTHETIC_OUTCOME_PROBABILITIES.rejected_verification;
  const c3 = c2 + SYNTHETIC_OUTCOME_PROBABILITIES.rejected_probe_passed;
  const c4 = c3 + SYNTHETIC_OUTCOME_PROBABILITIES.rejected_dedup;
  const c5 = c4 + SYNTHETIC_OUTCOME_PROBABILITIES.auxiliary_fallback;

  if (outcomeRoll < c1) {
    return { outcome: 'infra_failure', observedCluster: null };
  }
  if (outcomeRoll < c2) {
    return { outcome: 'rejected_verification', observedCluster: null };
  }
  if (outcomeRoll < c3) {
    return { outcome: 'rejected_probe_passed', observedCluster: null };
  }
  if (outcomeRoll < c4) {
    return { outcome: 'rejected_dedup', observedCluster: null };
  }

  const compatibleClusters = getCompatibleClustersForSubtype(selectedSubtype);

  if (outcomeRoll < c5) {
    const pickRoll = rng();
    const picked =
      compatibleClusters[
        Math.min(
          compatibleClusters.length - 1,
          Math.floor(pickRoll * compatibleClusters.length),
        )
      ] ?? 'FC_08_UNKNOWN';
    return { outcome: 'auxiliary_fallback', observedCluster: picked };
  }

  if (policy === 'failure_targeted' && targetCluster) {
    const alignmentRoll = rng();
    if (
      compatibleClusters.includes(targetCluster) &&
      alignmentRoll < SYNTHETIC_TARGET_ALIGNMENT_PROBABILITY
    ) {
      return { outcome: 'primary_approved', observedCluster: targetCluster };
    }
    const driftPool = compatibleClusters.filter((c) => c !== targetCluster);
    const pool = driftPool.length > 0 ? driftPool : compatibleClusters;
    const driftPickRoll = rng();
    const drifted =
      pool[Math.min(pool.length - 1, Math.floor(driftPickRoll * pool.length))] ??
      'FC_08_UNKNOWN';
    return { outcome: 'auxiliary_fallback', observedCluster: drifted };
  }

  const uniformPickRoll = rng();
  const observedCluster =
    compatibleClusters[
      Math.min(
        compatibleClusters.length - 1,
        Math.floor(uniformPickRoll * compatibleClusters.length),
      )
    ] ?? 'FC_08_UNKNOWN';
  return { outcome: 'primary_approved', observedCluster };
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
}): ReplayArmExecution {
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

  // Separate scheduler RNG stream from synthetic outcome RNG stream so
  // outcome generation never perturbs scheduler weighted-choice draws.
  const schedulerRng = createSeededRng(seed);
  const outcomeRng = createSeededRng((seed ^ 0x9e3779b9) >>> 0);

  const persistedAccepted = initialAcceptedCounts
    ? cloneAcceptedCounts(initialAcceptedCounts)
    : createEmptyAcceptedCounts();
  // Every fresh scheduler invocation initializes local attempts/approved and run-local accepted count to zero.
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
        ? selectTargetedSubtype(
            targetCluster,
            persistedAccepted,
            schedulerLocal,
            schedulerRng,
          )
        : selectUniformSubtype(cumulativePrimaryApprovals, persistedAccepted);

    const selectedSubtype = selectionDetail.selectedSubtype;
    const resolvedOutcome = outcomeResolver({
      policy,
      stepIndex,
      selectedSubtype,
      targetCluster: policy === 'failure_targeted' ? targetCluster : null,
      rng: outcomeRng,
    });

    validateOutcomeForStageAndPolicy(policy, targetCluster, resolvedOutcome);

    schedulerLocal[selectedSubtype].attempts += 1;
    cumulativeAttempts += 1;

    let advancesAcceptedCounter = false;
    if (resolvedOutcome.outcome === 'primary_approved') {
      persistedAccepted[selectedSubtype] += 1;
      schedulerLocal[selectedSubtype].approved += 1;
      cumulativePrimaryApprovals += 1;
      advancesAcceptedCounter = true;
    } else if (resolvedOutcome.outcome === 'auxiliary_fallback') {
      outcomeTotals[selectedSubtype].fallbackAccepted += 1;
      cumulativeAuxiliary += 1;
    } else if (resolvedOutcome.outcome === 'infra_failure') {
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
      ...resolvedOutcome,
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

  const targetReached =
    budgetMode === 'candidate_attempts'
      ? cumulativeAttempts >= budgetTarget
      : cumulativePrimaryApprovals >= budgetTarget;

  return {
    steps,
    targetReached,
    stopReason: targetReached ? 'budget_reached' : 'safety_limit_reached',
    completedAttempts: cumulativeAttempts,
    completedPrimaryApprovals: cumulativePrimaryApprovals,
  };
}

export function runPolicyComparisonReplay(args: {
  targetCluster: ClusterId;
  budgetMode: ReplayBudgetMode;
  budgetTarget: number;
  seed: number;
  initialAcceptedCounts?: PersistedAcceptedCounts;
  outcomeResolver?: OutcomeResolver;
  maxSafetyIterations?: number;
}): ReplayComparisonOutput {
  const initialAcceptedCounts = args.initialAcceptedCounts
    ? cloneAcceptedCounts(args.initialAcceptedCounts)
    : createEmptyAcceptedCounts();

  const targeted = executePolicyReplay({
    policy: 'failure_targeted',
    targetCluster: args.targetCluster,
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed,
    initialAcceptedCounts,
    outcomeResolver: args.outcomeResolver,
    maxSafetyIterations: args.maxSafetyIterations,
  });

  const uniform = executePolicyReplay({
    policy: 'uniform_control',
    targetCluster: args.targetCluster,
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed + 101,
    initialAcceptedCounts,
    outcomeResolver: args.outcomeResolver,
    maxSafetyIterations: args.maxSafetyIterations,
  });

  return {
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed,
    targetCluster: args.targetCluster,
    initialAcceptedCounts,
    targeted,
    uniform,
    targetedSteps: targeted.steps,
    uniformSteps: uniform.steps,
    syntheticOutcomeModelUsed: args.outcomeResolver === undefined,
    note:
      args.budgetMode === 'candidate_attempts'
        ? 'Fixed candidate-attempt budget (batch_size = 1): both arms stop after identical attempt counts regardless of approval yield.'
        : 'Fixed primary-approved curriculum size (num_samples, batch_size = 1): each arm continues attempting generation until reaching target primary approvals or safety cap.',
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
