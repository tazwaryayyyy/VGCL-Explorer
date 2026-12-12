import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, HelpCircle, RotateCcw, Sparkles } from 'lucide-react';
import {
  BUDGET_STAGE_ORDER,
  createIllustrativeBudgetFixture,
  createUnrecordedBudgetLedger,
  evaluateBudgetParity,
  mapEmpiricalBudgetsToLedger,
} from '../imports/budgets';
import {
  CanonicalBudgetMetricId,
  EmpiricalRunV3,
  MeasurementStatus,
  ParityVerdict,
} from '../types/vgcl';

interface BudgetInspectorProps {
  importedEmpiricalRun: EmpiricalRunV3 | null;
}

const STATUS_BADGE: Record<MeasurementStatus, string> = {
  Measured: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Estimated: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  Illustrative: 'border-amber-200 bg-amber-50 text-amber-800',
  'Not recorded': 'border-slate-200 bg-slate-100 text-slate-600',
};

const PARITY_BADGE: Record<
  ParityVerdict,
  { cls: string; icon: React.ReactNode }
> = {
  'Measured match': {
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" />,
  },
  'Estimated match': {
    cls: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    icon: <CheckCircle2 className="h-4 w-4 text-indigo-600" />,
  },
  'Illustrative match': {
    cls: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: <Sparkles className="h-4 w-4 text-amber-600" />,
  },
  Mismatched: {
    cls: 'border-rose-200 bg-rose-50 text-rose-800',
    icon: <AlertCircle className="h-4 w-4 text-rose-600" />,
  },
  'Not established': {
    cls: 'border-slate-300 bg-slate-100 text-slate-700',
    icon: <HelpCircle className="h-4 w-4 text-slate-500" />,
  },
};

