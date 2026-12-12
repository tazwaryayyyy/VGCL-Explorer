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
  '1. Exposure allocation: single_target allocates per-run B_T entirely on target_cluster (e_target = B_T, others = 0); eight_target_sweep evaluates 8 independent single-target runs (one per FC_01–FC_08, each with per-run budget B_T, aggregate suite exposure = 8 * B_T) and averages the resulting gains; uniform spreads B_U evenly (B_U / 8 per cluster).',
  '2. Perceived exposure after attribution confusion (per run): E_tilde[k] = sum_i ( E[i] * A[i, k] ), where A[i, k] = P(observed k | actual i).',
  '3. Saturating learning response (applied inside each run before averaging): L(E_tilde[k]) = 1 - exp( -alpha * E_tilde[k] / S ), where alpha = learningResponseSlope and S = learningSaturationScale.',
  '4. Hypothetical gain on evaluated cluster j: G[j] = sum_k ( L(E_tilde[k]) * T[k, j] ), decomposed for the targeted arm into within-cluster (k = j), positive cross-cluster (k != j, T[k,j] > 0), and negative transfer (k != j, T[k,j] < 0).',
  '5. Policy delta on cluster j: Delta[j] = G_targeted[j] - G_uniform[j].',
];

export const SCENARIO_DESIGN_NOTES = [
  'Deterministic analytical calculation: no pseudo-random sampling is performed.',
  'Preset parameter values, saturation scale bounds, and sensitivity ranges are tool-chosen defaults for exploration, not empirically calibrated constants.',
  'Single fixed-target mode compares one targeted run (budget B_T) against one uniform run (budget B_U). Eight-target sweep averages 8 independent fixed-target runs (aggregate targeted exposure = 8 * B_T) against the uniform reference at per-run budget B_U.',
];

