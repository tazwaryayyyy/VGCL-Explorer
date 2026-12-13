import { ClusterId, SubtypeId } from '../types/vgcl';
import { CANONICAL_CLUSTER_IDS } from './clusters';
import { CANONICAL_SUBTYPE_IDS } from './subtypes';

/**
 * Authoritative compatibility mapping from VGCL_Pipeline targeted_generation.py
 * at tag phase0-experiment-freeze-v9 (commit f8e9bb1d5a2f0f1434f987de5dc9460d62099ece).
 */
export const CLUSTER_SUBTYPE_COMPATIBILITY: Record<ClusterId, readonly SubtypeId[]> = {
  FC_01_MICRO_CORRECTNESS: ['A', 'B', 'D', 'F'],
  FC_02_SCALE_DIVERGENCE: ['B', 'C', 'D'],
  FC_03_TERMINATION: ['C', 'E', 'F'],
  FC_04_BOUNDS_VIOLATION: ['A', 'D', 'E'],
  FC_05_RESOURCE_FAILURE: ['C', 'D', 'E'],
  FC_06_FORMAT_CONTRACT: ['A', 'F'],
  FC_07_STATE_INCONSISTENCY: ['B', 'E', 'F'],
  FC_08_UNKNOWN: ['A', 'B', 'C', 'D', 'E', 'F'],
};

export function getCompatibleSubtypesForCluster(clusterId: ClusterId): SubtypeId[] {
  const list = CLUSTER_SUBTYPE_COMPATIBILITY[clusterId];
  if (!list) {
    throw new Error(`Unsupported cluster ID: ${clusterId}`);
  }
  return [...list];
}

export function getCompatibleClustersForSubtype(subtypeId: SubtypeId): ClusterId[] {
  if (!CANONICAL_SUBTYPE_IDS.includes(subtypeId)) {
    throw new Error(`Unsupported subtype ID: ${subtypeId}`);
  }
  return CANONICAL_CLUSTER_IDS.filter((clusterId) =>
    CLUSTER_SUBTYPE_COMPATIBILITY[clusterId].includes(subtypeId),
  );
}

export function isSubtypeCompatibleWithCluster(
  subtypeId: SubtypeId,
  clusterId: ClusterId,
): boolean {
  const list = CLUSTER_SUBTYPE_COMPATIBILITY[clusterId];
  if (!list) return false;
  return list.includes(subtypeId);
}
