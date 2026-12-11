import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import schemaJson from '../../schemas/vgcl.empirical.v2.schema.json';
import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import { EmpiricalRunV2, ProvenanceVerificationState } from '../types/vgcl';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validateSchema = ajv.compile(schemaJson);

export interface EmpiricalImportValidationResult {
  valid: boolean;
  data: EmpiricalRunV2 | null;
  errors: string[];
  provenanceState: ProvenanceVerificationState;
}

export function validateEmpiricalV2Payload(
  rawJson: string,
  byteLength?: number,
): EmpiricalImportValidationResult {
  const actualBytes =
    byteLength ?? new TextEncoder().encode(rawJson).length;

  const baseProvenance: ProvenanceVerificationState = {
    schemaValid: false,
    internallyConsistentAndSupplied: false,
    provenanceAuthenticated: false,
    authenticationNote:
      'Local browser validation checks schema and internal consistency only; remote provenance authentication requires independent upstream verification.',
  };

  if (actualBytes > MAX_IMPORT_BYTES) {
    return {
      valid: false,
      data: null,
      errors: [
        `Import exceeds maximum allowed size of ${MAX_IMPORT_BYTES / (1024 * 1024)} MB.`,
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

  const data = parsed as EmpiricalRunV2;
  const semanticErrors: string[] = [];

  // 1. Verify baselineEvaluations cover all 8 clusters without duplicates
  const seenBaseClusters = new Set<string>();
  for (const row of data.baselineEvaluations) {
    if (seenBaseClusters.has(row.evaluationCluster)) {
      semanticErrors.push(
        `Duplicate baseline evaluation cluster: ${row.evaluationCluster}.`,
      );
    }
    seenBaseClusters.add(row.evaluationCluster);
    if (!Number.isFinite(row.successes) || !Number.isFinite(row.trials)) {
      semanticErrors.push(
        `Non-finite baseline count in ${row.evaluationCluster}.`,
      );
    }
    if (row.successes > row.trials) {
      semanticErrors.push(
        `Baseline successes (${row.successes}) exceed trials (${row.trials}) in ${row.evaluationCluster}.`,
      );
    }
  }
  for (const requiredCluster of CANONICAL_CLUSTER_IDS) {
    if (!seenBaseClusters.has(requiredCluster)) {
      semanticErrors.push(
        `Missing baseline evaluation for canonical cluster ${requiredCluster}.`,
      );
    }
  }

  // 2. Verify conditions have both policies, non-duplicate (policy, trainingSeed, targetCluster), valid approvals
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

  // 3. Verify observations reference valid conditions, reject duplicates, check bounds
  const seenObsKeys = new Set<string>();
  for (const obs of data.observations) {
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

    const obsKey = `${obs.conditionId}::${obs.evaluationCluster}::${obs.evaluationDataset}`;
    if (seenObsKeys.has(obsKey)) {
      semanticErrors.push(
        `Duplicate observation for ${obs.conditionId} on ${obs.evaluationCluster} (${obs.evaluationDataset}).`,
      );
    }
    seenObsKeys.add(obsKey);
  }

  // 4. Reject non-finite stage budget values
  for (const entry of data.stageBudgets) {
    if (entry.value !== null && !Number.isFinite(entry.value)) {
      semanticErrors.push(
        `Non-finite stage budget value for ${entry.stage}/${entry.metricName}.`,
      );
    }
  }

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
