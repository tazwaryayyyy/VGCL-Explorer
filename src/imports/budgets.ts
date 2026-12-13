import {
  BudgetStageId,
  CanonicalBudgetMetricId,
  ClusterId,
  EmpiricalRunV3,
  EmpiricalStageBudgetEntry,
  MeasurementStatus,
  ParityAxisReport,
  ParityVerdict,
  StageBudgetMetric,
} from '../types/vgcl';

export const BUDGET_STAGE_ORDER: { id: BudgetStageId; label: string }[] = [
  { id: 'generation', label: 'Generation' },
  { id: 'syntax_retry', label: 'Syntax Retry' },
  { id: 'verification', label: 'Verification' },
  { id: 'deduplication', label: 'Deduplication' },
  { id: 'probing', label: 'Probing' },
  { id: 'ingestion', label: 'Ingestion' },
  { id: 'fine_tuning', label: 'Fine-tuning' },
  { id: 'evaluation', label: 'Evaluation' },
];

export const CANONICAL_STAGE_BY_METRIC_ID: Record<CanonicalBudgetMetricId, BudgetStageId> = {
  gen_attempts: 'generation',
  gen_api_calls: 'generation',
  gen_compute_time: 'generation',
  retry_calls: 'syntax_retry',
  retry_fallbacks: 'syntax_retry',
  verify_oracle_attempts: 'verification',
  verify_phase_a_passes: 'verification',
  verify_phase_b_passes: 'verification',
  verify_compute_time: 'verification',
  dedup_submissions: 'deduplication',
  dedup_rejections: 'deduplication',
  probe_inferences: 'probing',
  probe_compute_time: 'probing',
  ingest_primary_accepted: 'ingestion',
  ingest_auxiliary: 'ingestion',
  ingest_rejected: 'ingestion',
  ft_tokens: 'fine_tuning',
  ft_optimizer_steps: 'fine_tuning',
  ft_gpu_hours: 'fine_tuning',
  eval_examples: 'evaluation',
  eval_inferences: 'evaluation',
  eval_compute_time: 'evaluation',
};

/**
 * Default unrecorded resource ledger: no fabricated attempts, costs, or tokens.
 * Missing values remain null ("Not recorded").
 */
