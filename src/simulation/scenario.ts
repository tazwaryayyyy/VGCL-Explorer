import { CANONICAL_CLUSTER_IDS, getClusterById } from '../protocol/clusters';
import {
  ScenarioClusterResult,
  ScenarioConfiguration,
  ScenarioPresetId,
  ScenarioSimulationOutput,
} from '../types/vgcl';
import {
  createIdentityMatrix,
  createSymmetricConfusionMatrix,
  createZeroMatrix,
  validateConfusionMatrix,
  validateTransferMatrix,
} from './transfer';

export const SCENARIO_EQUATIONS = [
  '1. Exposure allocation vectors (total budgets B_T, B_U): single_target concentrates B_T on target_cluster (e_target = B_T, others = 0); uniform spreads B_U evenly (B_U / 8 per cluster).',
  '2. Perceived exposure after attribution confusion: E_tilde[k] = sum_i ( E[i] * A[i, k] ), where A[i, k] = P(observed k | actual i).',
  '3. Saturating learning response: L(E_tilde[k]) = 1 - exp( -alpha * E_tilde[k] / S ), where alpha = learningResponseSlope and S = learningSaturationScale.',
  '4. Hypothetical gain on evaluated cluster j: G[j] = sum_k ( L(E_tilde[k]) * T[k, j] ), decomposed into within-cluster (k = j), positive cross-cluster (k != j, T[k,j] > 0), and negative transfer (k != j, T[k,j] < 0).',
  '5. Policy delta on cluster j: Delta[j] = G_targeted[j] - G_uniform[j].',
];

export const SCENARIO_DESIGN_NOTES = [
  'Deterministic analytical calculation: no pseudo-random sampling is performed.',
  'Preset parameter values, saturation scale bounds, and ±50% sensitivity perturbations are tool-chosen defaults for exploration, not empirically calibrated constants.',
  'Single fixed-target mode models one upstream targeted run (fixed target_cluster) against an equal-total-budget uniform control run.',
];

export function buildPresetConfiguration(preset: ScenarioPresetId): ScenarioConfiguration {
  if (preset === 'neutral') {
    return {
      modelVersion: 'vgcl.scenario.v1',
      preset: 'neutral',
      allocationMode: 'single_target',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      targetedTotalBudget: 160,
      uniformTotalBudget: 160,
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
      allocationMode: 'single_target',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      // Matched total exposure across conditions (160 vs 160)
      targetedTotalBudget: 160,
      uniformTotalBudget: 160,
      learningResponseSlope: 1.1,
      learningSaturationScale: 40,
      attributionConfusionMatrix: createSymmetricConfusionMatrix(0.85),
      transferAssumptionMatrix: transfer,
    };
  }

  // adverse preset: noisy attribution + negative off-diagonal interference under matched total budget
  const adverseTransfer = Array.from({ length: 8 }, (_, i) =>
    Array.from({ length: 8 }, (_, j) => {
      if (i === j) return 0.12;
      return (i + j) % 2 === 1 ? -0.05 : 0.01;
    }),
  );

  return {
    modelVersion: 'vgcl.scenario.v1',
    preset: 'adverse',
    allocationMode: 'single_target',
    targetCluster: 'FC_01_MICRO_CORRECTNESS',
    targetedTotalBudget: 160,
    uniformTotalBudget: 160,
    learningResponseSlope: 0.9,
    learningSaturationScale: 40,
    attributionConfusionMatrix: createSymmetricConfusionMatrix(0.4),
    transferAssumptionMatrix: adverseTransfer,
  };
}

export function validateScenarioConfiguration(
  config: ScenarioConfiguration,
): string[] {
  const errors: string[] = [];

  if (
    !Number.isFinite(config.targetedTotalBudget) ||
    config.targetedTotalBudget < 0 ||
    config.targetedTotalBudget > 4000
  ) {
    errors.push('Targeted total exposure budget must be within [0, 4000].');
  }
  if (
    !Number.isFinite(config.uniformTotalBudget) ||
    config.uniformTotalBudget < 0 ||
    config.uniformTotalBudget > 4000
  ) {
    errors.push('Uniform total exposure budget must be within [0, 4000].');
  }
  if (
    !Number.isFinite(config.learningResponseSlope) ||
    config.learningResponseSlope <= 0 ||
    config.learningResponseSlope > 5
  ) {
    errors.push('Learning response slope (alpha) must be within (0, 5].');
  }
  if (
    !Number.isFinite(config.learningSaturationScale) ||
    config.learningSaturationScale <= 0 ||
    config.learningSaturationScale > 500
  ) {
    errors.push('Saturation scale (S) must be within (0, 500].');
  }

  errors.push(...validateConfusionMatrix(config.attributionConfusionMatrix));
  errors.push(...validateTransferMatrix(config.transferAssumptionMatrix));

  return errors;
}

export function buildExposureVectors(config: ScenarioConfiguration): {
  targetedExposureVector: number[];
  uniformExposureVector: number[];
} {
  const n = CANONICAL_CLUSTER_IDS.length;
  const targetIdx = CANONICAL_CLUSTER_IDS.indexOf(config.targetCluster);
  if (targetIdx === -1) {
    throw new Error(`Invalid targetCluster: ${config.targetCluster}`);
  }

  const targetedExposureVector =
    config.allocationMode === 'single_target'
      ? CANONICAL_CLUSTER_IDS.map((_, idx) =>
          idx === targetIdx ? config.targetedTotalBudget : 0,
        )
      : CANONICAL_CLUSTER_IDS.map(() =>
          Number((config.targetedTotalBudget / n).toFixed(4)),
        );

  const uniformExposureVector = CANONICAL_CLUSTER_IDS.map(() =>
    Number((config.uniformTotalBudget / n).toFixed(4)),
  );

  return { targetedExposureVector, uniformExposureVector };
}

