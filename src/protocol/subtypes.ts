import { SubtypeId, SubtypeSpec } from '../types/vgcl';
import { PROTOCOL_SNAPSHOT } from './provenance';

const COMMIT = PROTOCOL_SNAPSHOT.upstreamCommit;
const REPO = PROTOCOL_SNAPSHOT.upstreamRepository;

export const CANONICAL_SUBTYPE_IDS: SubtypeId[] = ['A', 'B', 'C', 'D', 'E', 'F'];

export const SUBTYPES: SubtypeSpec[] = [
  {
    id: 'A',
    name: 'Sliding-window extrema',
    domainSummary:
      'Monotonic deque maintenance for fixed or variable sliding-window minimum/maximum queries.',
    compatibleClusters: [
      'FC_01_MICRO_CORRECTNESS',
      'FC_04_BOUNDS_VIOLATION',
      'FC_06_FORMAT_CONTRACT',
      'FC_08_UNKNOWN',
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'SUBTYPES',
      line: 67,
    },
  },
  {
    id: 'B',
    name: 'Bounded-transition DP',
    domainSummary:
      'Dynamic programming recurrences where valid predecessor states lie within bounded index windows.',
    compatibleClusters: [
      'FC_01_MICRO_CORRECTNESS',
      'FC_02_SCALE_DIVERGENCE',
      'FC_07_STATE_INCONSISTENCY',
      'FC_08_UNKNOWN',
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'SUBTYPES',
      line: 67,
    },
  },
  {
    id: 'C',
    name: 'Prefix-sum deque optimization',
    domainSummary:
      'Subarray or constrained optimization combining prefix sums with monotonic deque pruning.',
    compatibleClusters: [
      'FC_02_SCALE_DIVERGENCE',
      'FC_03_TERMINATION',
      'FC_05_RESOURCE_FAILURE',
      'FC_08_UNKNOWN',
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'SUBTYPES',
      line: 67,
    },
  },
  {
    id: 'D',
    name: 'Convex optimization deque',
    domainSummary:
      'Monotonic hull / slope-ordered deque transitions for linear-time convex DP.',
    compatibleClusters: [
      'FC_01_MICRO_CORRECTNESS',
      'FC_02_SCALE_DIVERGENCE',
      'FC_04_BOUNDS_VIOLATION',
      'FC_05_RESOURCE_FAILURE',
      'FC_08_UNKNOWN',
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'SUBTYPES',
      line: 67,
    },
  },
  {
    id: 'E',
    name: 'Shortest-path deque variants',
    domainSummary:
      '0-1 BFS, small-weight shortest paths, and double-ended queue frontier relaxation variants.',
    compatibleClusters: [
      'FC_03_TERMINATION',
      'FC_04_BOUNDS_VIOLATION',
      'FC_05_RESOURCE_FAILURE',
      'FC_07_STATE_INCONSISTENCY',
      'FC_08_UNKNOWN',
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'SUBTYPES',
      line: 67,
    },
  },
  {
    id: 'F',
    name: 'Hybrid stack/deque structures',
    domainSummary:
      'Coupled stack-and-deque invariants, two-stack queue simulations, and multi-end structural ops.',
    compatibleClusters: [
      'FC_01_MICRO_CORRECTNESS',
      'FC_03_TERMINATION',
      'FC_06_FORMAT_CONTRACT',
      'FC_07_STATE_INCONSISTENCY',
      'FC_08_UNKNOWN',
    ],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'SUBTYPES',
      line: 67,
    },
  },
];

export function getSubtypeById(id: SubtypeId): SubtypeSpec {
  const subtype = SUBTYPES.find((s) => s.id === id);
  if (!subtype) {
    throw new Error(`Unknown canonical subtype ID: ${id}`);
  }
  return subtype;
}
