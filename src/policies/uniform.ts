import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import { LedgerState, UniformSelectionTrace } from '../types/vgcl';

/**
 * Reproduces uniform_generation.py round-robin selection indexed by current
 * total accepted count (rejected candidates do not advance the accepted counter).
 */
export function selectUniformSubtype(ledger: LedgerState): UniformSelectionTrace {
  const acceptedCountBefore = CANONICAL_SUBTYPE_IDS.reduce(
    (sum, s) => sum + ledger[s].accepted,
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
