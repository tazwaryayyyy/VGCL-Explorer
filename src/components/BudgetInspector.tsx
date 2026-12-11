import React from 'react';
import { Info, AlertCircle } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import budgetJson from '../data/baselineBudgets.json';
import { BudgetConditionRecord, BudgetDataset, BudgetMetricValue } from '../types/vgcl';

const dataset = budgetJson as BudgetDataset;

interface MetricRowDef {
  key: keyof Pick<
    BudgetConditionRecord,
    | 'generationAttempts'
    | 'primaryApprovals'
    | 'apiCalls'
    | 'verificationCostUsd'
    | 'probingCostUsd'
    | 'trainingTokens'
    | 'computeGpuHours'
  >;
  label: string;
  stageScope: string;
  format: (val: number) => string;
}

const METRIC_ROWS: MetricRowDef[] = [
  {
    key: 'generationAttempts',
    label: 'Generation Attempts',
    stageScope: 'Stage 1 · Synthesis',
    format: (v) => v.toLocaleString(),
  },
  {
    key: 'primaryApprovals',
    label: 'Primary Approvals',
    stageScope: 'Stage 5 · Eligible Pool',
    format: (v) => v.toLocaleString(),
  },
  {
    key: 'apiCalls',
    label: 'Total API Calls',
    stageScope: 'Stages 1, 3, 4',
    format: (v) => v.toLocaleString(),
  },
  {
    key: 'verificationCostUsd',
    label: 'Verification Cost',
    stageScope: 'Stage 2 · Sandbox',
    format: (v) => `$${v.toFixed(2)}`,
  },
  {
    key: 'probingCostUsd',
    label: 'Probing Cost',
    stageScope: 'Stage 3 · Base Model',
    format: (v) => `$${v.toFixed(2)}`,
  },
  {
    key: 'trainingTokens',
    label: 'Training Tokens',
    stageScope: 'Post-Curriculum Fine-Tuning',
    format: (v) => v.toLocaleString(),
  },
  {
    key: 'computeGpuHours',
    label: 'Compute Usage',
    stageScope: 'Post-Curriculum Fine-Tuning',
    format: (v) => `${v.toFixed(2)} hrs`,
  },
];

function renderMetricCell(metric: BudgetMetricValue, formatFn: (v: number) => string) {
  if (metric.value === null) {
    return (
      <div>
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-slate-500">
          <AlertCircle className="h-3.5 w-3.5 text-slate-400" />
          <span>Not recorded (—)</span>
        </span>
        <div className="mt-0.5 text-[11px] text-slate-400">{metric.measurementNote}</div>
      </div>
    );
  }
  return (
    <div>
      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
        {formatFn(metric.value)}
      </span>
      <span className="ml-1.5 font-mono text-[11px] text-slate-500">{metric.unit}</span>
      <div className="mt-0.5 text-[11px] text-slate-500">{metric.measurementNote}</div>
    </div>
  );
}

export const BudgetInspector: React.FC = () => {
  const ftRecord = dataset.records.find((r) => r.condition === 'failure_targeted')!;
  const ucRecord = dataset.records.find((r) => r.condition === 'uniform_control')!;

  const countsChartData = [
    {
      metric: 'Generation Attempts',
      failureTargeted: ftRecord.generationAttempts.value ?? 0,
      uniformControl: ucRecord.generationAttempts.value ?? 0,
    },
    {
      metric: 'Primary Approvals',
      failureTargeted: ftRecord.primaryApprovals.value ?? 0,
      uniformControl: ucRecord.primaryApprovals.value ?? 0,
    },
    {
      metric: 'API Calls',
      failureTargeted: ftRecord.apiCalls.value ?? 0,
      uniformControl: ucRecord.apiCalls.value ?? 0,
    },
  ];

  const costChartData = [
    {
      stage: 'Verification (Stage 2)',
      failureTargeted: ftRecord.verificationCostUsd.value ?? 0,
      uniformControl: ucRecord.verificationCostUsd.value ?? 0,
    },
    {
      stage: 'Probing (Stage 3)',
      failureTargeted: ftRecord.probingCostUsd.value ?? 0,
      uniformControl: ucRecord.probingCostUsd.value ?? 0,
    },
  ];

  const ftYield =
    ftRecord.primaryApprovals.value !== null && ftRecord.generationAttempts.value
      ? ((ftRecord.primaryApprovals.value / ftRecord.generationAttempts.value) * 100).toFixed(1)
      : '—';
  const ucYield =
    ucRecord.primaryApprovals.value !== null && ucRecord.generationAttempts.value
      ? ((ucRecord.primaryApprovals.value / ucRecord.generationAttempts.value) * 100).toFixed(1)
      : '—';

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Budget Inspector · Schema {dataset.schemaVersion} · {dataset.datasetId}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Experimental Resource & Cost Accounting
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {dataset.description}
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 max-w-md">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
          <span>{dataset.missingPolicy}</span>
        </div>
      </section>

      {/* Top Comparative KPI Summary (recorded measurements only) */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Failure-Targeted Yield</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {ftYield}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {ftRecord.primaryApprovals.value} approvals / {ftRecord.generationAttempts.value} attempts
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Uniform Control Yield</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {ucYield}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {ucRecord.primaryApprovals.value} approvals / {ucRecord.generationAttempts.value} attempts
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Recorded Stage 2–3 Cost (FT)</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            $
            {(
              (ftRecord.verificationCostUsd.value ?? 0) +
              (ftRecord.probingCostUsd.value ?? 0)
            ).toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Excludes unrecorded training GPU hours
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Recorded Stage 2–3 Cost (UC)</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            $
            {(
              (ucRecord.verificationCostUsd.value ?? 0) +
              (ucRecord.probingCostUsd.value ?? 0)
            ).toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Excludes unrecorded training GPU hours
          </div>
        </div>
      </section>

      {/* Full Measurement Audit Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Condition Resource Breakdown
            </h2>
            <p className="text-xs text-slate-500">
              Provenance: {ftRecord.provenanceTag} · Missing fields remain explicitly null.
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-3 pr-4 font-medium">Resource Dimension</th>
                <th className="py-3 pr-4 font-medium">Pipeline Scope</th>
                <th className="py-3 pr-4 font-medium text-blue-700">Failure-Targeted</th>
                <th className="py-3 font-medium text-teal-700">Uniform Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {METRIC_ROWS.map((row) => (
                <tr key={row.key} className="align-top">
                  <td className="py-3.5 pr-4 font-medium text-slate-900">{row.label}</td>
                  <td className="py-3.5 pr-4 text-xs text-slate-500">{row.stageScope}</td>
                  <td className="py-3.5 pr-4">
                    {renderMetricCell(ftRecord[row.key], row.format)}
                  </td>
                  <td className="py-3.5">
                    {renderMetricCell(ucRecord[row.key], row.format)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Recorded Metrics Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-base font-semibold text-slate-900">
            Recorded Volume Comparison
          </h3>
          <p className="text-xs text-slate-500">
            Attempts, primary approvals, and total API calls across matched conditions.
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={countsChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', borderColor: '#CBD5E1', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="failureTargeted" name="Failure-Targeted" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="uniformControl" name="Uniform Control" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-base font-semibold text-slate-900">
            Verification & Probing Cost (USD)
          </h3>
          <p className="text-xs text-slate-500">
            Recorded pre-training verification and base-model probing spend (USD).
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={costChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  formatter={(value: number) => `$${value.toFixed(2)}`}
                  contentStyle={{ borderRadius: '8px', borderColor: '#CBD5E1', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="failureTargeted" name="Failure-Targeted" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="uniformControl" name="Uniform Control" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
};