export const BudgetInspector: React.FC<BudgetInspectorProps> = ({
  importedEmpiricalRun,
}) => {
  const [sourceMode, setSourceMode] = useState<'real' | 'illustrative_fixture'>('real');

  const activeMetrics = useMemo(() => {
    if (sourceMode === 'illustrative_fixture') {
      return createIllustrativeBudgetFixture();
    }
    if (importedEmpiricalRun && importedEmpiricalRun.stageBudgets.length > 0) {
      return mapEmpiricalBudgetsToLedger(importedEmpiricalRun.stageBudgets);
    }
    return createUnrecordedBudgetLedger();
  }, [sourceMode, importedEmpiricalRun]);

  const parityAxes = useMemo(
    () => evaluateBudgetParity(activeMetrics),
    [activeMetrics],
  );

  const stageGroups = useMemo(() => {
    return BUDGET_STAGE_ORDER.map((stage) => {
      const ftItems = activeMetrics.filter(
        (m) => m.stage === stage.id && m.condition === 'failure_targeted',
      );
      const ucItems = activeMetrics.filter(
        (m) => m.stage === stage.id && m.condition === 'uniform_control',
      );
      const ids: CanonicalBudgetMetricId[] = Array.from(
        new Set([...ftItems.map((i) => i.id), ...ucItems.map((i) => i.id)]),
      );
      return {
        stage,
        rows: ids.map((id) => {
          const ft = ftItems.find((i) => i.id === id);
          const uc = ucItems.find((i) => i.id === id);
          return {
            id,
            metricName: ft?.metricName ?? uc?.metricName ?? id,
            ft,
            uc,
          };
        }),
      };
    });
  }, [activeMetrics]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="font-mono text-xs text-slate-500">
            Budget Inspector · Stage-Level Accounting & 7-Axis Budget Parity
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Budget Parity & Resource Accounting
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Tracks operational and compute measurements across all eight pipeline stages using
            canonical metric identifiers. Missing measurements remain explicitly Not recorded, unit
            mismatches are rejected, and illustrative or estimated numbers can never masquerade as
            Measured parity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sourceMode === 'real' ? (
            <button
              type="button"
              onClick={() => setSourceMode('illustrative_fixture')}
              className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 hover:bg-amber-100"
            >
              Inspect Illustrative Fixture
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSourceMode('real')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Return to Unrecorded / Imported State</span>
            </button>
          )}
        </div>
      </section>

      {/* Active Source Provenance Banner */}
      {sourceMode === 'illustrative_fixture' ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <span className="font-semibold">Illustrative Fixture Active:</span> These numbers
          demonstrate stage-level accounting and status separation only. They are tagged
          Illustrative / Estimated and are NOT measurements from an executed VGCL_Pipeline run.
        </div>
      ) : importedEmpiricalRun ? (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900">
          <span className="font-semibold">Showing Imported Run Budgets:</span>{' '}
          <span className="font-mono">{importedEmpiricalRun.experimentIdentity.runId}</span> (commit{' '}
          <span className="font-mono">{importedEmpiricalRun.experimentIdentity.commitSha}</span>).
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">No PipelineMetrics Run Loaded:</span>{' '}
          All operational and training resource metrics are currently{' '}
          <span className="font-mono">Not recorded</span>. Import a validated{' '}
          <span className="font-mono">vgcl.empirical.v3</span> export in the Empirical tab to inspect
          recorded run budgets.
        </div>
      )}

      {/* Central Feature: 7-Axis Budget Parity Inspector */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-base font-semibold text-slate-900">
            7-Axis Budget Parity Inspector (Targeted vs. Uniform Control)
          </h2>
          <p className="text-xs text-slate-500">
            Enforces exact equality by default (no tolerance registered in upstream protocol) and
            distinguishes Measured match, Estimated match, Illustrative match, Mismatched, and Not
            established.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {parityAxes.map((axis) => {
            const badge = PARITY_BADGE[axis.verdict];
            return (
              <div
                key={axis.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900">{axis.axisName}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    Rule: {axis.toleranceRule}
                  </div>
                  <div className="mt-2.5 space-y-1 font-mono text-xs tabular-nums">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">FT:</span>
                      <span className="font-medium text-slate-900">{axis.targetedSummary}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">UC:</span>
                      <span className="font-medium text-slate-900">{axis.uniformSummary}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 border-t border-slate-200 pt-2.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                  >
                    {badge.icon}
                    <span>{axis.verdict}</span>
                  </span>
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                    {axis.rationale}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Stage-by-Stage Accounting Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Stage-by-Stage Resource Ledger
          </h2>
          <p className="text-xs text-slate-500">
            Every metric exposes canonical ID, value, unit, condition, source, measurement stage, and status (Measured / Estimated / Illustrative / Not recorded).
          </p>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4 font-medium">Stage</th>
                <th className="py-2.5 pr-4 font-medium">Resource Metric</th>
                <th className="py-2.5 pr-4 font-medium text-blue-700">Failure-Targeted</th>
                <th className="py-2.5 pr-4 font-medium text-teal-700">Uniform Control</th>
                <th className="py-2.5 pr-4 font-medium">Status</th>
                <th className="py-2.5 font-medium">Source & Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stageGroups.map(({ stage, rows }) =>
                rows.map((row, rIdx) => {
                  const status = row.ft?.status ?? row.uc?.status ?? 'Not recorded';
                  const formatVal = (item?: typeof row.ft) => {
                    if (!item || item.value === null) {
                      return <span className="font-mono text-slate-400">Not recorded</span>;
                    }
                    return (
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {item.value.toLocaleString()} {item.unit}
                      </span>
                    );
                  };
                  return (
                    <tr key={`${stage.id}-${row.id}`}>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {rIdx === 0 ? stage.label : ''}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        <div>{row.metricName}</div>
                        <div className="font-mono text-[10px] text-slate-400">{row.id}</div>
                      </td>
                      <td className="py-3 pr-4">{formatVal(row.ft)}</td>
                      <td className="py-3 pr-4">{formatVal(row.uc)}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[status]}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="py-3 text-[11px] text-slate-500">
                        <div>{row.ft?.source ?? row.uc?.source ?? '—'}</div>
                        {(row.ft?.assumptionNote || row.uc?.assumptionNote) && (
                          <div className="text-amber-800">
                            {row.ft?.assumptionNote || row.uc?.assumptionNote}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
