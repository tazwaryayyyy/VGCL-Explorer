import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import { PersistedAcceptedCounts, UniformSelectionTrace } from '../types/vgcl';

/**
 * Reproduces uniform_generation.py round-robin selection indexed by current
 * total persisted accepted count (rejections do not advance the accepted counter).
 */
export function selectUniformSubtype(
  persistedAccepted: PersistedAcceptedCounts,
): UniformSelectionTrace {
  const acceptedCountBefore = CANONICAL_SUBTYPE_IDS.reduce(
    (sum, s) => sum + persistedAccepted[s],
    0,
  );
  const roundRobinIndex = acceptedCountBefore % CANONICAL_SUBTYPE_IDS.length;
  const selectedSubtype = CANONICAL_SUBTYPE_IDS[roundRobinIndex];

  return {
    acceptedCountBefore,
    roundRobinIndex,
    selectedSubtype,
  };
}
