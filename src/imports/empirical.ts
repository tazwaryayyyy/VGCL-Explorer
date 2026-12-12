import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import schemaJson from '../../schemas/vgcl.empirical.v3.schema.json';
import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import { CANONICAL_STAGE_BY_METRIC_ID, reconcileConditionAndStageBudgets } from './budgets';
import { EmpiricalRunV3, ProvenanceVerificationState } from '../types/vgcl';

export const MAX_EMPIRICAL_IMPORT_BYTES = 5 * 1024 * 1024;

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validateSchema = ajv.compile(schemaJson);

export interface EmpiricalImportValidationResult {
  valid: boolean;
  data: EmpiricalRunV3 | null;
  errors: string[];
  provenanceState: ProvenanceVerificationState;
}

export function validateEmpiricalV3Payload(
  rawJson: string,
  byteLength?: number,
): EmpiricalImportValidationResult {
  const actualUtf8Bytes = new TextEncoder().encode(rawJson).length;
  const reportedBytes =
    typeof byteLength === 'number' && Number.isFinite(byteLength) && byteLength >= 0
      ? byteLength
      : 0;
  const effectiveBytes = Math.max(actualUtf8Bytes, reportedBytes);

  const baseProvenance: ProvenanceVerificationState = {
    schemaValid: false,
    internallyConsistentAndSupplied: false,
    provenanceAuthenticated: false,
    authenticationNote:
      'Local browser validation checks schema and internal consistency only; remote provenance authentication requires independent upstream verification.',
  };

  if (effectiveBytes > MAX_EMPIRICAL_IMPORT_BYTES) {
    return {
      valid: false,
      data: null,
      errors: [
        `Import exceeds maximum allowed size of ${MAX_EMPIRICAL_IMPORT_BYTES / (1024 * 1024)} MB.`,
      ],
      provenanceState: baseProvenance,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      valid: false,
      data: null,
      errors: [
        `Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse'}`,
      ],
      provenanceState: baseProvenance,
    };
  }

  if (
    parsed !== null &&
    typeof parsed === 'object' &&
    'schemaVersion' in parsed &&
    (parsed as { schemaVersion?: unknown }).schemaVersion === 'vgcl.empirical.v2'
  ) {
    return {
      valid: false,
      data: null,
      errors: [
        'Schema /: deprecated schemaVersion "vgcl.empirical.v2" is rejected; migrate export to "vgcl.empirical.v3" (40-char commitSha, structured fineTuningConfig object, and canonical stageBudgets.metricId).',
      ],
      provenanceState: baseProvenance,
    };
  }

  const schemaOk = Boolean(validateSchema(parsed));
  if (!schemaOk) {
    const schemaErrors = (validateSchema.errors ?? []).map((err) => {
      const path = err.instancePath || '/';
      return `Schema ${path}: ${err.message ?? 'invalid value'}`;
    });
    return {
      valid: false,
      data: null,
      errors: schemaErrors,
      provenanceState: baseProvenance,
    };
  }

  const data = parsed as EmpiricalRunV3;
  const semanticErrors: string[] = [];

  // 0. Check non-blank identity fields
  const requiredNonBlankIdentity: [string, string][] = [
    ['runId', data.experimentIdentity.runId],
    ['sourceRepository', data.experimentIdentity.sourceRepository],
    ['experimentFreezeRef', data.experimentIdentity.experimentFreezeRef],
    ['generatorModel', data.experimentIdentity.generatorModel],
    ['baseModel', data.experimentIdentity.baseModel],
    ['tokenizerId', data.experimentIdentity.tokenizerId],
    ['datasetSplitId', data.experimentIdentity.datasetSplitId],
    ['evaluationPolicy', data.experimentIdentity.evaluationPolicy],
  ];
  for (const [field, val] of requiredNonBlankIdentity) {
    if (!val.trim()) {
      semanticErrors.push(`experimentIdentity.${field} must not be blank.`);
    }
  }

  // 1. Verify baselineEvaluations: unique (evaluationDataset, evaluationCluster) and complete 8-cluster coverage per dataset
  const baselineByDataset = new Map<string, Set<string>>();
  for (const row of data.baselineEvaluations) {
    const dataset = row.evaluationDataset.trim();
    if (!dataset) {
      semanticErrors.push('Baseline evaluationDataset must not be blank.');
      continue;
    }
    let seenClusters = baselineByDataset.get(dataset);
    if (!seenClusters) {
      seenClusters = new Set<string>();
      baselineByDataset.set(dataset, seenClusters);
    }
    if (seenClusters.has(row.evaluationCluster)) {
      semanticErrors.push(
        `Duplicate baseline evaluation for (${dataset}, ${row.evaluationCluster}).`,
      );
    }
    seenClusters.add(row.evaluationCluster);

    if (!Number.isFinite(row.successes) || !Number.isFinite(row.trials)) {
      semanticErrors.push(
        `Non-finite baseline count in (${dataset}, ${row.evaluationCluster}).`,
      );
    }
    if (row.successes > row.trials) {
      semanticErrors.push(
        `Baseline successes (${row.successes}) exceed trials (${row.trials}) in (${dataset}, ${row.evaluationCluster}).`,
      );
    }
  }

  for (const [dataset, clusters] of baselineByDataset.entries()) {
    for (const requiredCluster of CANONICAL_CLUSTER_IDS) {
      if (!clusters.has(requiredCluster)) {
        semanticErrors.push(
          `Dataset "${dataset}" missing baseline evaluation for canonical cluster ${requiredCluster}.`,
        );
      }
    }
  }

  // 2. Verify conditions: both policies present, unique conditionId and (policy, trainingSeed, targetCluster), valid approvals
  const conditionMap = new Map<string, (typeof data.conditions)[number]>();
  const seenSeedArm = new Set<string>();
  let hasTargeted = false;
  let hasUniform = false;

  for (const cond of data.conditions) {
    if (conditionMap.has(cond.conditionId)) {
      semanticErrors.push(`Duplicate conditionId: ${cond.conditionId}.`);
    }
    conditionMap.set(cond.conditionId, cond);

    const seedKey = `${cond.policy}::${cond.trainingSeed}::${cond.targetCluster ?? 'none'}`;
    if (seenSeedArm.has(seedKey)) {
      semanticErrors.push(
        `Duplicate training seed entry for ${cond.policy} (seed ${cond.trainingSeed}, target ${cond.targetCluster ?? 'none'}).`,
      );
    }
    seenSeedArm.add(seedKey);

    if (cond.policy === 'failure_targeted') {
      hasTargeted = true;
      if (cond.targetCluster === null) {
        semanticErrors.push(
          `Failure-targeted condition ${cond.conditionId} must specify targetCluster.`,
        );
      }
    } else {
      hasUniform = true;
      if (cond.targetCluster !== null) {
        semanticErrors.push(
          `Uniform control condition ${cond.conditionId} must have null targetCluster.`,
        );
      }
    }

    if (cond.primaryApprovals > cond.candidateAttempts) {
      semanticErrors.push(
        `Condition ${cond.conditionId}: primaryApprovals (${cond.primaryApprovals}) exceed candidateAttempts (${cond.candidateAttempts}).`,
      );
    }
  }

  if (!hasTargeted || !hasUniform) {
    semanticErrors.push(
      'Empirical export must include both failure_targeted and uniform_control experimental conditions.',
    );
  }

  // 3. Verify observations: valid condition reference, unique keys, bounds, baseline dataset match, and full cluster coverage
  const seenObsKeys = new Set<string>();
  const observedDatasets = new Set<string>();
  for (const obs of data.observations) {
    const dataset = obs.evaluationDataset.trim();
    if (!dataset) {
      semanticErrors.push(`Observation for ${obs.conditionId} has blank evaluationDataset.`);
      continue;
    }
    observedDatasets.add(dataset);

    const cond = conditionMap.get(obs.conditionId);
    if (!cond) {
      semanticErrors.push(
        `Observation references unknown conditionId: ${obs.conditionId}.`,
      );
    } else {
      if (cond.policy !== obs.policy || cond.trainingSeed !== obs.trainingSeed) {
        semanticErrors.push(
          `Observation (${obs.conditionId}) policy/seed does not match condition declaration.`,
        );
      }
      if (cond.targetCluster !== obs.interventionCluster) {
        semanticErrors.push(
          `Observation (${obs.conditionId}) interventionCluster (${obs.interventionCluster}) mismatches condition targetCluster (${cond.targetCluster}).`,
        );
      }
    }

    if (!Number.isFinite(obs.successes) || !Number.isFinite(obs.trials)) {
      semanticErrors.push(`Non-finite observation count in ${obs.conditionId}.`);
    }
    if (obs.successes > obs.trials) {
      semanticErrors.push(
        `Observation successes (${obs.successes}) exceed trials (${obs.trials}) in ${obs.conditionId}/${obs.evaluationCluster}.`,
      );
    }

    const obsKey = `${obs.conditionId}::${obs.evaluationCluster}::${dataset}`;
    if (seenObsKeys.has(obsKey)) {
      semanticErrors.push(
        `Duplicate observation for ${obs.conditionId} on ${obs.evaluationCluster} (${dataset}).`,
      );
    }
    seenObsKeys.add(obsKey);
  }

  for (const dataset of observedDatasets) {
    if (!baselineByDataset.has(dataset)) {
      semanticErrors.push(
        `Observations reference evaluationDataset "${dataset}" without corresponding baselineEvaluations.`,
      );
    }
    for (const cond of data.conditions) {
      for (const cluster of CANONICAL_CLUSTER_IDS) {
        const expectedKey = `${cond.conditionId}::${cluster}::${dataset}`;
        if (!seenObsKeys.has(expectedKey)) {
          semanticErrors.push(
            `Incomplete coverage: missing observation for condition "${cond.conditionId}", cluster ${cluster}, dataset "${dataset}".`,
          );
        }
      }
    }
  }

  // 4. Verify stageBudgets: canonical (metricId, stage) consistency, unique (metricId, condition), finite >= 0, status/null consistency, unit consistency
  const seenBudgetKeys = new Set<string>();
  const unitByMetricId = new Map<string, string>();

  for (const entry of data.stageBudgets) {
    const expectedStage = CANONICAL_STAGE_BY_METRIC_ID[entry.metricId];
    if (expectedStage !== entry.stage) {
      semanticErrors.push(
        `Stage budget metricId "${entry.metricId}" belongs to stage "${expectedStage}", not "${entry.stage}".`,
      );
    }

    const budgetKey = `${entry.metricId}::${entry.condition}`;
    if (seenBudgetKeys.has(budgetKey)) {
      semanticErrors.push(
        `Duplicate stage budget entry for (${entry.metricId}, ${entry.condition}).`,
      );
    }
    seenBudgetKeys.add(budgetKey);

    if (entry.value !== null) {
      if (!Number.isFinite(entry.value) || entry.value < 0) {
        semanticErrors.push(
          `Stage budget value for ${entry.metricId} (${entry.condition}) must be finite and >= 0.`,
        );
      }
      if (entry.status === 'Not recorded') {
        semanticErrors.push(
          `Stage budget ${entry.metricId} (${entry.condition}) has status "Not recorded" but non-null value (${entry.value}).`,
        );
      }
    } else if (entry.status !== 'Not recorded') {
      semanticErrors.push(
        `Stage budget ${entry.metricId} (${entry.condition}) has status "${entry.status}" but null value.`,
      );
    }

    const trimmedUnit = entry.unit.trim();
    const existingUnit = unitByMetricId.get(entry.metricId);
    if (existingUnit === undefined) {
      unitByMetricId.set(entry.metricId, trimmedUnit);
    } else if (existingUnit !== trimmedUnit) {
      semanticErrors.push(
        `Unit mismatch for ${entry.metricId}: "${existingUnit}" vs "${trimmedUnit}".`,
      );
    }
  }

  // 5. Reconcile condition budgets against stageBudgets (per-run mean convention)
  semanticErrors.push(...reconcileConditionAndStageBudgets(data));

  if (semanticErrors.length > 0) {
    return {
      valid: false,
      data: null,
      errors: semanticErrors,
      provenanceState: {
        ...baseProvenance,
        schemaValid: true,
        internallyConsistentAndSupplied: false,
      },
    };
  }

  return {
    valid: true,
    data,
    errors: [],
    provenanceState: {
      schemaValid: true,
      internallyConsistentAndSupplied: true,
      provenanceAuthenticated: false,
      authenticationNote: baseProvenance.authenticationNote,
    },
  };
}