export function createUnrecordedBudgetLedger(): StageBudgetMetric[] {
  const rows: Omit<StageBudgetMetric, 'condition'>[] = [
    {
      id: 'gen_attempts',
      stage: 'generation',
      metricName: 'Candidate attempts',
      value: null,
      unit: 'attempts',
      status: 'Not recorded',
      source: 'PipelineMetrics (no run loaded)',
      measurementStage: 'Zone 1 · Generation',
    },
    {
      id: 'gen_api_calls',
      stage: 'generation',
      metricName: 'Generator API calls',
      value: null,
      unit: 'calls',
      status: 'Not recorded',
      source: 'PipelineMetrics (no run loaded)',
      measurementStage: 'Zone 1 · Generation',
    },
    {
      id: 'gen_compute_time',
      stage: 'generation',
      metricName: 'Generation compute time',
      value: null,
      unit: 'GPU-hrs',
      status: 'Not recorded',
      source: 'PipelineMetrics (no run loaded)',
      measurementStage: 'Zone 1 · Generation',
    },
    {
      id: 'retry_calls',
      stage: 'syntax_retry',
      metricName: 'Syntax retry calls',
      value: null,
      unit: 'calls',
      status: 'Not recorded',
      source: 'PipelineMetrics (no run loaded)',
      measurementStage: 'Zone 1 · Syntax Gate',
    },
    {
      id: 'retry_fallbacks',
      stage: 'syntax_retry',
      metricName: 'Fallback synthesis events',
      value: null,
      unit: 'events',
      status: 'Not recorded',
      source: 'PipelineMetrics (no run loaded)',
      measurementStage: 'Zone 1 · Syntax Gate',
    },
    {
      id: 'verify_oracle_attempts',
      stage: 'verification',
      metricName: 'Oracle attempts',
      value: null,
      unit: 'runs',
      status: 'Not recorded',
      source: 'oracle_refactor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'verify_phase_a_passes',
      stage: 'verification',
      metricName: 'Phase A passes',
      value: null,
      unit: 'passes',
      status: 'Not recorded',
      source: 'oracle_refactor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'verify_phase_b_passes',
      stage: 'verification',
      metricName: 'Phase B passes',
      value: null,
      unit: 'passes',
      status: 'Not recorded',
      source: 'oracle_refactor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'verify_compute_time',
      stage: 'verification',
      metricName: 'Verification compute time',
      value: null,
      unit: 'GPU-hrs',
      status: 'Not recorded',
      source: 'oracle_refactor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'dedup_submissions',
      stage: 'deduplication',
      metricName: 'Deduplication submissions',
      value: null,
      unit: 'candidates',
      status: 'Not recorded',
      source: 'cfg_dedup.py',
      measurementStage: 'Zone 1 · Deduplication',
    },
    {
      id: 'dedup_rejections',
      stage: 'deduplication',
      metricName: 'Deduplication rejections',
      value: null,
      unit: 'rejections',
      status: 'Not recorded',
      source: 'cfg_dedup.py',
      measurementStage: 'Zone 1 · Deduplication',
    },
    {
      id: 'probe_inferences',
      stage: 'probing',
      metricName: 'Probe inference count (1 greedy Pass@1 + 9 sampled, mixed Pass@10 union)',
      value: null,
      unit: 'completions',
      status: 'Not recorded',
      source: 'Remote probing worker',
      measurementStage: 'Zone 2 · Probing',
    },
    {
      id: 'probe_compute_time',
      stage: 'probing',
      metricName: 'Probing compute time',
      value: null,
      unit: 'GPU-hrs',
      status: 'Not recorded',
      source: 'Remote probing worker',
      measurementStage: 'Zone 2 · Probing',
    },
    {
      id: 'ingest_primary_accepted',
      stage: 'ingestion',
      metricName: 'Primary accepted records',
      value: null,
      unit: 'records',
      status: 'Not recorded',
      source: 'merge_probe_results.py',
      measurementStage: 'Zone 3 · Ingestion',
    },
    {
      id: 'ingest_auxiliary',
      stage: 'ingestion',
      metricName: 'Auxiliary fallback records',
      value: null,
      unit: 'records',
      status: 'Not recorded',
      source: 'merge_probe_results.py',
      measurementStage: 'Zone 3 · Ingestion',
    },
    {
      id: 'ingest_rejected',
      stage: 'ingestion',
      metricName: 'Rejected records',
      value: null,
      unit: 'records',
      status: 'Not recorded',
      source: 'merge_probe_results.py',
      measurementStage: 'Zone 3 · Ingestion',
    },
    {
      id: 'ft_tokens',
      stage: 'fine_tuning',
      metricName: 'Training tokens',
      value: null,
      unit: 'tokens',
      status: 'Not recorded',
      source: 'Pre-registered trainer',
      measurementStage: 'Zone 4 · Fine-Tuning',
    },
    {
      id: 'ft_optimizer_steps',
      stage: 'fine_tuning',
      metricName: 'Optimizer steps',
      value: null,
      unit: 'steps',
      status: 'Not recorded',
      source: 'Pre-registered trainer',
      measurementStage: 'Zone 4 · Fine-Tuning',
    },
    {
      id: 'ft_gpu_hours',
      stage: 'fine_tuning',
      metricName: 'Training GPU hours',
      value: null,
      unit: 'GPU-hrs',
      status: 'Not recorded',
      source: 'Pre-registered trainer',
      measurementStage: 'Zone 4 · Fine-Tuning',
    },
    {
      id: 'eval_examples',
      stage: 'evaluation',
      metricName: 'Evaluation examples',
      value: null,
      unit: 'examples',
      status: 'Not recorded',
      source: 'Pre-registered evaluator',
      measurementStage: 'Zone 4 · Evaluation',
    },
    {
      id: 'eval_inferences',
      stage: 'evaluation',
      metricName: 'Evaluation inference count',
      value: null,
      unit: 'completions',
      status: 'Not recorded',
      source: 'Pre-registered evaluator',
      measurementStage: 'Zone 4 · Evaluation',
    },
    {
      id: 'eval_compute_time',
      stage: 'evaluation',
      metricName: 'Evaluation compute time',
      value: null,
      unit: 'GPU-hrs',
      status: 'Not recorded',
      source: 'Pre-registered evaluator',
      measurementStage: 'Zone 4 · Evaluation',
    },
  ];

  return [
    ...rows.map((r) => ({ ...r, condition: 'failure_targeted' as const })),
    ...rows.map((r) => ({ ...r, condition: 'uniform_control' as const })),
  ];
}

/**
 * Explicitly tagged illustrative fixture demonstrating how Budget Parity Inspector
 * distinguishes Illustrative, Estimated, and Not recorded values. Never treated as real measured run data.
 */
