import { CANONICAL_CLUSTER_IDS, getClusterById } from '../protocol/clusters';
import {
  ScenarioClusterResult,
  ScenarioConfiguration,
  ScenarioPresetId,
  ScenarioSimulationOutput,
} from '../types/vgcl';
import {
  clampTransferMatrix,
  createIdentityMatrix,
  createSymmetricConfusionMatrix,
  createZeroMatrix,
  normalizeRowStochasticMatrix,
} from './transfer';

export const SCENARIO_EQUATIONS = [
  '1. Perceived exposure: E_tilde[k] = sum_i ( E[i] * A[i, k] ), where A[i, k] = P(observed k | actual i).',
  '2. Learning response: L(E_tilde[k]) = 1 - exp( -alpha * E_tilde[k] / S ), where alpha = learningResponseSlope and S = learningSaturationScale.',
  '3. Hypothetical gain on cluster j: G[j] = sum_k ( L(E_tilde[k]) * T[k, j] ), decomposed into within-cluster (k = j), positive cross-cluster (k != j, T[k,j] > 0), and negative transfer (k != j, T[k,j] < 0).',
  '4. Policy delta on cluster j: Delta[j] = G_targeted[j] - G_uniform[j].',
];

export function buildPresetConfiguration(preset: ScenarioPresetId): ScenarioConfiguration {
  if (preset === 'neutral') {
    return {
      modelVersion: 'vgcl.scenario.v1',
      preset: 'neutral',
      seed: 2026,
      targetedExposurePerCluster: 20,
      uniformExposurePerCluster: 20,
      learningResponseSlope: 1.0,
      learningSaturationScale: 40,
      attributionConfusionMatrix: createIdentityMatrix(8),
      transferAssumptionMatrix: createZeroMatrix(8),
    };
  }

  if (preset === 'favourable') {
    const transfer = Array.from({ length: 8 }, (_, i) =>
      Array.from({ length: 8 }, (_, j) => (i === j ? 0.28 : 0.03)),
    );
    return {
      modelVersion: 'vgcl.scenario.v1',
      preset: 'favourable',
      seed: 2026,
      targetedExposurePerCluster: 28,
      uniformExposurePerCluster: 18,
      learningResponseSlope: 1.1,
      learningSaturationScale: 36,
      attributionConfusionMatrix: createSymmetricConfusionMatrix(0.85),
      transferAssumptionMatrix: transfer,
    };
  }

  // adverse preset: noisy attribution + negative transfer off-diagonals
  const adverseTransfer = Array.from({ length: 8 }, (_, i) =>
    Array.from({ length: 8 }, (_, j) => {
      if (i === j) return 0.12;
      return (i + j) % 2 === 1 ? -0.05 : 0.01;
    }),
  );

  return {
    modelVersion: 'vgcl.scenario.v1',
    preset: 'adverse',
    seed: 2026,
    targetedExposurePerCluster: 20,
    uniformExposurePerCluster: 20,
    learningResponseSlope: 0.9,
    learningSaturationScale: 40,
    attributionConfusionMatrix: createSymmetricConfusionMatrix(0.4),
    transferAssumptionMatrix: adverseTransfer,
  };
}

export function validateScenarioConfig(
  config: ScenarioConfiguration,
): ScenarioConfiguration {
  if (
    config.attributionConfusionMatrix.length !== 8 ||
    config.attributionConfusionMatrix.some((r) => r.length !== 8)
  ) {
    throw new Error('Attribution confusion matrix must be 8x8.');
  }
  if (
    config.transferAssumptionMatrix.length !== 8 ||
    config.transferAssumptionMatrix.some((r) => r.length !== 8)
  ) {
    throw new Error('Transfer assumption matrix must be 8x8.');
  }

  return {
    ...config,
    targetedExposurePerCluster: Math.max(0, Math.min(500, config.targetedExposurePerCluster)),
    uniformExposurePerCluster: Math.max(0, Math.min(500, config.uniformExposurePerCluster)),
    learningResponseSlope: Math.max(0.05, Math.min(5, config.learningResponseSlope)),
    learningSaturationScale: Math.max(1, Math.min(500, config.learningSaturationScale)),
    attributionConfusionMatrix: normalizeRowStochasticMatrix(
      config.attributionConfusionMatrix,
    ),
    transferAssumptionMatrix: clampTransferMatrix(config.transferAssumptionMatrix),
  };
}

