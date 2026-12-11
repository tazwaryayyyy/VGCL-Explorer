import protocolJson from '../data/protocolSpec.json';
import {
  ClusterId,
  ClusterTransferOutcome,
  ProtocolSpecification,
  ScenarioParameters,
  ScenarioSimulationResult,
} from '../types/vgcl';
import { runCurriculumReplayComparison } from './curriculumReplay';

const protocol = protocolJson as ProtocolSpecification;
const CLUSTER_ORDER: ClusterId[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'];

/**
 * Structural coupling prior between the 8 operational failure clusters.
 * Positive values reflect shared execution/structural failure mechanisms;
 * negative values reflect interference / competing inductive biases under fine-tuning.
 */
const BASE_COUPLING_MATRIX: number[][] = [
  // C1    C2    C3    C4    C5    C6    C7    C8
  [1.00, 0.35, 0.15, 0.42, 0.48, 0.12, 0.22, -0.10], // C1: Invariant Drift
  [0.35, 1.00, 0.40, 0.10, 0.18, 0.28, 0.15, 0.46],  // C2: Boundary Collapse
  [0.15, 0.40, 1.00, 0.20, 0.32, 0.24, 0.18, -0.15], // C3: Branch Misfire
  [0.42, 0.10, 0.20, 1.00, 0.30, 0.22, 0.44, -0.12], // C4: Reference Desync
  [0.48, 0.18, 0.32, 0.30, 1.00, 0.16, -0.14, 0.08], // C5: State Leakage
  [0.12, 0.28, 0.24, 0.22, 0.16, 1.00, -0.18, 0.34], // C6: Cycle / Non-Termination
  [0.22, 0.15, 0.18, 0.44, -0.14, -0.18, 1.00, 0.25],// C7: Contract Violation
  [-0.10, 0.46, -0.15, -0.12, 0.08, 0.34, 0.25, 1.00]// C8: Precision & Overflow
];

export function buildTransferMatrix(params: ScenarioParameters): number[][] {
  return BASE_COUPLING_MATRIX.map((row, i) =>
    row.map((coupling, j) => {
      if (i === j) {
        return Number(params.withinClusterImprovement.toFixed(4));
      }
      if (coupling >= 0) {
        return Number((coupling * params.crossClusterTransfer).toFixed(4));
      }
      return Number((coupling * params.negativeTransfer * 2.5).toFixed(4));
    }),
  );
}

export function runScenarioSimulation(
  params: ScenarioParameters,
): ScenarioSimulationResult {
  const replay = runCurriculumReplayComparison(params.budgetSteps, params.seed);
  const ftFinal = replay.failureTargeted[replay.failureTargeted.length - 1];
  const ucFinal = replay.uniformControl[replay.uniformControl.length - 1];

  const matrix = buildTransferMatrix(params);

  // Effective training signal scales nonlinearly with saturating exposure per cluster
  const computeClusterGain = (
    acceptedCounts: Record<ClusterId, number>,
    isFailureTargeted: boolean,
  ): Record<ClusterId, number> => {
    const gains: Record<ClusterId, number> = {
      C1: 0,
      C2: 0,
      C3: 0,
      C4: 0,
      C5: 0,
      C6: 0,
      C7: 0,
      C8: 0,
    };

    // Attribution reliability weights true failure signal vs noisy label dilution
    const signalPurity = isFailureTargeted
      ? params.attributionReliability
      : Math.max(0.25, params.attributionReliability * 0.88);

    const totalExposed = Object.values(acceptedCounts).reduce((a, b) => a + b, 0);
    const scaleNorm = Math.max(1, params.budgetSteps / 8);

    for (let targetIdx = 0; targetIdx < CLUSTER_ORDER.length; targetIdx++) {
      const targetId = CLUSTER_ORDER[targetIdx];
      let netEffect = 0;

      for (let sourceIdx = 0; sourceIdx < CLUSTER_ORDER.length; sourceIdx++) {
        const sourceId = CLUSTER_ORDER[sourceIdx];
        const exposure = acceptedCounts[sourceId];
        const normalizedDose = 1 - Math.exp(-exposure / (scaleNorm * 0.85));
        const transferCoeff = matrix[sourceIdx][targetIdx];
        netEffect += normalizedDose * transferCoeff * signalPurity;
      }

      // Mild regularization penalty if total approved pool is too small
      const poolAdequacy = Math.min(1, totalExposed / Math.max(12, params.budgetSteps * 0.35));
      const rawGain = netEffect * params.learningEffectiveness * poolAdequacy * 100;
      gains[targetId] = Number(Math.max(-15, Math.min(45, rawGain)).toFixed(2));
    }

    return gains;
  };

  const ftGains = computeClusterGain(ftFinal.clusterAcceptedCounts, true);
  const ucGains = computeClusterGain(ucFinal.clusterAcceptedCounts, false);

  const clusterOutcomes: ClusterTransferOutcome[] = CLUSTER_ORDER.map((clusterId) => {
    const clusterMeta = protocol.clusters.find((c) => c.id === clusterId);
    const ftGain = ftGains[clusterId];
    const ucGain = ucGains[clusterId];
    return {
      clusterId,
      clusterName: clusterMeta ? clusterMeta.name : clusterId,
      failureTargetedGain: ftGain,
      uniformControlGain: ucGain,
      advantageDelta: Number((ftGain - ucGain).toFixed(2)),
      ftAcceptedExposure: ftFinal.clusterAcceptedCounts[clusterId],
      ucAcceptedExposure: ucFinal.clusterAcceptedCounts[clusterId],
    };
  });

  const meanFailureTargetedGain = Number(
    (
      clusterOutcomes.reduce((acc, c) => acc + c.failureTargetedGain, 0) /
      clusterOutcomes.length
    ).toFixed(2),
  );
  const meanUniformControlGain = Number(
    (
      clusterOutcomes.reduce((acc, c) => acc + c.uniformControlGain, 0) /
      clusterOutcomes.length
    ).toFixed(2),
  );

  return {
    isIllustrative: true,
    assumptions: [
      `Attribution reliability = ${(params.attributionReliability * 100).toFixed(0)}%: models how faithfully Stage 4 execution traces isolate the underlying failure mode.`,
      `Learning effectiveness = ${(params.learningEffectiveness * 100).toFixed(0)}% across ${params.budgetSteps} matched generation attempts per condition (seed ${params.seed}).`,
      `Within-cluster gain = ${(params.withinClusterImprovement * 100).toFixed(0)}%, cross-cluster transfer = ${(params.crossClusterTransfer * 100).toFixed(0)}%, negative transfer = ${(params.negativeTransfer * 100).toFixed(0)}%.`,
      'All trajectories are illustrative synthetic projections and do not represent empirical fine-tuning results.',
    ],
    parameters: { ...params },
    transferMatrix: matrix,
    clusterOutcomes,
    meanFailureTargetedGain,
    meanUniformControlGain,
    netTransferAdvantage: Number((meanFailureTargetedGain - meanUniformControlGain).toFixed(2)),
  };
}