export function createIllustrativeBudgetFixture(): StageBudgetMetric[] {
  const base = createUnrecordedBudgetLedger();
  const overrides: Partial<
    Record<
      CanonicalBudgetMetricId,
      {
        ft: number | null;
        uc: number | null;
        status: Extract<MeasurementStatus, 'Illustrative' | 'Estimated'>;
        note?: string;
      }
    >
  > = {
    gen_attempts: {
      ft: 120,
      uc: 120,
      status: 'Illustrative',
      note: 'Illustrative matched attempt budget (not a measured run)',
    },
    gen_api_calls: {
      ft: 254,
      uc: 248,
      status: 'Illustrative',
      note: 'Illustrative two-pass + retry calls',
    },
    retry_calls: { ft: 14, uc: 8, status: 'Illustrative' },
    retry_fallbacks: { ft: 3, uc: 2, status: 'Illustrative' },
    verify_oracle_attempts: { ft: 117, uc: 118, status: 'Illustrative' },
    verify_phase_a_passes: { ft: 98, uc: 101, status: 'Illustrative' },
    verify_phase_b_passes: { ft: 94, uc: 98, status: 'Illustrative' },
    dedup_submissions: { ft: 94, uc: 98, status: 'Illustrative' },
    dedup_rejections: { ft: 7, uc: 9, status: 'Illustrative' },
    probe_inferences: {
      ft: 957,
      uc: 979,
      status: 'Illustrative',
      note: 'Illustrative mixed-decoding probe completions (1 greedy T=0.0 + 9 sampled T=0.8, pass1 <= pass10)',
    },
    ingest_primary_accepted: {
      ft: 56,
      uc: 44,
      status: 'Illustrative',
      note: 'Illustrative primary curriculum admissions',
    },
    ingest_auxiliary: { ft: 3, uc: 2, status: 'Illustrative' },
    ingest_rejected: { ft: 35, uc: 52, status: 'Illustrative' },
    eval_compute_time: {
      ft: 0.42,
      uc: 0.42,
      status: 'Estimated',
      note: 'Estimated illustrative evaluation GPU-hrs assumption',
    },
  };

  return base.map((item) => {
    const ov = overrides[item.id];
    if (!ov) return item;
    return {
      ...item,
      value: item.condition === 'failure_targeted' ? ov.ft : ov.uc,
      status: ov.status,
      source: 'Illustrative Fixture (Not Measured Run)',
      assumptionNote: ov.note,
    };
  });
}

export function mapEmpiricalBudgetsToLedger(
  entries: EmpiricalStageBudgetEntry[],
): StageBudgetMetric[] {
  return entries.map((e) => ({
    id: e.metricId,
    stage: e.stage,
    condition: e.condition,
    metricName: e.metricName,
    value: e.value,
    unit: e.unit,
    status: e.status,
    source: e.source,
    measurementStage: e.stage,
    assumptionNote: e.notes,
  }));
}

function resolveMatchVerdict(
  s1: MeasurementStatus,
  s2: MeasurementStatus,
): Extract<ParityVerdict, 'Measured match' | 'Estimated match' | 'Illustrative match'> {
  if (s1 === 'Illustrative' || s2 === 'Illustrative') {
    return 'Illustrative match';
  }
  if (s1 === 'Estimated' || s2 === 'Estimated') {
    return 'Estimated match';
  }
  return 'Measured match';
}

function compareMetricPair(
  ft: StageBudgetMetric | undefined,
  uc: StageBudgetMetric | undefined,
  toleranceRatio: number,
  toleranceLabel: string,
): { verdict: ParityVerdict; ftText: string; ucText: string; detail: string; toleranceRule: string } {
  const ftVal = ft?.value ?? null;
  const ucVal = uc?.value ?? null;

  const ftText =
    ftVal === null ? 'Not recorded' : `${ftVal.toLocaleString()} ${ft?.unit ?? ''}`.trim();
  const ucText =
    ucVal === null ? 'Not recorded' : `${ucVal.toLocaleString()} ${uc?.unit ?? ''}`.trim();

  if (
    ft === undefined ||
    uc === undefined ||
    ftVal === null ||
    ucVal === null ||
    ft.status === 'Not recorded' ||
    uc.status === 'Not recorded'
  ) {
    return {
      verdict: 'Not established',
      ftText,
      ucText,
      detail: 'One or both experimental conditions lack recorded measurements.',
      toleranceRule: toleranceLabel,
    };
  }

  const ftUnit = ft.unit.trim();
  const ucUnit = uc.unit.trim();
  if (ftUnit !== ucUnit) {
    return {
      verdict: 'Mismatched',
      ftText,
      ucText,
      detail: `Incompatible units ("${ftUnit}" vs "${ucUnit}"); parity comparison rejected.`,
      toleranceRule: toleranceLabel,
    };
  }

  if (ftVal === ucVal) {
    return {
      verdict: resolveMatchVerdict(ft.status, uc.status),
      ftText,
      ucText,
      detail:
        toleranceRatio === 0
          ? `Exact equality (${ft.status} / ${uc.status}).`
          : `Exact equality within ${toleranceLabel} (${ft.status} / ${uc.status}).`,
      toleranceRule: toleranceLabel,
    };
  }

  const maxMag = Math.max(Math.abs(ftVal), Math.abs(ucVal));
  const diffRatio = Math.abs(ftVal - ucVal) / maxMag;

  if (toleranceRatio === 0) {
    return {
      verdict: 'Mismatched',
      ftText,
      ucText,
      detail: `Exact equality required; diverged by ${(diffRatio * 100).toFixed(1)}% (${ftVal} vs ${ucVal}).`,
      toleranceRule: toleranceLabel,
    };
  }

  if (diffRatio <= toleranceRatio) {
    return {
      verdict: resolveMatchVerdict(ft.status, uc.status),
      ftText,
      ucText,
      detail: `Within ${toleranceLabel} (diff ${(diffRatio * 100).toFixed(2)}%, ${ft.status} / ${uc.status}).`,
      toleranceRule: toleranceLabel,
    };
  }

  return {
    verdict: 'Mismatched',
    ftText,
    ucText,
    detail: `Observed divergence of ${(diffRatio * 100).toFixed(1)}% exceeds ${toleranceLabel}.`,
    toleranceRule: toleranceLabel,
  };
}