function evaluateExposureGains(
  exposureScalar: number,
  confusion: number[][],
  transfer: number[][],
  slope: number,
  scale: number,
): {
  total: number[];
  within: number[];
  crossPositive: number[];
  negative: number[];
} {
  const n = CANONICAL_CLUSTER_IDS.length;
  // Perceived exposure E_tilde[k] = sum_i E[i] * A[i][k]
  const perceived = Array.from({ length: n }, (_, k) =>
    CANONICAL_CLUSTER_IDS.reduce((sum, _, i) => sum + exposureScalar * confusion[i][k], 0),
  );

  // Learning response L(E_tilde[k]) = 1 - exp(-alpha * E_tilde[k] / S)
  const response = perceived.map((e) => 1 - Math.exp((-slope * e) / scale));

  const total = Array.from({ length: n }, () => 0);
  const within = Array.from({ length: n }, () => 0);
  const crossPositive = Array.from({ length: n }, () => 0);
  const negative = Array.from({ length: n }, () => 0);

  for (let j = 0; j < n; j++) {
    for (let k = 0; k < n; k++) {
      const contrib = response[k] * transfer[k][j];
      total[j] += contrib;
      if (k === j) {
        within[j] += contrib;
      } else if (transfer[k][j] > 0) {
        crossPositive[j] += contrib;
      } else if (transfer[k][j] < 0) {
        negative[j] += contrib;
      }
    }
  }

  return { total, within, crossPositive, negative };
}

