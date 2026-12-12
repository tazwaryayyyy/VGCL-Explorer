import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import { PersistedAcceptedCounts, UniformSelectionTrace } from '../types/vgcl';

/**
 * Reproduces uniform_generation.py::run_uniform_generation_pipeline (batch_size=1):
 * - Initializes invocation-local `accepted = 0` at the start of every pipeline run.
 * - Selects subtype via `SUBTYPES[accepted % 6]`, independent of pre-existing persisted
 *   SQLite counts; rejections, auxiliary fallback items, and infrastructure failures do
 *   not advance `accepted`.
 */
export function selectUniformSubtype(
  runAcceptedCountBefore: number,
  persistedAccepted: PersistedAcceptedCounts,
): UniformSelectionTrace {
  if (!Number.isInteger(runAcceptedCountBefore) || runAcceptedCountBefore < 0) {
    throw new Error(
      `runAcceptedCountBefore must be a non-negative integer, got ${runAcceptedCountBefore}`,
    );
  }
  const persistedAcceptedTotalBefore = CANONICAL_SUBTYPE_IDS.reduce(
    (sum, s) => sum + persistedAccepted[s],
    0,
  );
  const roundRobinIndex = runAcceptedCountBefore % CANONICAL_SUBTYPE_IDS.length;
  const selectedSubtype = CANONICAL_SUBTYPE_IDS[roundRobinIndex];

  return {
    runAcceptedCountBefore,
    persistedAcceptedTotalBefore,
    roundRobinIndex,
    selectedSubtype,
  };
}
