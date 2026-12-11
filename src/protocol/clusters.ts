import { ClusterId, ClusterSpec } from '../types/vgcl';
import { PROTOCOL_SNAPSHOT } from './provenance';

const COMMIT = PROTOCOL_SNAPSHOT.upstreamCommit;
const REPO = PROTOCOL_SNAPSHOT.upstreamRepository;

export const CANONICAL_CLUSTER_IDS: ClusterId[] = [
  'FC_01_MICRO_CORRECTNESS',
  'FC_02_SCALE_DIVERGENCE',
  'FC_03_TERMINATION',
  'FC_04_BOUNDS_VIOLATION',
  'FC_05_RESOURCE_FAILURE',
  'FC_06_FORMAT_CONTRACT',
  'FC_07_STATE_INCONSISTENCY',
  'FC_08_UNKNOWN',
];

export const CLUSTERS: ClusterSpec[] = [
  {
    id: 'FC_01_MICRO_CORRECTNESS',
    shortCode: 'FC_01',
    name: 'Micro Correctness',
    observableSymptom:
      'Small-scale or local logic assertion mismatch on small inputs where execution completes cleanly.',
    compatibleSubtypes: ['A', 'B', 'D', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
    },
  },
  {
    id: 'FC_02_SCALE_DIVERGENCE',
    shortCode: 'FC_02',
    name: 'Scale Divergence',
    observableSymptom:
      'Passes small sanity cases (Phase A) but diverges or exceeds complexity bounds on large-scale inputs (Phase B).',
    compatibleSubtypes: ['B', 'C', 'D'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
    },
  },
  {
    id: 'FC_03_TERMINATION',
    shortCode: 'FC_03',
    name: 'Termination',
    observableSymptom:
      'Execution fails to halt within sandbox timeout or triggers infinite loop / non-terminating pointer state.',
    compatibleSubtypes: ['C', 'E', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
    },
  },
  {
    id: 'FC_04_BOUNDS_VIOLATION',
    shortCode: 'FC_04',
    name: 'Bounds Violation',
    observableSymptom:
      'IndexError, out-of-range deque access, or invalid boundary indexing during execution.',
    compatibleSubtypes: ['A', 'D', 'E'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
    },
  },
  {
    id: 'FC_05_RESOURCE_FAILURE',
    shortCode: 'FC_05',
    name: 'Resource Failure',
    observableSymptom:
      'Memory exhaustion, recursion limit breach, or excessive allocation during execution.',
    compatibleSubtypes: ['C', 'D', 'E'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
    },
  },
  {
    id: 'FC_06_FORMAT_CONTRACT',
    shortCode: 'FC_06',
    name: 'Format Contract',
    observableSymptom:
      'Syntax error, missing signature contract, or malformed output structure violating interface spec.',
    compatibleSubtypes: ['A', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
    },
  },
  {
    id: 'FC_07_STATE_INCONSISTENCY',
    shortCode: 'FC_07',
    name: 'State Inconsistency',
    observableSymptom:
      'Corrupted auxiliary data structure state (deque/stack/DP table) across sequential transitions.',
    compatibleSubtypes: ['B', 'E', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
    },
  },
  {
    id: 'FC_08_UNKNOWN',
    shortCode: 'FC_08',
    name: 'Unknown',
    observableSymptom:
      'Observable failure that does not match specific FC_01–FC_07 execution signatures.',
    compatibleSubtypes: ['A', 'B', 'C', 'D', 'E', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
    },
  },
];

export function getClusterById(id: ClusterId): ClusterSpec {
  const cluster = CLUSTERS.find((c) => c.id === id);
  if (!cluster) {
    throw new Error(`Unknown canonical cluster ID: ${id}`);
  }
  return cluster;
}