export function buildPresetConfiguration(preset: ScenarioPresetId): ScenarioConfiguration {
  if (preset === 'neutral') {
    return {
      modelVersion: 'vgcl.scenario.v2',
      preset: 'neutral',
      allocationMode: 'single_target',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      targetedPerRunBudget: 160,
      uniformPerRunBudget: 160,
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
      modelVersion: 'vgcl.scenario.v2',
      preset: 'favourable',
      allocationMode: 'single_target',
      targetCluster: 'FC_01_MICRO_CORRECTNESS',
      targetedPerRunBudget: 160,
      uniformPerRunBudget: 160,
      learningResponseSlope: 1.1,
      learningSaturationScale: 40,
      attributionConfusionMatrix: createSymmetricConfusionMatrix(0.85),
      transferAssumptionMatrix: transfer,
    };
  }

  // adverse preset: noisy attribution + negative off-diagonal interference under matched per-run budget
  const adverseTransfer = Array.from({ length: 8 }, (_, i) =>
    Array.from({ length: 8 }, (_, j) => {
      if (i === j) return 0.12;
      return (i + j) % 2 === 1 ? -0.05 : 0.01;
    }),
  );

  return {
    modelVersion: 'vgcl.scenario.v2',
    preset: 'adverse',
    allocationMode: 'single_target',
    targetCluster: 'FC_01_MICRO_CORRECTNESS',
    targetedPerRunBudget: 160,
    uniformPerRunBudget: 160,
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
    !Number.isFinite(config.targetedPerRunBudget) ||
    config.targetedPerRunBudget < 0 ||
    config.targetedPerRunBudget > 4000
  ) {
    errors.push('Targeted per-run exposure budget must be within [0, 4000].');
  }
  if (
    !Number.isFinite(config.uniformPerRunBudget) ||
    config.uniformPerRunBudget < 0 ||
    config.uniformPerRunBudget > 4000
  ) {
    errors.push('Uniform per-run exposure budget must be within [0, 4000].');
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
  targetedSuiteExposure: number;
  uniformSuiteExposure: number;
} {
  const n = CANONICAL_CLUSTER_IDS.length;
  const targetIdx = CANONICAL_CLUSTER_IDS.indexOf(config.targetCluster);
  if (targetIdx === -1) {
    throw new Error(`Invalid targetCluster: ${config.targetCluster}`);
  }

  // Per-cluster average targeted exposure per run across the active mode:
  // - single_target: B_T concentrated on target_cluster
  // - eight_target_sweep: mean of 8 independent single-target runs => B_T / 8 average per cluster
  //   across the 8-run sweep (aggregate exposure = 8 * B_T). Note: gains are NOT computed from
  //   this averaged vector; each of the 8 runs applies nonlinear L(E_tilde) independently.
  const targetedExposureVector =
    config.allocationMode === 'single_target'
      ? CANONICAL_CLUSTER_IDS.map((_, idx) =>
          idx === targetIdx ? config.targetedPerRunBudget : 0,
        )
      : CANONICAL_CLUSTER_IDS.map(() => config.targetedPerRunBudget / n);

  const uniformExposureVector = CANONICAL_CLUSTER_IDS.map(
    () => config.uniformPerRunBudget / n,
  );

  const targetedSuiteExposure =
    config.allocationMode === 'single_target'
      ? config.targetedPerRunBudget
      : config.targetedPerRunBudget * n;
  const uniformSuiteExposure = config.uniformPerRunBudget;

  return {
    targetedExposureVector,
    uniformExposureVector,
    targetedSuiteExposure,
    uniformSuiteExposure,
  };
}

interface GainDecomposition {
  total: number[];
  within: number[];
  crossPositive: number[];
  negative: number[];
}

function evaluateExposureVectorGains(
  exposureVector: number[],
  confusion: number[][],
  transfer: number[][],
  slope: number,
  scale: number,
): GainDecomposition {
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

function evaluateTargetedArmGains(
  config: ScenarioConfiguration,
  confusion: number[][],
): GainDecomposition {
  const n = CANONICAL_CLUSTER_IDS.length;

  if (config.allocationMode === 'single_target') {
    const targetIdx = CANONICAL_CLUSTER_IDS.indexOf(config.targetCluster);
    const vec = CANONICAL_CLUSTER_IDS.map((_, idx) =>
      idx === targetIdx ? config.targetedPerRunBudget : 0,
    );
    return evaluateExposureVectorGains(
      vec,
      confusion,
      config.transferAssumptionMatrix,
      config.learningResponseSlope,
      config.learningSaturationScale,
    );
  }

  // eight_target_sweep: evaluate 8 independent single-target runs (one per cluster m)
  // applying nonlinear L(E_tilde) inside each run, then average across the 8 interventions.
  const avg: GainDecomposition = {
    total: Array.from({ length: n }, () => 0),
    within: Array.from({ length: n }, () => 0),
    crossPositive: Array.from({ length: n }, () => 0),
    negative: Array.from({ length: n }, () => 0),
  };

  for (let m = 0; m < n; m++) {
    const singleRunVec = CANONICAL_CLUSTER_IDS.map((_, idx) =>
      idx === m ? config.targetedPerRunBudget : 0,
    );
    const runResult = evaluateExposureVectorGains(
      singleRunVec,
      confusion,
      config.transferAssumptionMatrix,
      config.learningResponseSlope,
      config.learningSaturationScale,
    );
    for (let j = 0; j < n; j++) {
      avg.total[j] += runResult.total[j] / n;
      avg.within[j] += runResult.within[j] / n;
      avg.crossPositive[j] += runResult.crossPositive[j] / n;
      avg.negative[j] += runResult.negative[j] / n;
    }
  }

  return avg;
}

function computeBoundedSensitivityBounds(
  baseValue: number,
  minBound: number,
  maxBound: number,
  zeroFallbackHigh: number,
): { low: number; high: number; isSymmetricFiftyPct: boolean } {
  if (baseValue <= 0) {
    return {
      low: minBound,
      high: Math.min(maxBound, zeroFallbackHigh),
      isSymmetricFiftyPct: false,
    };
  }
  const rawLow = baseValue * 0.5;
  const rawHigh = baseValue * 1.5;
  const low = Math.max(minBound, Math.min(baseValue, rawLow));
  const high = Math.min(maxBound, Math.max(baseValue, rawHigh));
  const isSymmetricFiftyPct =
    Math.abs(low - rawLow) < 1e-9 && Math.abs(high - rawHigh) < 1e-9;
  return { low, high, isSymmetricFiftyPct };
}

export function evaluateScenario(
  config: ScenarioConfiguration,
): ScenarioSimulationOutput {
  const errors = validateScenarioConfiguration(config);
  if (errors.length > 0) {
    throw new Error(errors.join(' '));
  }

  const {
    targetedExposureVector,
    uniformExposureVector,
    targetedSuiteExposure,
    uniformSuiteExposure,
  } = buildExposureVectors(config);

  const targeted = evaluateTargetedArmGains(
    config,
    config.attributionConfusionMatrix,
  );

  const uniform = evaluateExposureVectorGains(
    uniformExposureVector,
    config.attributionConfusionMatrix,
    config.transferAssumptionMatrix,
    config.learningResponseSlope,
    config.learningSaturationScale,
  );

  const identity = createIdentityMatrix(8);
  const targetedIdeal = evaluateTargetedArmGains(config, identity);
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
      const tAdj = targeted.total[j];
      const uAdj = uniform.total[j];
      return {
        clusterId,
        clusterShort: meta.shortCode,
        targetedExposurePerRun: targetedExposureVector[j],
        uniformExposurePerRun: uniformExposureVector[j],
        targetedRawGain: targetedIdeal.total[j],
        uniformRawGain: uniformIdeal.total[j],
        targetedAttributionAdjustedGain: tAdj,
        uniformAttributionAdjustedGain: uAdj,
        targetedWithinClusterContribution: targeted.within[j],
        targetedCrossClusterContribution: targeted.crossPositive[j],
        targetedNegativeTransferContribution: targeted.negative[j],
        differenceFromZero: tAdj,
        policyDelta: tAdj - uAdj,
      };
    },
  );

  const meanTargetedGain =
    clusterResults.reduce((s, c) => s + c.targetedAttributionAdjustedGain, 0) /
    clusterResults.length;
  const meanUniformGain =
    clusterResults.reduce((s, c) => s + c.uniformAttributionAdjustedGain, 0) /
    clusterResults.length;
  const meanPolicyDelta = meanTargetedGain - meanUniformGain;

  const budgetMatched =
    Math.abs(config.targetedPerRunBudget - config.uniformPerRunBudget) <= 1e-6;
  const budgetMismatchNote = budgetMatched
    ? null
    : `Per-run budget mismatch: Targeted per-run exposure (${config.targetedPerRunBudget}) differs from Uniform per-run exposure (${config.uniformPerRunBudget}); do not interpret as a matched per-run budget comparison.`;

  const computeMeanDeltaFor = (patch: Partial<ScenarioConfiguration>): number => {
    const next: ScenarioConfiguration = { ...config, ...patch };
    const vecs = buildExposureVectors(next);
    const t = evaluateTargetedArmGains(next, next.attributionConfusionMatrix);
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

  const budgetBounds = computeBoundedSensitivityBounds(
    config.targetedPerRunBudget,
    0,
    4000,
    80,
  );
  const slopeBounds = computeBoundedSensitivityBounds(
    config.learningResponseSlope,
    0.05,
    5,
    1.0,
  );
  const scaleBounds = computeBoundedSensitivityBounds(
    config.learningSaturationScale,
    1,
    500,
    40,
  );

  const sensitivity = [
    {
      parameter: budgetBounds.isSymmetricFiftyPct
        ? 'Matched Per-Run Exposure (±50%)'
        : `Matched Per-Run Exposure (${budgetBounds.low.toFixed(0)} → ${budgetBounds.high.toFixed(0)})`,
      lowValueLabel: `${budgetBounds.low.toFixed(0)}`,
      highValueLabel: `${budgetBounds.high.toFixed(0)}`,
      deltaSwing: Math.abs(
        computeMeanDeltaFor({
          targetedPerRunBudget: budgetBounds.high,
          uniformPerRunBudget: budgetBounds.high,
        }) -
          computeMeanDeltaFor({
            targetedPerRunBudget: budgetBounds.low,
            uniformPerRunBudget: budgetBounds.low,
          }),
      ),
    },
    {
      parameter: slopeBounds.isSymmetricFiftyPct
        ? 'Learning Slope alpha (±50%)'
        : `Learning Slope alpha (${slopeBounds.low.toFixed(2)} → ${slopeBounds.high.toFixed(2)})`,
      lowValueLabel: `${slopeBounds.low.toFixed(2)}`,
      highValueLabel: `${slopeBounds.high.toFixed(2)}`,
      deltaSwing: Math.abs(
        computeMeanDeltaFor({ learningResponseSlope: slopeBounds.high }) -
          computeMeanDeltaFor({ learningResponseSlope: slopeBounds.low }),
      ),
    },
    {
      parameter: 'Attribution Diagonal (0.30 → 0.95)',
      lowValueLabel: '0.30',
      highValueLabel: '0.95',
      deltaSwing: Math.abs(
        computeMeanDeltaFor({
          attributionConfusionMatrix: createSymmetricConfusionMatrix(0.95),
        }) -
          computeMeanDeltaFor({
            attributionConfusionMatrix: createSymmetricConfusionMatrix(0.3),
          }),
      ),
    },
    {
      parameter: scaleBounds.isSymmetricFiftyPct
        ? 'Saturation Scale S (±50%)'
        : `Saturation Scale S (${scaleBounds.low.toFixed(0)} → ${scaleBounds.high.toFixed(0)})`,
      lowValueLabel: `${scaleBounds.low.toFixed(0)}`,
      highValueLabel: `${scaleBounds.high.toFixed(0)}`,
      deltaSwing: Math.abs(
        computeMeanDeltaFor({ learningSaturationScale: scaleBounds.high }) -
          computeMeanDeltaFor({ learningSaturationScale: scaleBounds.low }),
      ),
    },
  ];

  return {
    isIllustrative: true,
    config,
    budgetMatched,
    budgetMismatchNote,
    targetedSuiteExposure,
    uniformSuiteExposure,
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
