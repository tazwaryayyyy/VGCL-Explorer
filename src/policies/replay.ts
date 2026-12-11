import { getCompatibleClustersForSubtype } from '../protocol/compatibility';
import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import { createSeededRng } from '../simulation/random';
import {
  CandidateAttemptOutcome,
  ClusterId,
  CurriculumPolicy,
  LedgerState,
  ReplayBudgetMode,
  ReplayComparisonOutput,
  ReplayStepRecord,
  SubtypeId,
} from '../types/vgcl';
import { selectTargetedSubtype } from './targeted';
import { selectUniformSubtype } from './uniform';

export function createEmptyLedger(): LedgerState {
  return {
    A: { attempts: 0, accepted: 0, rejected: 0, fallbackAccepted: 0 },
    B: { attempts: 0, accepted: 0, rejected: 0, fallbackAccepted: 0 },
    C: { attempts: 0, accepted: 0, rejected: 0, fallbackAccepted: 0 },
    D: { attempts: 0, accepted: 0, rejected: 0, fallbackAccepted: 0 },
    E: { attempts: 0, accepted: 0, rejected: 0, fallbackAccepted: 0 },
    F: { attempts: 0, accepted: 0, rejected: 0, fallbackAccepted: 0 },
  };
}

export function cloneLedger(ledger: LedgerState): LedgerState {
  const copy = createEmptyLedger();
  for (const s of CANONICAL_SUBTYPE_IDS) {
    copy[s] = { ...ledger[s] };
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
 * when no external Python trace is supplied. Does not claim measured upstream pass rates.
 */
export const defaultReplayOutcomeResolver: OutcomeResolver = ({
  selectedSubtype,
  targetCluster,
  rng,
}) => {
  const roll = rng();
  const clusterRoll = rng();

  let outcome: CandidateAttemptOutcome;
  if (roll < 0.04) {
    outcome = 'infra_failure';
  } else if (roll < 0.22) {
    outcome = 'rejected_verification';
  } else if (roll < 0.44) {
    outcome = 'rejected_probe_passed';
  } else if (roll < 0.52) {
    outcome = 'rejected_dedup';
  } else if (roll < 0.58) {
    outcome = 'auxiliary_fallback';
  } else {
    outcome = 'primary_approved';
  }

  let observedCluster: ClusterId | null = null;
  if (
    outcome === 'primary_approved' ||
    outcome === 'auxiliary_fallback' ||
    outcome === 'rejected_dedup'
  ) {
    const compatibleClusters = getCompatibleClustersForSubtype(selectedSubtype);
    if (targetCluster && compatibleClusters.includes(targetCluster) && clusterRoll < 0.72) {
      observedCluster = targetCluster;
    } else {
      observedCluster =
        compatibleClusters[Math.floor(clusterRoll * compatibleClusters.length)] ??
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
  initialLedger?: LedgerState;
  outcomeResolver?: OutcomeResolver;
  maxSafetyIterations?: number;
}): ReplayStepRecord[] {
  const {
    policy,
    targetCluster,
    budgetMode,
    budgetTarget,
    seed,
    initialLedger,
    outcomeResolver = defaultReplayOutcomeResolver,
    maxSafetyIterations = 500,
  } = args;

  const rng = createSeededRng(seed);
  const ledger = initialLedger ? cloneLedger(initialLedger) : createEmptyLedger();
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
        ? selectTargetedSubtype(targetCluster, ledger, rng)
        : selectUniformSubtype(ledger);

    const selectedSubtype = selectionDetail.selectedSubtype;
    const { outcome, observedCluster } = outcomeResolver({
      policy,
      stepIndex,
      selectedSubtype,
      targetCluster: policy === 'failure_targeted' ? targetCluster : null,
      rng,
    });

    ledger[selectedSubtype].attempts += 1;
    cumulativeAttempts += 1;

    let advancesAcceptedCounter = false;
    if (outcome === 'primary_approved') {
      ledger[selectedSubtype].accepted += 1;
      cumulativePrimaryApprovals += 1;
      advancesAcceptedCounter = true;
    } else if (outcome === 'auxiliary_fallback') {
      // Fallback-generated candidates are excluded from primary accepted count
      ledger[selectedSubtype].fallbackAccepted += 1;
      cumulativeAuxiliary += 1;
    } else if (outcome === 'infra_failure') {
      // Infrastructure failures are distinct from rejected candidates
      cumulativeInfraFailures += 1;
    } else {
      ledger[selectedSubtype].rejected += 1;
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
      ledgerAfter: cloneLedger(ledger),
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
  initialLedger?: LedgerState;
  outcomeResolver?: OutcomeResolver;
}): ReplayComparisonOutput {
  const initialLedger = args.initialLedger
    ? cloneLedger(args.initialLedger)
    : createEmptyLedger();

  const targetedSteps = executePolicyReplay({
    policy: 'failure_targeted',
    targetCluster: args.targetCluster,
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed,
    initialLedger,
    outcomeResolver: args.outcomeResolver,
  });

  const uniformSteps = executePolicyReplay({
    policy: 'uniform_control',
    targetCluster: args.targetCluster,
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed + 101,
    initialLedger,
    outcomeResolver: args.outcomeResolver,
  });

  return {
    budgetMode: args.budgetMode,
    budgetTarget: args.budgetTarget,
    seed: args.seed,
    targetCluster: args.targetCluster,
    initialLedger,
    targetedSteps,
    uniformSteps,
    note:
      args.budgetMode === 'candidate_attempts'
        ? 'Fixed candidate-attempt budget: both arms terminate after identical attempt counts regardless of approval yield.'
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
