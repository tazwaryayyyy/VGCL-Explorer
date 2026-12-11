import protocolJson from '../data/protocolSpec.json';
import {
  ClusterId,
  CurriculumPolicy,
  PipelineStageId,
  ProtocolSpecification,
  ReplayComparisonResult,
  ReplayStep,
  SubtypeId,
  SubtypeSpec,
} from '../types/vgcl';
import { createSeededRng } from './prng';

const protocol = protocolJson as ProtocolSpecification;

const SUBTYPE_ORDER: SubtypeId[] = ['A', 'B', 'C', 'D', 'E', 'F'];
const CLUSTER_ORDER: ClusterId[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'];

function createEmptySubtypeCounts(): Record<SubtypeId, number> {
  return { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0 };
}

function createEmptyClusterCounts(): Record<ClusterId, number> {
  return { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0, C6: 0, C7: 0, C8: 0 };
}

function getSubtypeSpec(id: SubtypeId): SubtypeSpec {
  const found = protocol.subtypes.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Unknown subtype: ${id}`);
  }
  return found;
}

function selectTargetCluster(acceptedCounts: Record<ClusterId, number>): ClusterId {
  let bestCluster: ClusterId = CLUSTER_ORDER[0];
  let lowestCount = acceptedCounts[bestCluster];
  for (const cluster of CLUSTER_ORDER) {
    if (acceptedCounts[cluster] < lowestCount) {
      lowestCount = acceptedCounts[cluster];
      bestCluster = cluster;
    }
  }
  return bestCluster;
}

function selectApprovalWeightedSubtype(
  targetCluster: ClusterId,
  subtypeAttempts: Record<SubtypeId, number>,
  subtypeApprovals: Record<SubtypeId, number>,
  rng: () => number,
): { subtype: SubtypeId; weightSummary: string } {
  const compatible = protocol.subtypes.filter((s) =>
    s.compatibleClusters.includes(targetCluster),
  );
  const candidates = compatible.length > 0 ? compatible : protocol.subtypes;

  // Laplace-smoothed approval rate weighting so early steps stay grounded in prior rate
  const weights = candidates.map((spec) => {
    const attempts = subtypeAttempts[spec.id];
    const approvals = subtypeApprovals[spec.id];
    const empiricalSmoothed = (approvals + 2 * spec.baselineApprovalRate) / (attempts + 2);
    return Math.max(0.05, empiricalSmoothed);
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const draw = rng() * totalWeight;
  let cumulative = 0;
  let chosen = candidates[candidates.length - 1];
  for (let i = 0; i < candidates.length; i++) {
    cumulative += weights[i];
    if (draw <= cumulative) {
      chosen = candidates[i];
      break;
    }
  }

  const weightSummary = candidates
    .map((c, idx) => `${c.id}:${((weights[idx] / totalWeight) * 100).toFixed(0)}%`)
    .join(', ');

  return {
    subtype: chosen.id,
    weightSummary,
  };
}

function simulatePolicyTrajectory(
  policy: CurriculumPolicy,
  totalSteps: number,
  seed: number,
): ReplayStep[] {
  const rng = createSeededRng(seed);
  const steps: ReplayStep[] = [];

  const subtypeCounts = createEmptySubtypeCounts();
  const subtypeApprovalCounts = createEmptySubtypeCounts();
  const clusterAcceptedCounts = createEmptyClusterCounts();
  const clusterAttemptCounts = createEmptyClusterCounts();

  let cumulativeApprovals = 0;

  for (let i = 0; i < totalSteps; i++) {
    const stepNumber = i + 1;
    let selectedSubtype: SubtypeId;
    let requestedCluster: ClusterId | null = null;
    let selectionRationale: string;

    if (policy === 'uniform_control') {
      selectedSubtype = SUBTYPE_ORDER[i % SUBTYPE_ORDER.length];
      selectionRationale = `Round-robin index ${i} mod 6 -> Subtype ${selectedSubtype} (no target cluster requested).`;
    } else {
      requestedCluster = selectTargetCluster(clusterAcceptedCounts);
      const selection = selectApprovalWeightedSubtype(
        requestedCluster,
        subtypeCounts,
        subtypeApprovalCounts,
        rng,
      );
      selectedSubtype = selection.subtype;
      selectionRationale = `Lowest accepted cluster ${requestedCluster} (${clusterAcceptedCounts[requestedCluster]} accepted); approval-weighted compatible subtypes [${selection.weightSummary}] -> Subtype ${selectedSubtype}.`;
    }

    const spec = getSubtypeSpec(selectedSubtype);
    subtypeCounts[selectedSubtype] += 1;

    // Stage 1: Generation schema always valid in replay, minor chance of stage-2 verification failure
    const verificationRoll = rng();
    const verified = verificationRoll < spec.baselineApprovalRate + 0.14;

    let baseModelFailedProbe = false;
    let attributedCluster: ClusterId | null = null;
    let primaryEligible = false;
    let rejectionStage: PipelineStageId | null = null;
    let rejectionReason: string | null = null;

    if (!verified) {
      rejectionStage = 'verification';
      rejectionReason = 'Reference solution failed deterministic sandbox assertion check.';
      // Burn remaining random draws to keep stream cadence clear
      rng();
      rng();
      rng();
    } else {
      const probeRoll = rng();
      baseModelFailedProbe = probeRoll < spec.baseProbeFailRate;

      if (!baseModelFailedProbe) {
        rejectionStage = 'probing';
        rejectionReason = 'Base model solved candidate cleanly; zero failure headroom.';
        rng();
        rng();
      } else {
        // Stage 4: Failure attribution based on probe execution evidence (not guaranteed to match requestedCluster)
        const attributionNoiseRoll = rng();
        const alignedWithTarget =
          requestedCluster !== null &&
          spec.compatibleClusters.includes(requestedCluster) &&
          attributionNoiseRoll < 0.72;

        if (alignedWithTarget && requestedCluster !== null) {
          attributedCluster = requestedCluster;
        } else {
          // Pick an observable cluster weighted slightly toward compatible clusters
          const pool = spec.compatibleClusters;
          const driftRoll = rng();
          if (driftRoll < 0.85) {
            attributedCluster = pool[Math.floor(rng() * pool.length)];
          } else {
            attributedCluster = CLUSTER_ORDER[Math.floor(rng() * CLUSTER_ORDER.length)];
          }
        }

        // Stage 5: Deduplication / eligibility gate (~8% duplicate/format exclusion)
        const eligibilityRoll = rng();
        if (eligibilityRoll < 0.08) {
          rejectionStage = 'eligibility';
          rejectionReason = 'Excluded as near-duplicate of existing curriculum specimen.';
        } else {
          primaryEligible = true;
          cumulativeApprovals += 1;
          subtypeApprovalCounts[selectedSubtype] += 1;
          clusterAcceptedCounts[attributedCluster] += 1;
        }
      }
    }

    if (requestedCluster !== null) {
      clusterAttemptCounts[requestedCluster] += 1;
    } else if (attributedCluster !== null) {
      clusterAttemptCounts[attributedCluster] += 1;
    }

    steps.push({
      step: stepNumber,
      policy,
      candidateId: `${policy === 'failure_targeted' ? 'FT' : 'UC'}-${String(stepNumber).padStart(4, '0')}`,
      selectedSubtype,
      requestedCluster,
      selectionRationale,
      verified,
      baseModelFailedProbe,
      attributedCluster,
      primaryEligible,
      rejectionStage,
      rejectionReason,
      cumulativeAttempts: stepNumber,
      cumulativeApprovals,
      subtypeCounts: { ...subtypeCounts },
      clusterAcceptedCounts: { ...clusterAcceptedCounts },
      clusterAttemptCounts: { ...clusterAttemptCounts },
    });
  }

  return steps;
}

export function runCurriculumReplayComparison(
  totalSteps: number = 72,
  seed: number = 2026,
): ReplayComparisonResult {
  const clampedSteps = Math.max(6, Math.min(240, Math.round(totalSteps)));
  return {
    seed,
    totalSteps: clampedSteps,
    failureTargeted: simulatePolicyTrajectory('failure_targeted', clampedSteps, seed),
    uniformControl: simulatePolicyTrajectory('uniform_control', clampedSteps, seed + 101),
  };
}

export function computeClusterBalanceSpread(counts: Record<ClusterId, number>): {
  min: number;
  max: number;
  range: number;
  stdDev: number;
} {
  const values = CLUSTER_ORDER.map((c) => counts[c]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((acc, v) => acc + (v - mean) ** 2, 0) / values.length;
  return {
    min,
    max,
    range: max - min,
    stdDev: Number(Math.sqrt(variance).toFixed(2)),
  };
}
