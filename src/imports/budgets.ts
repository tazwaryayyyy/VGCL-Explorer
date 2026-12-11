import {
  BudgetStageId,
  EmpiricalStageBudgetEntry,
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
      metricName: 'Generation latency',
      value: null,
      unit: 'sec',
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
      source: 'isolated_executor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'verify_phase_ab',
      stage: 'verification',
      metricName: 'Phase A & B passes',
      value: null,
      unit: 'passes',
      status: 'Not recorded',
      source: 'isolated_executor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'verify_exec_time',
      stage: 'verification',
      metricName: 'Sandbox execution time',
      value: null,
      unit: 'sec',
      status: 'Not recorded',
      source: 'isolated_executor.py',
      measurementStage: 'Zone 1 · Verification',
    },
    {
      id: 'dedup_submissions',
      stage: 'deduplication',
      metricName: 'Deduplication submissions',
      value: null,
      unit: 'candidates',
      status: 'Not recorded',
      source: 'quality_gates.py',
      measurementStage: 'Zone 1 · Deduplication',
    },
    {
      id: 'dedup_rejections',
      stage: 'deduplication',
      metricName: 'Deduplication rejections',
      value: null,
      unit: 'rejections',
      status: 'Not recorded',
      source: 'quality_gates.py',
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
      metricName: 'Probing wall-clock time',
      value: null,
      unit: 'sec',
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
      id: 'eval_cost',
      stage: 'evaluation',
      metricName: 'Evaluation execution cost',
      value: null,
      unit: 'USD',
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
 * distinguishes Measured, Estimated, and Not recorded values. Never treated as real run data.
 */
export function createIllustrativeBudgetFixture(): StageBudgetMetric[] {
  const base = createUnrecordedBudgetLedger();
  const overrides: Record<string, { ft: number | null; uc: number | null; status: 'Measured' | 'Estimated'; note?: string }> = {
    gen_attempts: { ft: 120, uc: 120, status: 'Measured', note: 'Illustrative matched attempt budget' },
    gen_api_calls: { ft: 254, uc: 248, status: 'Measured', note: 'Illustrative two-pass + retry calls' },
    retry_calls: { ft: 14, uc: 8, status: 'Measured' },
    retry_fallbacks: { ft: 3, uc: 2, status: 'Measured' },
    verify_oracle: { ft: 117, uc: 118, status: 'Measured' },
    verify_phase_ab: { ft: 94, uc: 98, status: 'Measured' },
    dedup_submissions: { ft: 94, uc: 98, status: 'Measured' },
    dedup_rejections: { ft: 7, uc: 9, status: 'Measured' },
    probe_inference: { ft: 957, uc: 979, status: 'Measured', note: 'Pass@1 + Pass@10 completions' },
    ingest_accepted: { ft: 56, uc: 44, status: 'Measured', note: 'Primary curriculum admissions' },
    ingest_aux: { ft: 3, uc: 2, status: 'Measured' },
    ingest_rejected: { ft: 35, uc: 52, status: 'Measured' },
    eval_cost: {
      ft: 1.85,
      uc: 1.85,
      status: 'Estimated',
      note: 'Estimated from illustrative $0.001 / 1k completion pricing assumption',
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

function compareMetricPair(
  ft: StageBudgetMetric | undefined,
  uc: StageBudgetMetric | undefined,
  toleranceRatio = 0.02,
): { verdict: ParityVerdict; ftText: string; ucText: string; detail: string } {
  const ftVal = ft?.value ?? null;
  const ucVal = uc?.value ?? null;

  const ftText =
    ftVal === null ? 'Not recorded' : `${ftVal.toLocaleString()} ${ft?.unit ?? ''}`.trim();
  const ucText =
    ucVal === null ? 'Not recorded' : `${ucVal.toLocaleString()} ${uc?.unit ?? ''}`.trim();

  if (ftVal === null || ucVal === null || ft?.status === 'Not recorded' || uc?.status === 'Not recorded') {
    return {
      verdict: 'Not established',
      ftText,
      ucText,
      detail: 'One or both experimental conditions lack recorded measurements.',
    };
  }

  const maxMag = Math.max(Math.abs(ftVal), Math.abs(ucVal), 1);
  const diffRatio = Math.abs(ftVal - ucVal) / maxMag;

  if (diffRatio <= toleranceRatio) {
    return {
      verdict: 'Matched',
      ftText,
      ucText,
      detail: `Within ${(toleranceRatio * 100).toFixed(0)}% tolerance (${ft?.status} / ${uc?.status}).`,
    };
  }

  return {
    verdict: 'Mismatched',
    ftText,
    ucText,
    detail: `Observed divergence of ${(diffRatio * 100).toFixed(1)}% between conditions.`,
  };
}

export function evaluateBudgetParity(metrics: StageBudgetMetric[]): ParityAxisReport[] {
  const findPair = (stage: BudgetStageId, namePart: string) => {
    const ft = metrics.find(
      (m) =>
        m.condition === 'failure_targeted' &&
        m.stage === stage &&
        m.metricName.toLowerCase().includes(namePart.toLowerCase()),
    );
    const uc = metrics.find(
      (m) =>
        m.condition === 'uniform_control' &&
        m.stage === stage &&
        m.metricName.toLowerCase().includes(namePart.toLowerCase()),
    );
    return { ft, uc };
  };

  const gen = findPair('generation', 'attempts');
  const genRes = compareMetricPair(gen.ft, gen.uc, 0.01);

  const probe = findPair('probing', 'inference');
  const probeRes = compareMetricPair(probe.ft, probe.uc, 0.05);

  const tokens = findPair('fine_tuning', 'tokens');
  const tokensRes = compareMetricPair(tokens.ft, tokens.uc, 0.02);

  const steps = findPair('fine_tuning', 'optimizer');
  const stepsRes = compareMetricPair(steps.ft, steps.uc, 0.02);

  const gpu = findPair('fine_tuning', 'gpu');
  const gpuRes = compareMetricPair(gpu.ft, gpu.uc, 0.05);

  return [
    {
      id: 'parity_generation',
      axisName: '1. Candidate-Generation Budget',
      targetedSummary: genRes.ftText,
      uniformSummary: genRes.ucText,
      verdict: genRes.verdict,
      rationale: genRes.detail,
    },
    {
      id: 'parity_verify_probe',
      axisName: '2. Verification & Probing Expenditure',
      targetedSummary: probeRes.ftText,
      uniformSummary: probeRes.ucText,
      verdict: probeRes.verdict,
      rationale: probeRes.detail,
    },
    {
      id: 'parity_tokens',
      axisName: '3. Training-Token Budget',
      targetedSummary: tokensRes.ftText,
      uniformSummary: tokensRes.ucText,
      verdict: tokensRes.verdict,
      rationale: tokensRes.detail,
    },
    {
      id: 'parity_optimizer',
      axisName: '4. Optimizer Workload',
      targetedSummary: stepsRes.ftText,
      uniformSummary: stepsRes.ucText,
      verdict: stepsRes.verdict,
      rationale: stepsRes.detail,
    },
    {
      id: 'parity_compute',
      axisName: '5. Total Compute (GPU Hours)',
      targetedSummary: gpuRes.ftText,
      uniformSummary: gpuRes.ucText,
      verdict: gpuRes.verdict,
      rationale: gpuRes.detail,
    },
  ];
}