export function evaluateScenario(
  rawConfig: ScenarioConfiguration,
): ScenarioSimulationOutput {
  const config = validateScenarioConfig(rawConfig);

  const targeted = evaluateExposureGains(
    config.targetedExposurePerCluster,
    config.attributionConfusionMatrix,
    config.transferAssumptionMatrix,
    config.learningResponseSlope,
    config.learningSaturationScale,
  );

  const uniform = evaluateExposureGains(
    config.uniformExposurePerCluster,
    config.attributionConfusionMatrix,
    config.transferAssumptionMatrix,
    config.learningResponseSlope,
    config.learningSaturationScale,
  );

  // Also compute ideal (zero-confusion) raw gain for comparison visibility
  const identity = createIdentityMatrix(8);
  const targetedIdeal = evaluateExposureGains(
    config.targetedExposurePerCluster,
    identity,
    config.transferAssumptionMatrix,
    config.learningResponseSlope,
    config.learningSaturationScale,
  );
  const uniformIdeal = evaluateExposureGains(
    config.uniformExposurePerCluster,
    identity,
    config.transferAssumptionMatrix,
    config.learningResponseSlope,
    config.learningSaturationScale,
  );

  const clusterResults: ScenarioClusterResult[] = CANONICAL_CLUSTER_IDS.map(
    (clusterId, j) => {
      const meta = getClusterById(clusterId);
      const tAdj = Number(targeted.total[j].toFixed(4));
      const uAdj = Number(uniform.total[j].toFixed(4));
      return {
        clusterId,
        clusterShort: meta.shortCode,
        targetedRawGain: Number(targetedIdeal.total[j].toFixed(4)),
        uniformRawGain: Number(uniformIdeal.total[j].toFixed(4)),
        targetedAttributionAdjustedGain: tAdj,
        uniformAttributionAdjustedGain: uAdj,
        withinClusterContribution: Number(targeted.within[j].toFixed(4)),
        crossClusterContribution: Number(targeted.crossPositive[j].toFixed(4)),
        negativeTransferContribution: Number(targeted.negative[j].toFixed(4)),
        differenceFromZero: tAdj,
        policyDelta: Number((tAdj - uAdj).toFixed(4)),
      };
    },
  );

  const meanTargetedGain = Number(
    (
      clusterResults.reduce((s, c) => s + c.targetedAttributionAdjustedGain, 0) /
      clusterResults.length
    ).toFixed(4),
  );
  const meanUniformGain = Number(
    (
      clusterResults.reduce((s, c) => s + c.uniformAttributionAdjustedGain, 0) /
      clusterResults.length
    ).toFixed(4),
  );
  const meanPolicyDelta = Number((meanTargetedGain - meanUniformGain).toFixed(4));

  // One-at-a-time deterministic sensitivity around active config
  const computeDeltaFor = (patch: Partial<ScenarioConfiguration>): number => {
    const next = validateScenarioConfig({ ...config, ...patch });
    const t = evaluateExposureGains(
      next.targetedExposurePerCluster,
      next.attributionConfusionMatrix,
      next.transferAssumptionMatrix,
      next.learningResponseSlope,
      next.learningSaturationScale,
    );
    const u = evaluateExposureGains(
      next.uniformExposurePerCluster,
      next.attributionConfusionMatrix,
      next.transferAssumptionMatrix,
      next.learningResponseSlope,
      next.learningSaturationScale,
    );
    const mt = t.total.reduce((a, b) => a + b, 0) / t.total.length;
    const mu = u.total.reduce((a, b) => a + b, 0) / u.total.length;
    return mt - mu;
  };

  const sensitivity = [
    {
      parameter: 'Targeted Exposure',
      lowValueLabel: `${Math.max(0, config.targetedExposurePerCluster * 0.5).toFixed(0)}`,
      highValueLabel: `${Math.min(500, config.targetedExposurePerCluster * 1.5).toFixed(0)}`,
      deltaSwing: Number(
        Math.abs(
          computeDeltaFor({
            targetedExposurePerCluster: config.targetedExposurePerCluster * 1.5,
          }) -
            computeDeltaFor({
              targetedExposurePerCluster: config.targetedExposurePerCluster * 0.5,
            }),
        ).toFixed(4),
      ),
    },
    {
      parameter: 'Learning Slope (alpha)',
      lowValueLabel: `${Math.max(0.05, config.learningResponseSlope * 0.5).toFixed(2)}`,
      highValueLabel: `${Math.min(5, config.learningResponseSlope * 1.5).toFixed(2)}`,
      deltaSwing: Number(
        Math.abs(
          computeDeltaFor({
            learningResponseSlope: config.learningResponseSlope * 1.5,
          }) -
            computeDeltaFor({
              learningResponseSlope: config.learningResponseSlope * 0.5,
            }),
        ).toFixed(4),
      ),
    },
    {
      parameter: 'Attribution Diagonal',
      lowValueLabel: '0.30',
      highValueLabel: '0.95',
      deltaSwing: Number(
        Math.abs(
          computeDeltaFor({
            attributionConfusionMatrix: createSymmetricConfusionMatrix(0.95),
          }) -
            computeDeltaFor({
              attributionConfusionMatrix: createSymmetricConfusionMatrix(0.3),
            }),
        ).toFixed(4),
      ),
    },
    {
      parameter: 'Saturation Scale (S)',
      lowValueLabel: `${Math.max(1, config.learningSaturationScale * 0.5).toFixed(0)}`,
      highValueLabel: `${Math.min(500, config.learningSaturationScale * 1.5).toFixed(0)}`,
      deltaSwing: Number(
        Math.abs(
          computeDeltaFor({
            learningSaturationScale: config.learningSaturationScale * 1.5,
          }) -
            computeDeltaFor({
              learningSaturationScale: config.learningSaturationScale * 0.5,
            }),
        ).toFixed(4),
      ),
    },
  ];

  return {
    isIllustrative: true,
    config,
    equations: SCENARIO_EQUATIONS,
    clusterResults,
    meanTargetedGain,
    meanUniformGain,
    meanPolicyDelta,
    sensitivity,
  };
}
