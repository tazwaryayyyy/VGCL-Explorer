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

  it('rejects wrong schema version and invalid commit identifier', () => {
    const badVer = cloneFixture();
    badVer.schemaVersion = 'vgcl.empirical.v1';
    expect(validateEmpiricalV2Payload(JSON.stringify(badVer)).valid).toBe(false);

    const badSha = cloneFixture();
    badSha.experimentIdentity.commitSha = 'bad-sha';
    expect(validateEmpiricalV2Payload(JSON.stringify(badSha)).valid).toBe(false);
  });

  it('rejects duplicate training seed entry and duplicate baseline cluster evaluation', () => {
    const dupSeed = cloneFixture();
    dupSeed.conditions[1].trainingSeed = dupSeed.conditions[0].trainingSeed;
    expect(validateEmpiricalV2Payload(JSON.stringify(dupSeed)).valid).toBe(false);

    const dupBase = cloneFixture();
    dupBase.baselineEvaluations[1].evaluationCluster =
      dupBase.baselineEvaluations[0].evaluationCluster;
    expect(validateEmpiricalV2Payload(JSON.stringify(dupBase)).valid).toBe(false);
  });

  it('rejects incomplete dataset coverage and missing baseline for an observation dataset', () => {
    const missingObs = cloneFixture();
    missingObs.observations.pop();
    expect(validateEmpiricalV2Payload(JSON.stringify(missingObs)).valid).toBe(false);

    const missingBaselineDataset = cloneFixture();
    missingBaselineDataset.observations[0].evaluationDataset = 'unmatched-dataset';
    expect(
      validateEmpiricalV2Payload(JSON.stringify(missingBaselineDataset)).valid,
    ).toBe(false);
  });

  it('supports multiple evaluationDatasets when each has complete 8-cluster baselines and observations', () => {
    const multi = cloneFixture();
    const secondBase = multi.baselineEvaluations.map((b: Record<string, unknown>) => ({
      ...b,
      evaluationDataset: 'holdout-eval-v2',
    }));
    const secondObs = multi.observations.map((o: Record<string, unknown>) => ({
      ...o,
      evaluationDataset: 'holdout-eval-v2',
    }));
    multi.baselineEvaluations.push(...secondBase);
    multi.observations.push(...secondObs);

    const res = validateEmpiricalV2Payload(JSON.stringify(multi));
    expect(res.valid).toBe(true);
  });

  it('rejects invalid stageBudget entries: negative value, status/null mismatch, duplicate entry, or unit mismatch', () => {
    const negBudget = cloneFixture();
    negBudget.stageBudgets[0].value = -5;
    expect(validateEmpiricalV2Payload(JSON.stringify(negBudget)).valid).toBe(false);

    const notRecNonNull = cloneFixture();
    notRecNonNull.stageBudgets[0].status = 'Not recorded';
    notRecNonNull.stageBudgets[0].value = 120;
    expect(validateEmpiricalV2Payload(JSON.stringify(notRecNonNull)).valid).toBe(false);

    const measuredNull = cloneFixture();
    measuredNull.stageBudgets[0].status = 'Measured';
    measuredNull.stageBudgets[0].value = null;
    expect(validateEmpiricalV2Payload(JSON.stringify(measuredNull)).valid).toBe(false);

    const dupBudget = cloneFixture();
    dupBudget.stageBudgets.push({ ...dupBudget.stageBudgets[0] });
    expect(validateEmpiricalV2Payload(JSON.stringify(dupBudget)).valid).toBe(false);

    const unitMismatch = cloneFixture();
    unitMismatch.stageBudgets[1].unit = 'requests';
    expect(validateEmpiricalV2Payload(JSON.stringify(unitMismatch)).valid).toBe(false);
  });

  it('rejects missing control arm, zero-trial denominators, successes > trials, and oversized files', () => {
    const noCtrl = cloneFixture();
    noCtrl.conditions = noCtrl.conditions.filter(
      (c: { policy: string }) => c.policy === 'failure_targeted',
    );
    noCtrl.observations = noCtrl.observations.filter(
      (o: { policy: string }) => o.policy === 'failure_targeted',
    );
    expect(validateEmpiricalV2Payload(JSON.stringify(noCtrl)).valid).toBe(false);

    const payloadZero = cloneFixture();
    payloadZero.observations[0].trials = 0;
    expect(validateEmpiricalV2Payload(JSON.stringify(payloadZero)).valid).toBe(false);

    const payloadExceeds = cloneFixture();
    payloadExceeds.observations[0].successes = payloadExceeds.observations[0].trials + 1;
    expect(validateEmpiricalV2Payload(JSON.stringify(payloadExceeds)).valid).toBe(false);

    expect(validateEmpiricalV2Payload('{broken json').valid).toBe(false);
    expect(validateEmpiricalV2Payload('{}', 6 * 1024 * 1024).valid).toBe(false);
  });
});