function formatContinuousToleranceLabel(toleranceRatio: number): string {
  if (toleranceRatio <= 0) {
    return 'Exact equality (no tolerance registered in upstream protocol)';
  }
  return `<= ${(toleranceRatio * 100).toFixed(1)}% (explicit override; not registered in upstream protocol)`;
}

function evaluateFiveStageComputeSum(
  metrics: StageBudgetMetric[],
  continuousComputeTolerance = 0,
): {
  verdict: ParityVerdict;
  ftText: string;
  ucText: string;
  detail: string;
  toleranceRule: string;
} {
  const requiredStages: { id: CanonicalBudgetMetricId; label: string }[] = [
    { id: 'gen_compute_time', label: 'Generation (gen_compute_time)' },
    { id: 'verify_compute_time', label: 'Verification (verify_compute_time)' },
    { id: 'probe_compute_time', label: 'Probing (probe_compute_time)' },
    { id: 'ft_gpu_hours', label: 'Fine-tuning (ft_gpu_hours)' },
    { id: 'eval_compute_time', label: 'Evaluation (eval_compute_time)' },
  ];

  const findComputeForId = (
    condition: 'failure_targeted' | 'uniform_control',
    id: CanonicalBudgetMetricId,
  ) => metrics.find((m) => m.condition === condition && m.id === id);

  const missingStages: string[] = [];
  const units = new Set<string>();
  const statuses: MeasurementStatus[] = [];
  let ftSum = 0;
  let ucSum = 0;

  for (const req of requiredStages) {
    const ft = findComputeForId('failure_targeted', req.id);
    const uc = findComputeForId('uniform_control', req.id);

    if (
      !ft ||
      !uc ||
      ft.value === null ||
      uc.value === null ||
      ft.status === 'Not recorded' ||
      uc.status === 'Not recorded'
    ) {
      missingStages.push(req.label);
      continue;
    }

    units.add(ft.unit.trim());
    units.add(uc.unit.trim());
    statuses.push(ft.status, uc.status);
    ftSum += ft.value;
    ucSum += uc.value;
  }

  const tol =
    Number.isFinite(continuousComputeTolerance) && continuousComputeTolerance > 0
      ? continuousComputeTolerance
      : 0;
  const toleranceRule = `${formatContinuousToleranceLabel(tol)} across 5 instrumented compute stages (excludes retry, dedup, ingestion)`;

  if (missingStages.length > 0) {
    return {
      verdict: 'Not established',
      ftText: 'Incomplete',
      ucText: 'Incomplete',
      detail: `Unrecorded compute stages: ${missingStages.join(', ')}. Parity across the 5 instrumented stages remains Not established.`,
      toleranceRule,
    };
  }

  if (units.size !== 1) {
    return {
      verdict: 'Not established',
      ftText: 'Incompatible units',
      ucText: 'Incompatible units',
      detail: `Compute stages report mixed units (${Array.from(units).join(', ')}); cannot sum 5-stage compute expenditure.`,
      toleranceRule,
    };
  }

  const unit = Array.from(units)[0];
  const ftText = `${Number(ftSum.toFixed(4)).toLocaleString()} ${unit}`;
  const ucText = `${Number(ucSum.toFixed(4)).toLocaleString()} ${unit}`;
  const diffRatio =
    ftSum === ucSum ? 0 : Math.abs(ftSum - ucSum) / Math.max(Math.abs(ftSum), Math.abs(ucSum));
  const effectiveTol = tol === 0 ? 1e-12 : tol;

  let verdict: ParityVerdict;
  if (diffRatio > effectiveTol) {
    verdict = 'Mismatched';
  } else if (statuses.includes('Illustrative')) {
    verdict = 'Illustrative match';
  } else if (statuses.includes('Estimated')) {
    verdict = 'Estimated match';
  } else {
    verdict = 'Measured match';
  }

  return {
    verdict,
    ftText,
    ucText,
    detail:
      diffRatio > effectiveTol
        ? tol === 0
          ? `Exact equality required (no tolerance registered in upstream protocol); 5-stage compute sum diverged by ${(diffRatio * 100).toFixed(1)}% (${ftText} vs ${ucText}).`
          : `5-stage instrumented compute sum diverges by ${(diffRatio * 100).toFixed(1)}% (exceeds ${(tol * 100).toFixed(1)}% override).`
        : tol === 0
          ? `Exact match across 5 instrumented compute stages (excludes retry, dedup, ingestion; ${statuses.join('/')}).`
          : `Summed across 5 instrumented compute stages (excludes retry, dedup, ingestion; diff ${(diffRatio * 100).toFixed(2)}%).`,
    toleranceRule,
  };
}

