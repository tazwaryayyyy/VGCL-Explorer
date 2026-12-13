import { describe, expect, it } from 'vitest';
import { EMPIRICAL_V3_SCHEMA_FIXTURE } from '../src/data/fixtures/empiricalV3Fixture';
import { validateEmpiricalV3Payload } from '../src/imports/empirical';

function cloneFixture() {
  return JSON.parse(JSON.stringify(EMPIRICAL_V3_SCHEMA_FIXTURE));
}

describe('vgcl.empirical.v3 Import Validator', () => {
  it('accepts a valid vgcl.empirical.v3 export while keeping provenanceAuthenticated false', () => {
    expect(EMPIRICAL_V3_SCHEMA_FIXTURE.experimentIdentity.commitSha).toBe(
      'f8e9bb1d5a2f0f1434f987de5dc9460d62099ece',
    );
    const res = validateEmpiricalV3Payload(
      JSON.stringify(EMPIRICAL_V3_SCHEMA_FIXTURE),
    );
    expect(res.valid).toBe(true);
    expect(res.provenanceState.schemaValid).toBe(true);
    expect(res.provenanceState.internallyConsistentAndSupplied).toBe(true);
    expect(res.provenanceState.provenanceAuthenticated).toBe(false);
  });

  it('rejects deprecated vgcl.empirical.v2 with migration notice and rejects short/invalid commitSha', () => {
    const oldV2 = cloneFixture();
    oldV2.schemaVersion = 'vgcl.empirical.v2';
    const v2Res = validateEmpiricalV3Payload(JSON.stringify(oldV2));
    expect(v2Res.valid).toBe(false);
    expect(v2Res.errors[0]).toContain('vgcl.empirical.v3');

    const badVer = cloneFixture();
    badVer.schemaVersion = 'vgcl.empirical.v1';
    expect(validateEmpiricalV3Payload(JSON.stringify(badVer)).valid).toBe(false);

    // 7-char abbreviated commit SHA is no longer accepted under v3
    const shortSha = cloneFixture();
    shortSha.experimentIdentity.commitSha = '00dd40b';
    expect(validateEmpiricalV3Payload(JSON.stringify(shortSha)).valid).toBe(false);

    const badSha = cloneFixture();
    badSha.experimentIdentity.commitSha = 'bad-sha';
    expect(validateEmpiricalV3Payload(JSON.stringify(badSha)).valid).toBe(false);
  });

  it('rejects unstructured string fineTuningConfig and invalid stage/metricId combinations', () => {
    const stringConfig = cloneFixture();
    stringConfig.experimentIdentity.fineTuningConfig = 'lora-r16-string';
    expect(validateEmpiricalV3Payload(JSON.stringify(stringConfig)).valid).toBe(false);

    const mismatchedStageMetric = cloneFixture();
    mismatchedStageMetric.stageBudgets[0].stage = 'fine_tuning'; // metricId is gen_attempts
    const mismatchRes = validateEmpiricalV3Payload(
      JSON.stringify(mismatchedStageMetric),
    );
    expect(mismatchRes.valid).toBe(false);
    expect(mismatchRes.errors.some((e) => e.includes('gen_attempts'))).toBe(true);
  });

  it('rejects duplicate training seed entry and duplicate baseline cluster evaluation', () => {
    const dupSeed = cloneFixture();
    dupSeed.conditions[1].trainingSeed = dupSeed.conditions[0].trainingSeed;
    expect(validateEmpiricalV3Payload(JSON.stringify(dupSeed)).valid).toBe(false);

    const dupBase = cloneFixture();
    dupBase.baselineEvaluations[1].evaluationCluster =
      dupBase.baselineEvaluations[0].evaluationCluster;
    expect(validateEmpiricalV3Payload(JSON.stringify(dupBase)).valid).toBe(false);
  });

  it('rejects incomplete dataset coverage and missing baseline for an observation dataset', () => {
    const missingObs = cloneFixture();
    missingObs.observations.pop();
    expect(validateEmpiricalV3Payload(JSON.stringify(missingObs)).valid).toBe(false);

    const missingBaselineDataset = cloneFixture();
    missingBaselineDataset.observations[0].evaluationDataset = 'unmatched-dataset';
    expect(
      validateEmpiricalV3Payload(JSON.stringify(missingBaselineDataset)).valid,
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

    const res = validateEmpiricalV3Payload(JSON.stringify(multi));
    expect(res.valid).toBe(true);
  });

  it('rejects invalid stageBudget entries: negative value, status/null mismatch, duplicate entry, or unit mismatch', () => {
    const negBudget = cloneFixture();
    negBudget.stageBudgets[0].value = -5;
    expect(validateEmpiricalV3Payload(JSON.stringify(negBudget)).valid).toBe(false);

    const notRecNonNull = cloneFixture();
    notRecNonNull.stageBudgets[0].status = 'Not recorded';
    notRecNonNull.stageBudgets[0].value = 120;
    expect(validateEmpiricalV3Payload(JSON.stringify(notRecNonNull)).valid).toBe(false);

    const measuredNull = cloneFixture();
    measuredNull.stageBudgets[0].status = 'Measured';
    measuredNull.stageBudgets[0].value = null;
    expect(validateEmpiricalV3Payload(JSON.stringify(measuredNull)).valid).toBe(false);

    const dupBudget = cloneFixture();
    dupBudget.stageBudgets.push({ ...dupBudget.stageBudgets[0] });
    expect(validateEmpiricalV3Payload(JSON.stringify(dupBudget)).valid).toBe(false);

    const unitMismatch = cloneFixture();
    unitMismatch.stageBudgets[1].unit = 'requests';
    expect(validateEmpiricalV3Payload(JSON.stringify(unitMismatch)).valid).toBe(false);
  });

  it('rejects missing control arm, zero-trial denominators, successes > trials, and unbypassable oversized payloads', () => {
    const noCtrl = cloneFixture();
    noCtrl.conditions = noCtrl.conditions.filter(
      (c: { policy: string }) => c.policy === 'failure_targeted',
    );
    noCtrl.observations = noCtrl.observations.filter(
      (o: { policy: string }) => o.policy === 'failure_targeted',
    );
    expect(validateEmpiricalV3Payload(JSON.stringify(noCtrl)).valid).toBe(false);

    const payloadZero = cloneFixture();
    payloadZero.observations[0].trials = 0;
    expect(validateEmpiricalV3Payload(JSON.stringify(payloadZero)).valid).toBe(false);

    const payloadExceeds = cloneFixture();
    payloadExceeds.observations[0].successes = payloadExceeds.observations[0].trials + 1;
    expect(validateEmpiricalV3Payload(JSON.stringify(payloadExceeds)).valid).toBe(false);

    expect(validateEmpiricalV3Payload('{broken json').valid).toBe(false);
    expect(validateEmpiricalV3Payload('{}', 6 * 1024 * 1024).valid).toBe(false);

    // Spoofing a tiny byteLength must NOT bypass actual UTF-8 payload byte check
    const hugePayload = ' '.repeat(5 * 1024 * 1024 + 64);
    expect(validateEmpiricalV3Payload(hugePayload, 10).valid).toBe(false);
  });

  it('reconciles condition summaries against stageBudgets (per-run mean convention) and rejects contradictions', () => {
    // 1. Both FT and UC arms match internally (120 attempts in conditions, 500 in stageBudgets;
    //    1,500,000 tokens in conditions, 2,000,000 in stageBudgets) -> must reject cross-representation disagreement
    const mismatchBoth = cloneFixture();
    mismatchBoth.stageBudgets.forEach((b: { metricId: string; value: number | null }) => {
      if (b.metricId === 'gen_attempts') b.value = 500;
      if (b.metricId === 'ft_tokens') b.value = 2000000;
    });
    const resBoth = validateEmpiricalV3Payload(JSON.stringify(mismatchBoth));
    expect(resBoth.valid).toBe(false);
    expect(resBoth.errors.some((e) => e.includes('Cross-representation mismatch') && e.includes('gen_attempts'))).toBe(true);
    expect(resBoth.errors.some((e) => e.includes('Cross-representation mismatch') && e.includes('ft_tokens'))).toBe(true);

    // 2. Submitting 3-seed sums (360 / 4,500,000 / 10.2) in stageBudgets when conditions list per-run budgets must reject with per-run mean explanation
    const sumInStage = cloneFixture();
    sumInStage.stageBudgets.forEach((b: { metricId: string; value: number | null }) => {
      if (b.metricId === 'gen_attempts') b.value = 360;
      if (b.metricId === 'ft_tokens') b.value = 4500000;
      if (b.metricId === 'ft_gpu_hours') b.value = 10.2;
    });
    const resSum = validateEmpiricalV3Payload(JSON.stringify(sumInStage));
    expect(resSum.valid).toBe(false);
    expect(resSum.errors.some((e) => e.includes('per-run mean'))).toBe(true);

    // 3. Recorded stageBudgets ft_gpu_hours while condition computeGpuHours is null -> must reject
    const nullCondGpu = cloneFixture();
    nullCondGpu.conditions[0].computeGpuHours = null;
    const resNullGpu = validateEmpiricalV3Payload(JSON.stringify(nullCondGpu));
    expect(resNullGpu.valid).toBe(false);
    expect(resNullGpu.errors.some((e) => e.includes('ft_gpu_hours'))).toBe(true);
  });
});
