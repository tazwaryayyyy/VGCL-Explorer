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

/**
 * Canonical cluster definitions and exact classification precedence from failure_mapper.py::classify_failure.
 * Note: Compatibility sets come separately from targeted_generation.py::CLUSTER_SUBTYPE_COMPATIBILITY.
 */
export const CLUSTERS: ClusterSpec[] = [
  {
    id: 'FC_01_MICRO_CORRECTNESS',
    shortCode: 'FC_01',
    name: 'Micro Correctness',
    classifierPrecedence: 7,
    observableCondition: 'Small-scale mismatch (when higher-precedence checks pass)',
    observableSymptom:
      'Small-scale test assertion mismatch when execution completes without state mutation, resource breach, timeout, bounds, or format errors.',
    compatibleSubtypes: ['A', 'B', 'D', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
    compatibilitySource: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
  {
    id: 'FC_02_SCALE_DIVERGENCE',
    shortCode: 'FC_02',
    name: 'Scale Divergence',
    classifierPrecedence: 6,
    observableCondition: 'Small-scale pass followed by large-scale failure',
    observableSymptom:
      'Small-scale sanity checks (Phase A) pass cleanly, but large-scale verification (Phase B) fails or diverges.',
    compatibleSubtypes: ['B', 'C', 'D'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
    compatibilitySource: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
  {
    id: 'FC_03_TERMINATION',
    shortCode: 'FC_03',
    name: 'Termination',
    classifierPrecedence: 3,
    observableCondition: 'Timeout, execution over 4 seconds, or RecursionError',
    observableSymptom:
      'Execution times out, exceeds the 4-second threshold, or raises RecursionError (checked after state mutation and memory limits).',
    compatibleSubtypes: ['C', 'E', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
    compatibilitySource: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
  {
    id: 'FC_04_BOUNDS_VIOLATION',
    shortCode: 'FC_04',
    name: 'Bounds Violation',
    classifierPrecedence: 4,
    observableCondition: 'IndexError, out of bounds, or KeyError',
    observableSymptom:
      'Execution raises IndexError, out-of-bounds access, or KeyError during indexing or lookup.',
    compatibleSubtypes: ['A', 'D', 'E'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
    compatibilitySource: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
  {
    id: 'FC_05_RESOURCE_FAILURE',
    shortCode: 'FC_05',
    name: 'Resource Failure',
    classifierPrecedence: 2,
    observableCondition: 'Memory limit, MemoryError, or memory above 512 MB',
    observableSymptom:
      'Memory limit exceeded, MemoryError raised, or peak memory usage exceeds 512 MB (checked before termination / RecursionError).',
    compatibleSubtypes: ['C', 'D', 'E'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
    compatibilitySource: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
  {
    id: 'FC_06_FORMAT_CONTRACT',
    shortCode: 'FC_06',
    name: 'Format Contract',
    classifierPrecedence: 5,
    observableCondition: 'TypeError, ValueError, SyntaxError, or format error',
    observableSymptom:
      'Raises TypeError, ValueError, SyntaxError, or interface format contract violation.',
    compatibleSubtypes: ['A', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
    compatibilitySource: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
  {
    id: 'FC_07_STATE_INCONSISTENCY',
    shortCode: 'FC_07',
    name: 'State Inconsistency',
    classifierPrecedence: 1,
    observableCondition: 'State mutation (highest classifier precedence)',
    observableSymptom:
      'Observable unintended input/state mutation across invocations or transitions (checked first in failure_mapper.py).',
    compatibleSubtypes: ['B', 'E', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
    compatibilitySource: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
  {
    id: 'FC_08_UNKNOWN',
    shortCode: 'FC_08',
    name: 'Unknown',
    classifierPrecedence: 8,
    observableCondition: 'Fallback when no FC_01–FC_07 condition matches',
    observableSymptom:
      'Observable execution failure that does not match any higher-precedence FC_07 through FC_01 rule.',
    compatibleSubtypes: ['A', 'B', 'C', 'D', 'E', 'F'],
    provenanceStatus: 'Implemented',
    source: {
      repository: REPO,
      commit: COMMIT,
      file: 'failure_mapper.py',
      symbol: 'classify_failure',
      line: 73,
    },
    compatibilitySource: {
      repository: REPO,
      commit: COMMIT,
      file: 'targeted_generation.py',
      symbol: 'CLUSTER_SUBTYPE_COMPATIBILITY',
      line: 134,
    },
  },
];

export const FAILURE_MAPPER_PRECEDENCE: ClusterSpec[] = [...CLUSTERS].sort(
  (a, b) => a.classifierPrecedence - b.classifierPrecedence,
);

export function getClusterById(id: ClusterId): ClusterSpec {
  const cluster = CLUSTERS.find((c) => c.id === id);
  if (!cluster) {
    throw new Error(`Unknown canonical cluster ID: ${id}`);
  }
  return cluster;
}