function evaluateExposureVectorGains(
  exposureVector: number[],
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
  const perceived = Array.from({ length: n }, (_, k) =>
    exposureVector.reduce((sum, expI, i) => sum + expI * confusion[i][k], 0),
  );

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
  config: ScenarioConfiguration,
): ScenarioSimulationOutput {
  const errors = validateScenarioConfiguration(config);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  const { targetedExposureVector, uniformExposureVector } =
    buildExposureVectors(config);

  const targeted = evaluateExposureVectorGains(
    targetedExposureVector,
    config.attributionConfusionMatrix,
    config.transferAssumptionMatrix,
    config.learningResponseSlope,
    config.learningSaturationScale,
  );

  const uniform = evaluateExposureVectorGains(
    uniformExposureVector,
    config.attributionConfusionMatrix,
    config.transferAssumptionMatrix,
    config.learningResponseSlope,
    config.learningSaturationScale,
  );

  const identity = createIdentityMatrix(8);
  const targetedIdeal = evaluateExposureVectorGains(
    targetedExposureVector,
    identity,
    config.transferAssumptionMatrix,
    config.learningResponseSlope,
    config.learningSaturationScale,
  );
  const uniformIdeal = evaluateExposureVectorGains(
    uniformExposureVector,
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
        targetedExposureAllocated: targetedExposureVector[j],
        uniformExposureAllocated: uniformExposureVector[j],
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

  const budgetMatched =
    Math.abs(config.targetedTotalBudget - config.uniformTotalBudget) <= 1e-6;
  const budgetMismatchNote = budgetMatched
    ? null
    : `Budget mismatch: Targeted total exposure (${config.targetedTotalBudget}) differs from Uniform total exposure (${config.uniformTotalBudget}); do not interpret as a matched-budget comparison.`;

  const computeMeanDeltaFor = (patch: Partial<ScenarioConfiguration>): number => {
    const next: ScenarioConfiguration = { ...config, ...patch };
    const vecs = buildExposureVectors(next);
    const t = evaluateExposureVectorGains(
      vecs.targetedExposureVector,
      next.attributionConfusionMatrix,
      next.transferAssumptionMatrix,
      next.learningResponseSlope,
      next.learningSaturationScale,
    );
    const u = evaluateExposureVectorGains(
      vecs.uniformExposureVector,
      next.attributionConfusionMatrix,
      next.transferAssumptionMatrix,
      next.learningResponseSlope,
      next.learningSaturationScale,
    );
    const mt = t.total.reduce((a, b) => a + b, 0) / t.total.length;
    const mu = u.total.reduce((a, b) => a + b, 0) / u.total.length;
    return mt - mu;
  };

  const lowBudget = Math.max(10, config.targetedTotalBudget * 0.5);
  const highBudget = Math.min(4000, config.targetedTotalBudget * 1.5);
  const lowSlope = Math.max(0.05, config.learningResponseSlope * 0.5);
  const highSlope = Math.min(5, config.learningResponseSlope * 1.5);
  const lowScale = Math.max(1, config.learningSaturationScale * 0.5);
  const highScale = Math.min(500, config.learningSaturationScale * 1.5);

  const sensitivity = [
    {
      parameter: 'Matched Total Exposure (±50%)',
      lowValueLabel: `${lowBudget.toFixed(0)}`,
      highValueLabel: `${highBudget.toFixed(0)}`,
      deltaSwing: Number(
        Math.abs(
          computeMeanDeltaFor({
            targetedTotalBudget: highBudget,
            uniformTotalBudget: highBudget,
          }) -
            computeMeanDeltaFor({
              targetedTotalBudget: lowBudget,
              uniformTotalBudget: lowBudget,
            }),
        ).toFixed(4),
      ),
    },
    {
      parameter: 'Learning Slope alpha (±50%)',
      lowValueLabel: `${lowSlope.toFixed(2)}`,
      highValueLabel: `${highSlope.toFixed(2)}`,
      deltaSwing: Number(
        Math.abs(
          computeMeanDeltaFor({ learningResponseSlope: highSlope }) -
            computeMeanDeltaFor({ learningResponseSlope: lowSlope }),
        ).toFixed(4),
      ),
    },
    {
      parameter: 'Attribution Diagonal (0.30 → 0.95)',
      lowValueLabel: '0.30',
      highValueLabel: '0.95',
      deltaSwing: Number(
        Math.abs(
          computeMeanDeltaFor({
            attributionConfusionMatrix: createSymmetricConfusionMatrix(0.95),
          }) -
            computeMeanDeltaFor({
              attributionConfusionMatrix: createSymmetricConfusionMatrix(0.3),
            }),
        ).toFixed(4),
      ),
    },
    {
      parameter: 'Saturation Scale S (±50%)',
      lowValueLabel: `${lowScale.toFixed(0)}`,
      highValueLabel: `${highScale.toFixed(0)}`,
      deltaSwing: Number(
        Math.abs(
          computeMeanDeltaFor({ learningSaturationScale: highScale }) -
            computeMeanDeltaFor({ learningSaturationScale: lowScale }),
        ).toFixed(4),
      ),
    },
  ];

  return {
    isIllustrative: true,
    config,
    budgetMatched,
    budgetMismatchNote,
    targetedExposureVector,
    uniformExposureVector,
    equations: SCENARIO_EQUATIONS,
    designNotes: SCENARIO_DESIGN_NOTES,
    clusterResults,
    meanTargetedGain,
    meanUniformGain,
    meanPolicyDelta,
    sensitivity,
  };
}
