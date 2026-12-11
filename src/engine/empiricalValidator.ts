import { ClusterId, EmpiricalRunExport } from '../types/vgcl';

const VALID_CLUSTERS: ClusterId[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'];

export interface EmpiricalValidationResult {
  valid: boolean;
  data: EmpiricalRunExport | null;
  errors: string[];
}

export function validateEmpiricalExport(rawJson: string): EmpiricalValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      valid: false,
      data: null,
      errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse'}`],
    };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      valid: false,
      data: null,
      errors: ['Root payload must be a JSON object.'],
    };
  }

  const obj = parsed as Record<string, unknown>;
  const errors: string[] = [];

  if (obj.schemaVersion !== 'vgcl.empirical.v1') {
    errors.push('Expected "schemaVersion" to equal "vgcl.empirical.v1".');
  }
  if (typeof obj.runId !== 'string' || obj.runId.trim().length === 0) {
    errors.push('Missing non-empty string field "runId".');
  }
  if (obj.status !== 'validated') {
    errors.push('Only runs with "status": "validated" are eligible for empirical inspection.');
  }

  if (typeof obj.provenance !== 'object' || obj.provenance === null) {
    errors.push('Missing "provenance" object with source repository and commit metadata.');
  } else {
    const prov = obj.provenance as Record<string, unknown>;
    if (typeof prov.sourceRepository !== 'string' || !prov.sourceRepository.trim()) {
      errors.push('Missing "provenance.sourceRepository".');
    }
    if (typeof prov.commitSha !== 'string' || !prov.commitSha.trim()) {
      errors.push('Missing "provenance.commitSha".');
    }
    if (typeof prov.experimentFreezeRef !== 'string' || !prov.experimentFreezeRef.trim()) {
      errors.push('Missing "provenance.experimentFreezeRef".');
    }
    if (typeof prov.exportedAt !== 'string' || !prov.exportedAt.trim()) {
      errors.push('Missing "provenance.exportedAt".');
    }
  }

  if (!Array.isArray(obj.budgets) || obj.budgets.length < 2) {
    errors.push('Expected "budgets" array with both Failure-Targeted and Uniform Control records.');
  }

  if (!Array.isArray(obj.clusterEvaluations) || obj.clusterEvaluations.length === 0) {
    errors.push('Expected non-empty "clusterEvaluations" array.');
  } else {
    obj.clusterEvaluations.forEach((entry, idx) => {
      if (typeof entry !== 'object' || entry === null) {
        errors.push(`clusterEvaluations[${idx}] must be an object.`);
        return;
      }
      const row = entry as Record<string, unknown>;
      if (!VALID_CLUSTERS.includes(row.clusterId as ClusterId)) {
        errors.push(`clusterEvaluations[${idx}].clusterId must be one of C1–C8.`);
      }
      for (const field of ['baselinePassRate', 'failureTargetedPassRate', 'uniformControlPassRate']) {
        const val = row[field];
        if (typeof val !== 'number' || Number.isNaN(val) || val < 0 || val > 1) {
          errors.push(`clusterEvaluations[${idx}].${field} must be a number between 0 and 1.`);
        }
      }
      if (typeof row.sampleCount !== 'number' || row.sampleCount <= 0) {
        errors.push(`clusterEvaluations[${idx}].sampleCount must be a positive number.`);
      }
    });
  }

  if (errors.length > 0) {
    return { valid: false, data: null, errors };
  }

  return {
    valid: true,
    data: obj as unknown as EmpiricalRunExport,
    errors: [],
  };
}