export interface EvaluateBudgetParityOptions {
  continuousComputeTolerance?: number;
}

export function evaluateBudgetParity(
  metrics: StageBudgetMetric[],
  options: EvaluateBudgetParityOptions = {},
): ParityAxisReport[] {
  const continuousComputeTolerance =
    typeof options.continuousComputeTolerance === 'number' &&
    Number.isFinite(options.continuousComputeTolerance) &&
    options.continuousComputeTolerance > 0
      ? options.continuousComputeTolerance
      : 0;

  const findPairById = (id: CanonicalBudgetMetricId) => ({
    ft: metrics.find((m) => m.condition === 'failure_targeted' && m.id === id),
    uc: metrics.find((m) => m.condition === 'uniform_control' && m.id === id),
  });

  const attempts = findPairById('gen_attempts');
  const attemptsRes = compareMetricPair(attempts.ft, attempts.uc, 0, 'Exact equality');

  const verify = findPairById('verify_oracle_attempts');
  const verifyRes = compareMetricPair(verify.ft, verify.uc, 0, 'Exact equality');

  const probe = findPairById('probe_inferences');
  const probeRes = compareMetricPair(probe.ft, probe.uc, 0, 'Exact equality');

  const tokens = findPairById('ft_tokens');
  const tokensRes = compareMetricPair(tokens.ft, tokens.uc, 0, 'Exact equality');

  const steps = findPairById('ft_optimizer_steps');
  const stepsRes = compareMetricPair(steps.ft, steps.uc, 0, 'Exact equality');

  const gpu = findPairById('ft_gpu_hours');
  const gpuRes = compareMetricPair(
    gpu.ft,
    gpu.uc,
    continuousComputeTolerance,
    formatContinuousToleranceLabel(continuousComputeTolerance),
  );

  const fiveStageComputeRes = evaluateFiveStageComputeSum(
    metrics,
    continuousComputeTolerance,
  );

  return [
    {
      id: 'parity_attempts',
      axisName: '1. Candidate Attempts',
      targetedSummary: attemptsRes.ftText,
      uniformSummary: attemptsRes.ucText,
      verdict: attemptsRes.verdict,
      rationale: attemptsRes.detail,
      toleranceRule: attemptsRes.toleranceRule,
    },
    {
      id: 'parity_verification',
      axisName: '2. Verification Workload (Oracle Attempts)',
      targetedSummary: verifyRes.ftText,
      uniformSummary: verifyRes.ucText,
      verdict: verifyRes.verdict,
      rationale: verifyRes.detail,
      toleranceRule: verifyRes.toleranceRule,
    },
    {
      id: 'parity_probing',
      axisName: '3. Base-Model Probing Workload',
      targetedSummary: probeRes.ftText,
      uniformSummary: probeRes.ucText,
      verdict: probeRes.verdict,
      rationale: probeRes.detail,
      toleranceRule: probeRes.toleranceRule,
    },
    {
      id: 'parity_tokens',
      axisName: '4. Training-Token Budget',
      targetedSummary: tokensRes.ftText,
      uniformSummary: tokensRes.ucText,
      verdict: tokensRes.verdict,
      rationale: tokensRes.detail,
      toleranceRule: tokensRes.toleranceRule,
    },
    {
      id: 'parity_optimizer',
      axisName: '5. Optimizer Workload',
      targetedSummary: stepsRes.ftText,
      uniformSummary: stepsRes.ucText,
      verdict: stepsRes.verdict,
      rationale: stepsRes.detail,
      toleranceRule: stepsRes.toleranceRule,
    },
    {
      id: 'parity_gpu_hours',
      axisName: '6. Fine-Tuning GPU Hours',
      targetedSummary: gpuRes.ftText,
      uniformSummary: gpuRes.ucText,
      verdict: gpuRes.verdict,
      rationale: gpuRes.detail,
      toleranceRule: gpuRes.toleranceRule,
    },
    {
      id: 'parity_total_compute',
      axisName: '7. Sum of Five Instrumented Compute Stages',
      targetedSummary: fiveStageComputeRes.ftText,
      uniformSummary: fiveStageComputeRes.ucText,
      verdict: fiveStageComputeRes.verdict,
      rationale: fiveStageComputeRes.detail,
      toleranceRule: fiveStageComputeRes.toleranceRule,
    },
  ];
}

