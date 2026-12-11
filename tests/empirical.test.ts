import { describe, expect, it } from 'vitest';
import { EMPIRICAL_V2_SCHEMA_FIXTURE } from '../src/data/fixtures/empiricalV2Fixture';
import { validateEmpiricalV2Payload } from '../src/imports/empirical';

function cloneFixture() {
  return JSON.parse(JSON.stringify(EMPIRICAL_V2_SCHEMA_FIXTURE));
}

describe('vgcl.empirical.v2 Import Validator', () => {
  it('accepts a valid vgcl.empirical.v2 export while keeping provenanceAuthenticated false', () => {
    const res = validateEmpiricalV2Payload(
      JSON.stringify(EMPIRICAL_V2_SCHEMA_FIXTURE),
    );
    expect(res.valid).toBe(true);
    expect(res.provenanceState.schemaValid).toBe(true);
    expect(res.provenanceState.internallyConsistentAndSupplied).toBe(true);
    expect(res.provenanceState.provenanceAuthenticated).toBe(false);
  });

  it('rejects wrong schema version', () => {
    const payload = cloneFixture();
    payload.schemaVersion = 'vgcl.empirical.v1';
    const res = validateEmpiricalV2Payload(JSON.stringify(payload));
    expect(res.valid).toBe(false);
  });

  it('rejects invalid commit identifier', () => {
    const payload = cloneFixture();
    payload.experimentIdentity.commitSha = 'bad-sha';
    const res = validateEmpiricalV2Payload(JSON.stringify(payload));
    expect(res.valid).toBe(false);
  });

  it('rejects duplicate training seed entry', () => {
    const payload = cloneFixture();
    payload.conditions[1].trainingSeed = payload.conditions[0].trainingSeed;
    const res = validateEmpiricalV2Payload(JSON.stringify(payload));
    expect(res.valid).toBe(false);
  });

  it('rejects duplicate baseline cluster evaluation', () => {
    const payload = cloneFixture();
    payload.baselineEvaluations[1].evaluationCluster =
      payload.baselineEvaluations[0].evaluationCluster;
    const res = validateEmpiricalV2Payload(JSON.stringify(payload));
    expect(res.valid).toBe(false);
  });

  it('rejects unknown cluster identifier', () => {
    const payload = cloneFixture();
    payload.baselineEvaluations[0].evaluationCluster = 'C1';
    const res = validateEmpiricalV2Payload(JSON.stringify(payload));
    expect(res.valid).toBe(false);
  });

  it('rejects missing control arm', () => {
    const payload = cloneFixture();
    payload.conditions = payload.conditions.filter(
      (c: { policy: string }) => c.policy === 'failure_targeted',
    );
    payload.observations = payload.observations.filter(
      (o: { policy: string }) => o.policy === 'failure_targeted',
    );
    const res = validateEmpiricalV2Payload(JSON.stringify(payload));
    expect(res.valid).toBe(false);
  });

  it('rejects zero-trial denominators and successes > trials', () => {
    const payloadZero = cloneFixture();
    payloadZero.observations[0].trials = 0;
    expect(validateEmpiricalV2Payload(JSON.stringify(payloadZero)).valid).toBe(
      false,
    );

    const payloadExceeds = cloneFixture();
    payloadExceeds.observations[0].successes =
      payloadExceeds.observations[0].trials + 1;
    expect(
      validateEmpiricalV2Payload(JSON.stringify(payloadExceeds)).valid,
    ).toBe(false);
  });

  it('rejects invalid JSON, incomplete provenance, and oversized files', () => {
    expect(validateEmpiricalV2Payload('{broken json').valid).toBe(false);
    expect(validateEmpiricalV2Payload('{}', 6 * 1024 * 1024).valid).toBe(false);

    const payloadNoProv = cloneFixture();
    delete payloadNoProv.experimentIdentity.probePolicyHash;
    expect(
      validateEmpiricalV2Payload(JSON.stringify(payloadNoProv)).valid,
    ).toBe(false);
  });
});
