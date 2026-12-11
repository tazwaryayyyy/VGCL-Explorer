import {
  BudgetStageId,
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
      id: 'gen_latency',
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
      id: 'verify_oracle',
      stage: 'verification',
      metricName: 'Oracle attempts',
      value: null,
      unit: 'runs',
      status: 'Not recorded',
      source: 'oracle_refactor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'verify_phase_ab',
      stage: 'verification',
      metricName: 'Phase A & B passes',
      value: null,
      unit: 'passes',
      status: 'Not recorded',
      source: 'oracle_refactor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'verify_exec_time',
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
      id: 'probe_inference',
      stage: 'probing',
      metricName: 'Probe inference count (Pass@1 + Pass@10)',
      value: null,
      unit: 'completions',
      status: 'Not recorded',
      source: 'Remote probing worker',
      measurementStage: 'Zone 2 · Probing',
    },
    {
      id: 'probe_time',
      stage: 'probing',
      metricName: 'Probing compute time',
      value: null,
      unit: 'GPU-hrs',
      status: 'Not recorded',
      source: 'Remote probing worker',
      measurementStage: 'Zone 2 · Probing',
    },
    {
      id: 'ingest_accepted',
      stage: 'ingestion',
      metricName: 'Primary accepted records',
      value: null,
      unit: 'records',
      status: 'Not recorded',
      source: 'merge_probe_results.py',
      measurementStage: 'Zone 3 · Ingestion',
    },
    {
      id: 'ingest_aux',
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
      id: 'ft_steps',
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
      id: 'eval_compute',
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
  const overrides: Record<
    string,
    {
      ft: number | null;
      uc: number | null;
      status: Extract<MeasurementStatus, 'Illustrative' | 'Estimated'>;
      note?: string;
    }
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
    verify_oracle: { ft: 117, uc: 118, status: 'Illustrative' },
    verify_phase_ab: { ft: 94, uc: 98, status: 'Illustrative' },
    dedup_submissions: { ft: 94, uc: 98, status: 'Illustrative' },
    dedup_rejections: { ft: 7, uc: 9, status: 'Illustrative' },
    probe_inference: {
      ft: 957,
      uc: 979,
      status: 'Illustrative',
      note: 'Illustrative Pass@1 + Pass@10 completions',
    },
    ingest_accepted: {
      ft: 56,
      uc: 44,
      status: 'Illustrative',
      note: 'Illustrative primary curriculum admissions',
    },
    ingest_aux: { ft: 3, uc: 2, status: 'Illustrative' },
    ingest_rejected: { ft: 35, uc: 52, status: 'Illustrative' },
    eval_compute: {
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
  return entries.map((e, idx) => ({
    id: `emp_${idx}_${e.stage}_${e.metricName}`,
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

  if (toleranceRatio === 0) {
    if (ftVal === ucVal) {
      return {
        verdict: resolveMatchVerdict(ft.status, uc.status),
        ftText,
        ucText,
        detail: `Exact equality (${ft.status} / ${uc.status}).`,
        toleranceRule: toleranceLabel,
      };
    }
    const maxMag = Math.max(Math.abs(ftVal), Math.abs(ucVal), 1);
    const diffRatio = Math.abs(ftVal - ucVal) / maxMag;
    return {
      verdict: 'Mismatched',
      ftText,
      ucText,
      detail: `Exact equality required; diverged by ${(diffRatio * 100).toFixed(1)}% (${ftVal} vs ${ucVal}).`,
      toleranceRule: toleranceLabel,
    };
  }

  const maxMag = Math.max(Math.abs(ftVal), Math.abs(ucVal), 1);
  const diffRatio = Math.abs(ftVal - ucVal) / maxMag;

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

function evaluateTotalEndToEndCompute(metrics: StageBudgetMetric[]): {
  verdict: ParityVerdict;
  ftText: string;
  ucText: string;
  detail: string;
  toleranceRule: string;
} {
  const requiredStages: { stage: BudgetStageId; label: string; keywords: string[] }[] = [
    { stage: 'generation', label: 'Generation', keywords: ['compute', 'gpu', 'latency'] },
    { stage: 'verification', label: 'Verification', keywords: ['compute', 'gpu', 'execution time'] },
    { stage: 'probing', label: 'Probing', keywords: ['compute', 'gpu', 'wall-clock'] },
    { stage: 'fine_tuning', label: 'Fine-tuning', keywords: ['gpu', 'compute'] },
    { stage: 'evaluation', label: 'Evaluation', keywords: ['compute', 'gpu', 'cost'] },
  ];

  const findComputeForStage = (
    condition: 'failure_targeted' | 'uniform_control',
    stage: BudgetStageId,
    keywords: string[],
  ) =>
    metrics.find(
      (m) =>
        m.condition === condition &&
        m.stage === stage &&
        keywords.some((kw) => m.metricName.toLowerCase().includes(kw)),
    );

  const missingStages: string[] = [];
  const units = new Set<string>();
  const statuses: MeasurementStatus[] = [];
  let ftSum = 0;
  let ucSum = 0;

  for (const req of requiredStages) {
    const ft = findComputeForStage('failure_targeted', req.stage, req.keywords);
    const uc = findComputeForStage('uniform_control', req.stage, req.keywords);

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

  const toleranceRule = '<= 2% across all 5 compute stages in compatible units';

  if (missingStages.length > 0) {
    return {
      verdict: 'Not established',
      ftText: 'Incomplete',
      ucText: 'Incomplete',
      detail: `Unrecorded compute stages: ${missingStages.join(', ')}. End-to-end parity remains Not established.`,
      toleranceRule,
    };
  }

  if (units.size !== 1) {
    return {
      verdict: 'Not established',
      ftText: 'Incompatible units',
      ucText: 'Incompatible units',
      detail: `Compute stages report mixed units (${Array.from(units).join(', ')}); cannot sum end-to-end expenditure.`,
      toleranceRule,
    };
  }

  const unit = Array.from(units)[0];
  const ftRounded = Number(ftSum.toFixed(4));
  const ucRounded = Number(ucSum.toFixed(4));
  const ftText = `${ftRounded.toLocaleString()} ${unit}`;
  const ucText = `${ucRounded.toLocaleString()} ${unit}`;
  const maxMag = Math.max(Math.abs(ftRounded), Math.abs(ucRounded), 1e-9);
  const diffRatio = Math.abs(ftRounded - ucRounded) / maxMag;

  let verdict: ParityVerdict;
  if (diffRatio > 0.02) {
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
      diffRatio > 0.02
        ? `End-to-end compute diverges by ${(diffRatio * 100).toFixed(1)}% across 5 stages.`
        : `Summed across all 5 compute stages (diff ${(diffRatio * 100).toFixed(2)}%).`,
    toleranceRule,
  };
}

export function evaluateBudgetParity(metrics: StageBudgetMetric[]): ParityAxisReport[] {
  const findPair = (stage: BudgetStageId, nameParts: string[]) => {
    const matchName = (m: StageBudgetMetric) =>
      nameParts.some((p) => m.metricName.toLowerCase().includes(p.toLowerCase()));
    const ft = metrics.find(
      (m) => m.condition === 'failure_targeted' && m.stage === stage && matchName(m),
    );
    const uc = metrics.find(
      (m) => m.condition === 'uniform_control' && m.stage === stage && matchName(m),
    );
    return { ft, uc };
  };

  const attempts = findPair('generation', ['candidate attempts', 'attempts']);
  const attemptsRes = compareMetricPair(attempts.ft, attempts.uc, 0, 'Exact equality');

  const verify = findPair('verification', ['oracle attempts', 'phase a & b']);
  const verifyRes = compareMetricPair(verify.ft, verify.uc, 0, 'Exact equality');

  const probe = findPair('probing', ['probe inference', 'inference']);
  const probeRes = compareMetricPair(probe.ft, probe.uc, 0.02, '<= 2% tolerance');

  const tokens = findPair('fine_tuning', ['training tokens', 'tokens']);
  const tokensRes = compareMetricPair(tokens.ft, tokens.uc, 0, 'Exact equality');

  const steps = findPair('fine_tuning', ['optimizer steps', 'optimizer']);
  const stepsRes = compareMetricPair(steps.ft, steps.uc, 0, 'Exact equality');

  const gpu = findPair('fine_tuning', ['training gpu hours', 'gpu']);
  const gpuRes = compareMetricPair(gpu.ft, gpu.uc, 0.02, '<= 2% measurement tolerance');

  const totalComputeRes = evaluateTotalEndToEndCompute(metrics);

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
      axisName: '2. Verification Workload',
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
      axisName: '7. Total Recorded End-to-End Compute',
      targetedSummary: totalComputeRes.ftText,
      uniformSummary: totalComputeRes.ucText,
      verdict: totalComputeRes.verdict,
      rationale: totalComputeRes.detail,
      toleranceRule: totalComputeRes.toleranceRule,
    },
  ];
}
