import { getCompatibleSubtypesForCluster } from '../protocol/compatibility';
import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import {
  ClusterId,
  LedgerState,
  SubtypeId,
  TargetedSelectionTrace,
} from '../types/vgcl';

/**
 * Reproduces the upstream targeted subtype scheduler from targeted_generation.py:
 * 1. Find minimum accepted count across all subtypes and collect the least-represented stratum.
 * 2. Intersect that stratum with compatible subtypes for targetCluster.
 * 3. If empty, fall back to the full compatible subtype set for targetCluster.
 * 4. Prioritize any eligible subtype never attempted in the current run.
 * 5. Otherwise sample with weights w_s = 1 + 0.5 * r_s, where r_s is observed approval rate.
 */
export function selectTargetedSubtype(
  targetCluster: ClusterId,
  ledger: LedgerState,
  rng: () => number,
): TargetedSelectionTrace {
  const compatibleSubtypes = getCompatibleSubtypesForCluster(targetCluster);
  if (compatibleSubtypes.length === 0) {
    throw new Error(`No compatible subtypes configured for ${targetCluster}`);
  }

  const minAcceptedCountOverall = Math.min(
    ...CANONICAL_SUBTYPE_IDS.map((s) => ledger[s].accepted),
  );

  const leastAcceptedStratum = CANONICAL_SUBTYPE_IDS.filter(
    (s) => ledger[s].accepted === minAcceptedCountOverall,
  );

  const stratumIntersection = leastAcceptedStratum.filter((s) =>
    compatibleSubtypes.includes(s),
  );

  const usedFullCompatibleFallback = stratumIntersection.length === 0;
  const eligiblePool = usedFullCompatibleFallback
    ? compatibleSubtypes
    : stratumIntersection;

  const neverAttemptedEligible = eligiblePool.filter(
    (s) => ledger[s].attempts === 0,
  );

  const approvalRatesBySubtype: Partial<Record<SubtypeId, number>> = {};
  const weightsBySubtype: Partial<Record<SubtypeId, number>> = {};

  for (const s of eligiblePool) {
    const stats = ledger[s];
    const rate = stats.attempts > 0 ? stats.accepted / stats.attempts : 0;
    approvalRatesBySubtype[s] = Number(rate.toFixed(4));
    weightsBySubtype[s] = Number((1 + 0.5 * rate).toFixed(4));
  }

  let selectedSubtype: SubtypeId;
  let randomDraw: number | null = null;
  const prioritizedNeverAttempted = neverAttemptedEligible.length > 0;

  if (prioritizedNeverAttempted) {
    selectedSubtype = neverAttemptedEligible[0];
  } else {
    const totalWeight = eligiblePool.reduce(
      (sum, s) => sum + (weightsBySubtype[s] ?? 1),
      0,
    );
    randomDraw = rng();
    const threshold = randomDraw * totalWeight;
    let cumulative = 0;
    selectedSubtype = eligiblePool[eligiblePool.length - 1];
    for (const s of eligiblePool) {
      cumulative += weightsBySubtype[s] ?? 1;
      if (threshold <= cumulative) {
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