export const EMPIRICAL_STAGE_BUDGET_AGGREGATION_CONVENTION = 'per_run_mean' as const;

function nearlyEqual(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

/**
 * Reconciles condition-level summaries (`conditions`) against stage-level ledger entries (`stageBudgets`).
 *
 * Aggregation convention (`per_run_mean`):
 * Because `vgcl.empirical.v3.stageBudgets` stores a single entry per `(metricId, condition)` policy arm
 * without per-seed or per-intervention breakdown, each `stageBudgets` entry represents the PER-RUN
 * (per-seed mean) budget for that policy arm—NOT the multi-seed sum across runs.
 *
 * Reconciled pairs:
 * - `conditions[].candidateAttempts` <-> `stageBudgets[gen_attempts]`
 * - `conditions[].trainingTokens`    <-> `stageBudgets[ft_tokens]`
 * - `conditions[].computeGpuHours`   <-> `stageBudgets[ft_gpu_hours]`
 */
export function reconcileConditionAndStageBudgets(
  run: EmpiricalRunV3,
  activeIntervention?: ClusterId,
): string[] {
  const issues: string[] = [];
  const policies: ('failure_targeted' | 'uniform_control')[] = [
    'failure_targeted',
    'uniform_control',
  ];

  for (const policy of policies) {
    const conds = run.conditions.filter((c) => {
      if (c.policy !== policy) return false;
      if (policy === 'failure_targeted' && activeIntervention !== undefined) {
        return c.targetCluster === activeIntervention;
      }
      return true;
    });
    if (conds.length === 0) continue;

    // 1. candidateAttempts <-> gen_attempts
    const attemptsSum = conds.reduce((acc, c) => acc + c.candidateAttempts, 0);
    const attemptsMean = attemptsSum / conds.length;
    const genAttemptsEntry = run.stageBudgets.find(
      (e) => e.condition === policy && e.metricId === 'gen_attempts',
    );
    if (genAttemptsEntry) {
      if (genAttemptsEntry.value === null) {
        issues.push(
          `Cross-representation mismatch for ${policy} gen_attempts: conditions report candidateAttempts (per-run mean ${Number(attemptsMean.toFixed(6))}), whereas stageBudgets gen_attempts is Not recorded (null).`,
        );
      } else if (!nearlyEqual(genAttemptsEntry.value, attemptsMean)) {
        issues.push(
          `Cross-representation mismatch for ${policy} gen_attempts: stageBudgets reports ${genAttemptsEntry.value}, whereas per-run mean of condition candidateAttempts is ${Number(attemptsMean.toFixed(6))} (sum ${attemptsSum} across ${conds.length} condition(s); stageBudgets represent per-run mean values).`,
        );
      }
    }

    // 2. trainingTokens <-> ft_tokens
    const ftTokensEntry = run.stageBudgets.find(
      (e) => e.condition === policy && e.metricId === 'ft_tokens',
    );
    if (ftTokensEntry) {
      const nonNullTokens = conds
        .map((c) => c.trainingTokens)
        .filter((v): v is number => v !== null && Number.isFinite(v));
      const nullTokenCount = conds.length - nonNullTokens.length;

      if (ftTokensEntry.value !== null) {
        if (nullTokenCount > 0) {
          issues.push(
            `Cross-representation mismatch for ${policy} ft_tokens: stageBudgets records ${ftTokensEntry.value}, whereas ${nullTokenCount} of ${conds.length} condition(s) have null trainingTokens.`,
          );
        } else {
          const tokensSum = nonNullTokens.reduce((acc, v) => acc + v, 0);
          const tokensMean = tokensSum / nonNullTokens.length;
          if (!nearlyEqual(ftTokensEntry.value, tokensMean)) {
            issues.push(
              `Cross-representation mismatch for ${policy} ft_tokens: stageBudgets reports ${ftTokensEntry.value}, whereas per-run mean of condition trainingTokens is ${Number(tokensMean.toFixed(6))} (sum ${tokensSum} across ${conds.length} condition(s); stageBudgets represent per-run mean values).`,
            );
          }
        }
      } else if (nonNullTokens.length > 0) {
        issues.push(
          `Cross-representation mismatch for ${policy} ft_tokens: ${nonNullTokens.length} condition(s) record trainingTokens, whereas stageBudgets ft_tokens is Not recorded (null).`,
        );
      }
    }

    // 3. computeGpuHours <-> ft_gpu_hours
    const ftGpuEntry = run.stageBudgets.find(
      (e) => e.condition === policy && e.metricId === 'ft_gpu_hours',
    );
    if (ftGpuEntry) {
      const nonNullGpu = conds
        .map((c) => c.computeGpuHours)
        .filter((v): v is number => v !== null && Number.isFinite(v));
      const nullGpuCount = conds.length - nonNullGpu.length;

      if (ftGpuEntry.value !== null) {
        if (nullGpuCount > 0) {
          issues.push(
            `Cross-representation mismatch for ${policy} ft_gpu_hours: stageBudgets records ${ftGpuEntry.value}, whereas ${nullGpuCount} of ${conds.length} condition(s) have null computeGpuHours.`,
          );
        } else {
          const gpuSum = nonNullGpu.reduce((acc, v) => acc + v, 0);
          const gpuMean = gpuSum / nonNullGpu.length;
          if (!nearlyEqual(ftGpuEntry.value, gpuMean)) {
            issues.push(
              `Cross-representation mismatch for ${policy} ft_gpu_hours: stageBudgets reports ${ftGpuEntry.value}, whereas per-run mean of condition computeGpuHours is ${Number(gpuMean.toFixed(6))} (sum ${Number(gpuSum.toFixed(6))} across ${conds.length} condition(s); stageBudgets represent per-run mean values).`,
            );
          }
        }
      } else if (nonNullGpu.length > 0) {
        issues.push(
          `Cross-representation mismatch for ${policy} ft_gpu_hours: ${nonNullGpu.length} condition(s) record computeGpuHours, whereas stageBudgets ft_gpu_hours is Not recorded (null).`,
        );
      }
    }
  }

  return issues;
}

export interface EmpiricalBudgetComplianceResult {
  passed: boolean;
  axes: ParityAxisReport[];
  issues: string[];
  conditionTotals: {
    ftConditions: number;
    ucConditions: number;
    ftCandidateAttempts: number;
    ucCandidateAttempts: number;
    ftTrainingTokens: number | null;
    ucTrainingTokens: number | null;
    ftComputeGpuHours: number | null;
    ucComputeGpuHours: number | null;
  };
}

/**
 * Verifies measured identical-budget prerequisites across BOTH condition-level summaries
 * (candidateAttempts, trainingTokens, computeGpuHours) and all 7 canonical stage-budget axes,
 * including cross-representation reconciliation between `conditions` and `stageBudgets`.
 * Missing (null / Not recorded), Estimated, Illustrative, Mismatched, or contradictory entries never pass.
 */
export function evaluateEmpiricalBudgetCompliance(
  run: EmpiricalRunV3,
  activeIntervention: ClusterId,
  options: EvaluateBudgetParityOptions = {},
): EmpiricalBudgetComplianceResult {
  const continuousComputeTolerance =
    typeof options.continuousComputeTolerance === 'number' &&
    Number.isFinite(options.continuousComputeTolerance) &&
    options.continuousComputeTolerance > 0
      ? options.continuousComputeTolerance
      : 0;

  const ftConds = run.conditions.filter(
    (c) => c.policy === 'failure_targeted' && c.targetCluster === activeIntervention,
  );
  const ucConds = run.conditions.filter((c) => c.policy === 'uniform_control');

  const issues: string[] = [];

  if (ftConds.length === 0 || ucConds.length === 0) {
    issues.push(
      `Missing active condition summaries (FT=${ftConds.length} for ${activeIntervention}, UC=${ucConds.length}).`,
    );
  } else if (ftConds.length !== ucConds.length) {
    issues.push(
      `Unequal condition counts (${ftConds.length} FT vs ${ucConds.length} UC).`,
    );
  }

  const ftAttempts = ftConds.reduce((sum, c) => sum + c.candidateAttempts, 0);
  const ucAttempts = ucConds.reduce((sum, c) => sum + c.candidateAttempts, 0);
  if (ftConds.length > 0 && ucConds.length > 0 && ftAttempts !== ucAttempts) {
    issues.push(
      `Condition candidateAttempts mismatch (FT total ${ftAttempts} vs UC total ${ucAttempts}).`,
    );
  }

  const ftMissingTokens = ftConds.filter(
    (c) => c.trainingTokens === null || !Number.isFinite(c.trainingTokens),
  );
  const ucMissingTokens = ucConds.filter(
    (c) => c.trainingTokens === null || !Number.isFinite(c.trainingTokens),
  );
  let ftTrainingTokens: number | null = null;
  let ucTrainingTokens: number | null = null;

  if (ftMissingTokens.length > 0 || ucMissingTokens.length > 0) {
    issues.push(
      `Condition trainingTokens missing/unrecorded (${ftMissingTokens.length} FT, ${ucMissingTokens.length} UC).`,
    );
  } else if (ftConds.length > 0 && ucConds.length > 0) {
    ftTrainingTokens = ftConds.reduce((sum, c) => sum + (c.trainingTokens ?? 0), 0);
    ucTrainingTokens = ucConds.reduce((sum, c) => sum + (c.trainingTokens ?? 0), 0);
    if (ftTrainingTokens !== ucTrainingTokens) {
      issues.push(
        `Condition trainingTokens mismatch (FT total ${ftTrainingTokens.toLocaleString()} vs UC total ${ucTrainingTokens.toLocaleString()}).`,
      );
    }
  }

  const ftMissingGpu = ftConds.filter(
    (c) => c.computeGpuHours === null || !Number.isFinite(c.computeGpuHours),
  );
  const ucMissingGpu = ucConds.filter(
    (c) => c.computeGpuHours === null || !Number.isFinite(c.computeGpuHours),
  );
  let ftComputeGpuHours: number | null = null;
  let ucComputeGpuHours: number | null = null;

  if (ftMissingGpu.length > 0 || ucMissingGpu.length > 0) {
    issues.push(
      `Condition computeGpuHours missing/unrecorded (${ftMissingGpu.length} FT, ${ucMissingGpu.length} UC).`,
    );
  } else if (ftConds.length > 0 && ucConds.length > 0) {
    ftComputeGpuHours = ftConds.reduce((sum, c) => sum + (c.computeGpuHours ?? 0), 0);
    ucComputeGpuHours = ucConds.reduce((sum, c) => sum + (c.computeGpuHours ?? 0), 0);
    const gpuDiffRatio =
      ftComputeGpuHours === ucComputeGpuHours
        ? 0
        : Math.abs(ftComputeGpuHours - ucComputeGpuHours) /
          Math.max(Math.abs(ftComputeGpuHours), Math.abs(ucComputeGpuHours));
    const effectiveGpuTol =
      continuousComputeTolerance === 0 ? 1e-12 : continuousComputeTolerance;
    if (gpuDiffRatio > effectiveGpuTol) {
      issues.push(
        `Condition computeGpuHours mismatch (FT total ${ftComputeGpuHours.toFixed(4)} vs UC total ${ucComputeGpuHours.toFixed(4)} GPU-hrs).`,
      );
    }
  }

  // Also check per-seed parity when matching seeds exist in both arms so hidden seed imbalances cannot cancel in sums.
  const ucBySeed = new Map(ucConds.map((c) => [c.trainingSeed, c]));
  for (const ft of ftConds) {
    const uc = ucBySeed.get(ft.trainingSeed);
    if (!uc) continue;
    if (ft.candidateAttempts !== uc.candidateAttempts) {
      issues.push(
        `Seed ${ft.trainingSeed} candidateAttempts mismatch (${ft.candidateAttempts} FT vs ${uc.candidateAttempts} UC).`,
      );
    }
    if (
      ft.trainingTokens !== null &&
      uc.trainingTokens !== null &&
      ft.trainingTokens !== uc.trainingTokens
    ) {
      issues.push(
        `Seed ${ft.trainingSeed} trainingTokens mismatch (${ft.trainingTokens} FT vs ${uc.trainingTokens} UC).`,
      );
    }
    if (ft.computeGpuHours !== null && uc.computeGpuHours !== null) {
      const seedGpuDiff =
        ft.computeGpuHours === uc.computeGpuHours
          ? 0
          : Math.abs(ft.computeGpuHours - uc.computeGpuHours) /
            Math.max(Math.abs(ft.computeGpuHours), Math.abs(uc.computeGpuHours));
      const effectiveTol =
        continuousComputeTolerance === 0 ? 1e-12 : continuousComputeTolerance;
      if (seedGpuDiff > effectiveTol) {
        issues.push(
          `Seed ${ft.trainingSeed} computeGpuHours mismatch (${ft.computeGpuHours} FT vs ${uc.computeGpuHours} UC).`,
        );
      }
    }
  }

  // Reconcile condition summaries against stageBudgets under per_run_mean convention
  issues.push(...reconcileConditionAndStageBudgets(run, activeIntervention));

  const axes = evaluateBudgetParity(mapEmpiricalBudgetsToLedger(run.stageBudgets), {
    continuousComputeTolerance,
  });
  for (const axis of axes) {
    if (axis.verdict !== 'Measured match') {
      issues.push(
        `Stage budget "${axis.axisName}" is ${axis.verdict} (requires Measured match).`,
      );
    }
  }

  return {
    passed: issues.length === 0,
    axes,
    issues,
    conditionTotals: {
      ftConditions: ftConds.length,
      ucConditions: ucConds.length,
      ftCandidateAttempts: ftAttempts,
      ucCandidateAttempts: ucAttempts,
      ftTrainingTokens,
      ucTrainingTokens,
      ftComputeGpuHours,
      ucComputeGpuHours,
    },
  };
}
