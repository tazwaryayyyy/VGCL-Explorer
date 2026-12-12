import { getCompatibleSubtypesForCluster } from '../protocol/compatibility';
import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import {
  ClusterId,
  PersistedAcceptedCounts,
  SchedulerLocalState,
  SubtypeId,
  TargetedSelectionTrace,
} from '../types/vgcl';

/**
 * Reproduces upstream targeted_generation.py::SubtypeScheduler.select:
 * - Persisted accepted counts determine the least-represented subtype stratum.
 * - Fresh scheduler-local counters (initialized to 0 per invocation) determine
 *   never-attempted priority and unrounded approval rate r_s = approved / attempts.
 * - Weighted selection uses unrounded w_s = 1.0 + 0.5 * r_s and strict `<` cumulative
 *   threshold matching CPython bisect/random.choices semantics.
 */
export function selectTargetedSubtype(
  targetCluster: ClusterId,
  persistedAccepted: PersistedAcceptedCounts,
  schedulerLocal: SchedulerLocalState,
  schedulerRng: () => number,
): TargetedSelectionTrace {
  const compatibleSubtypes = getCompatibleSubtypesForCluster(targetCluster);
  if (compatibleSubtypes.length === 0) {
    throw new Error(`No compatible subtypes configured for ${targetCluster}`);
  }

  const minAcceptedCountOverall = Math.min(
    ...CANONICAL_SUBTYPE_IDS.map((s) => persistedAccepted[s]),
  );

  const leastAcceptedStratum = CANONICAL_SUBTYPE_IDS.filter(
    (s) => persistedAccepted[s] === minAcceptedCountOverall,
  );

  const stratumIntersection = leastAcceptedStratum.filter((s) =>
    compatibleSubtypes.includes(s),
  );

  const usedFullCompatibleFallback = stratumIntersection.length === 0;
  const eligiblePool = usedFullCompatibleFallback
    ? compatibleSubtypes
    : stratumIntersection;

  // Scheduler-local check: never attempted during the current invocation
  const neverAttemptedEligible = eligiblePool.filter(
    (s) => schedulerLocal[s].attempts === 0,
  );

  const approvalRatesBySubtype: Partial<Record<SubtypeId, number>> = {};
  const weightsBySubtype: Partial<Record<SubtypeId, number>> = {};

  for (const s of eligiblePool) {
    const localStats = schedulerLocal[s];
    const rate =
      localStats.attempts > 0 ? localStats.approved / localStats.attempts : 0;
    approvalRatesBySubtype[s] = rate;
    weightsBySubtype[s] = 1.0 + 0.5 * rate;
  }

  let selectedSubtype: SubtypeId;
  let randomDraw: number | null = null;
  const prioritizedNeverAttempted = neverAttemptedEligible.length > 0;

  if (prioritizedNeverAttempted) {
    selectedSubtype = neverAttemptedEligible[0];
  } else {
    const totalWeight = eligiblePool.reduce(
      (sum, s) => sum + (weightsBySubtype[s] ?? 1.0),
      0,
    );
    randomDraw = schedulerRng();
    const threshold = randomDraw * totalWeight;
    let cumulative = 0;
    selectedSubtype = eligiblePool[eligiblePool.length - 1];
    for (const s of eligiblePool) {
      cumulative += weightsBySubtype[s] ?? 1.0;
      if (threshold < cumulative) {
        selectedSubtype = s;
        break;
      }
    }
  }

  return {
    targetCluster,
    compatibleSubtypes,
    minAcceptedCountOverall,
    leastAcceptedStratum,
    stratumIntersection,
    usedFullCompatibleFallback,
    eligiblePool,
    neverAttemptedEligible,
    prioritizedNeverAttempted,
    weightsBySubtype,
    approvalRatesBySubtype,
    selectedSubtype,
    randomDraw,
  };
}
