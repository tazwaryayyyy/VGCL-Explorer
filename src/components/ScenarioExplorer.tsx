import React, { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Download } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from 'recharts';
import { CANONICAL_CLUSTER_IDS, CLUSTERS } from '../protocol/clusters';
import {
  buildPresetConfiguration,
  evaluateScenario,
  SCENARIO_DESIGN_NOTES,
  SCENARIO_EQUATIONS,
  validateScenarioConfiguration,
} from '../simulation/scenario';
import { normalizeRowStochasticMatrix } from '../simulation/transfer';
import {
  ClusterId,
  ScenarioAllocationMode,
  ScenarioConfiguration,
  ScenarioPresetId,
} from '../types/vgcl';

const SHORT_CLUSTERS = CANONICAL_CLUSTER_IDS.map((id) => id.slice(0, 5));

export const ScenarioExplorer: React.FC = () => {
  const [config, setConfig] = useState<ScenarioConfiguration>(() =>
    buildPresetConfiguration('neutral'),
  );
  const [activeMatrixTab, setActiveMatrixTab] = useState<'attribution' | 'transfer'>(
    'transfer',
  );
  const [matrixActionError, setMatrixActionError] = useState<string | null>(null);

  const validationErrors = useMemo(
    () => validateScenarioConfiguration(config),
    [config],
  );

  const output = useMemo(() => {
    if (validationErrors.length > 0) return null;
    return evaluateScenario(config);
  }, [config, validationErrors]);

  const applyPreset = (preset: ScenarioPresetId) => {
    setMatrixActionError(null);
    setConfig(buildPresetConfiguration(preset));
  };

  const updateScalar = <K extends keyof ScenarioConfiguration>(
    key: K,
    value: ScenarioConfiguration[K],
  ) => {
    setMatrixActionError(null);
    setConfig((prev) => ({ ...prev, preset: 'custom', [key]: value }));
  };

  const updateMatrixCell = (
    matrixKey: 'attributionConfusionMatrix' | 'transferAssumptionMatrix',
    rowIdx: number,
    colIdx: number,
    rawValue: string,
  ) => {
    setMatrixActionError(null);
    const parsed = rawValue === '' ? Number.NaN : Number(rawValue);
    setConfig((prev) => {
      const cloned = prev[matrixKey].map((r) => [...r]);
      cloned[rowIdx][colIdx] = parsed;
      return {
        ...prev,
        preset: 'custom',
        [matrixKey]: cloned,
      };
    });
  };

  const handleNormalizeAttribution = () => {
    try {
      const normalized = normalizeRowStochasticMatrix(
        config.attributionConfusionMatrix,
      );
      setMatrixActionError(null);
      setConfig((prev) => ({
        ...prev,
        preset: 'custom',
        attributionConfusionMatrix: normalized,
      }));
    } catch (err) {
      setMatrixActionError(
        err instanceof Error ? err.message : 'Unable to normalize confusion rows.',
      );
    }
  };

  const handleExportJson = () => {
    if (!output) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      isIllustrative: true,
      configuration: output.config,
      equations: output.equations,
      designNotes: output.designNotes,
      results: {
        budgetMatched: output.budgetMatched,
        targetedSuiteExposure: output.targetedSuiteExposure,
        uniformSuiteExposure: output.uniformSuiteExposure,
        meanTargetedGain: output.meanTargetedGain,
        meanUniformGain: output.meanUniformGain,
        meanPolicyDelta: output.meanPolicyDelta,
        clusterResults: output.clusterResults,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vgcl-scenario-${config.preset}-${config.allocationMode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Disclaimer */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="font-mono text-xs text-slate-500">
            Scenario Explorer · Model {config.modelVersion} · Illustrative Assumptions Only
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Explicit-Assumption Scenario Sandbox
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Investigates hypothetical analytical relationships between attribution confusion A_ij,
            transfer assumptions T_ij, and per-run exposure allocation across a single fixed-target
            run or an 8-target sweep (8 independent runs averaged).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!output}
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Scenario JSON</span>
          </button>
        </div>
      </section>

      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <span>
          <strong>Illustrative Only:</strong> Scenario Explorer investigates hypothetical
          assumptions and sensitivity using tool-chosen parameter scales; it does not predict actual
          VGCL performance or substitute for empirical training.
        </span>
      </div>

      {/* Presets, Allocation Controls & Explicit Equations */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Scenario Presets</h2>
            <span className="font-mono text-xs text-slate-500">Active: {config.preset}</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'neutral', label: 'Neutral', note: 'Zero targeted advantage' },
                { id: 'favourable', label: 'Favourable', note: 'Matched budget, positive T' },
                { id: 'adverse', label: 'Adverse', note: 'Noise & negative transfer' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  config.preset === preset.id
                    ? 'border-blue-600 bg-blue-50 text-blue-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="text-xs font-semibold">{preset.label}</div>
                <div className="mt-0.5 text-[11px] opacity-80">{preset.note}</div>
              </button>
            ))}
          </div>

          {/* Exposure Allocation Mode */}
          <div className="space-y-2 border-t border-slate-200 pt-4 text-xs">
            <span className="font-medium text-slate-700">Exposure Allocation Model</span>
            <div className="flex rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'single_target', label: 'Single Fixed-Target Run' },
                  { id: 'eight_target_sweep', label: 'Eight-Target Scenario Sweep' },
                ] as { id: ScenarioAllocationMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => updateScalar('allocationMode', m.id)}
                  className={`flex-1 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                    config.allocationMode === m.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {config.allocationMode === 'single_target' ? (
              <div className="space-y-2 pt-1">
                <p className="rounded border border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-600">
                  Single-target: per-run budget comparison (B_T vs. B_U).
                </p>
                <label className="block">
                  <span className="font-medium text-slate-700">
                    Targeted Cluster (Receives 100% of B_T)
                  </span>
                  <select
                    value={config.targetCluster}
                    onChange={(e) =>
                      updateScalar('targetCluster', e.target.value as ClusterId)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                  >
                    {CLUSTERS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id} ({c.name})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <p className="rounded border border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-600">
                Eight-target sweep: eight independent runs, eight times the aggregate targeted
                exposure (8 * B_T vs. B_U) — total suite{' '}
                <span className="font-mono">{config.targetedPerRunBudget * 8}</span> vs. uniform{' '}
                <span className="font-mono">{config.uniformPerRunBudget}</span>; nonlinear cluster
                gains are evaluated per run and averaged across FC_01–FC_08.
              </p>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-4 text-xs">
            <div>
              <div className="flex justify-between">
                <label htmlFor="sc-ft-exp" className="font-medium text-slate-700">
                  Targeted Per-Run Exposure Budget (B_T)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {config.targetedPerRunBudget} units
                  {config.allocationMode === 'eight_target_sweep'
                    ? ` (8-run suite: ${config.targetedPerRunBudget * 8})`
                    : ''}
                </span>
              </div>
              <input
                id="sc-ft-exp"
                type="range"
                min={0}
                max={800}
                step={8}
                value={config.targetedPerRunBudget}
                onChange={(e) =>
                  updateScalar('targetedPerRunBudget', Number(e.target.value))
                }
                className="mt-1 w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sc-uc-exp" className="font-medium text-slate-700">
                  Uniform Per-Run Exposure Budget (B_U)
                </label>
                <div className="flex items-center gap-2">
                  {config.uniformPerRunBudget !== config.targetedPerRunBudget && (
                    <button
                      type="button"
                      onClick={() =>
                        updateScalar('uniformPerRunBudget', config.targetedPerRunBudget)
                      }
                      className="text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      Match B_T
                    </button>
                  )}
                  <span className="font-mono font-semibold tabular-nums">
                    {config.uniformPerRunBudget} units ({(config.uniformPerRunBudget / 8).toFixed(1)}/cluster)
                  </span>
                </div>
              </div>
              <input
                id="sc-uc-exp"
                type="range"
                min={0}
                max={800}
                step={8}
                value={config.uniformPerRunBudget}
                onChange={(e) =>
                  updateScalar('uniformPerRunBudget', Number(e.target.value))
                }
                className="mt-1 w-full accent-teal-600"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <label htmlFor="sc-alpha" className="font-medium text-slate-700">
                  Learning Response Slope (alpha)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {config.learningResponseSlope.toFixed(2)}
                </span>
              </div>
              <input
                id="sc-alpha"
                type="range"
                min={0.1}
                max={3.0}
                step={0.05}
                value={config.learningResponseSlope}
                onChange={(e) =>
                  updateScalar('learningResponseSlope', Number(e.target.value))
                }
                className="mt-1 w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <label htmlFor="sc-scale" className="font-medium text-slate-700">
                  Saturation Scale (S)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {config.learningSaturationScale}
                </span>
              </div>
              <input
                id="sc-scale"
                type="range"
                min={5}
                max={120}
                step={5}
                value={config.learningSaturationScale}
                onChange={(e) =>
                  updateScalar('learningSaturationScale', Number(e.target.value))
                }
                className="mt-1 w-full accent-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Equations, Design Notes & Summary */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Explicit Model Equations & Design Scope
            </h2>
            {output && (
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium ${
                  output.budgetMatched
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {output.budgetMatched ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Matched Per-Run Budget (B_T = B_U)</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                    <span>Unmatched Per-Run Budget</span>
                  </>
                )}
              </span>
            )}
          </div>

          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-800">
            {SCENARIO_EQUATIONS.map((eq, idx) => (
              <div key={idx}>{eq}</div>
            ))}
          </div>

          <div className="space-y-1 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
            {SCENARIO_DESIGN_NOTES.map((note, idx) => (
              <div key={idx}>• {note}</div>
            ))}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            {config.allocationMode === 'single_target'
              ? `Single-target: per-run budget comparison (B_T vs. B_U) (${config.targetedPerRunBudget} vs. ${config.uniformPerRunBudget}).`
              : `Eight-target sweep: eight independent runs, eight times the aggregate targeted exposure (8 * B_T vs. B_U) (${config.targetedPerRunBudget * 8} vs. ${config.uniformPerRunBudget}); not an equal-total-compute comparison.`}
          </div>

          {output?.budgetMismatchNote && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {output.budgetMismatchNote}
            </div>
          )}

          {validationErrors.length > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-4 w-4 text-rose-600" />
                <span>Invalid Scenario Configuration ({validationErrors.length} issue{validationErrors.length > 1 ? 's' : ''})</span>
              </div>
              <p className="mt-1 text-rose-800">
                Calculations are paused rather than silently clamped or coerced. Fix the matrix or
                parameter errors below (or click Normalize Rows to 1.0 for valid probability rows).
              </p>
              <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto font-mono text-[11px]">
                {validationErrors.map((err, i) => (
                  <li key={i}>• {err}</li>
                ))}
              </ul>
            </div>
          ) : (
            output && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 p-3">
                    <div className="text-xs text-slate-500">Mean Targeted Gain (Illustrative)</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-blue-700 tabular-nums">
                      {output.meanTargetedGain >= 0 ? '+' : ''}
                      {output.meanTargetedGain.toFixed(4)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <div className="text-xs text-slate-500">Mean Uniform Gain (Illustrative)</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-teal-700 tabular-nums">
                      {output.meanUniformGain >= 0 ? '+' : ''}
                      {output.meanUniformGain.toFixed(4)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3">
                    <div className="text-xs text-slate-500">Mean Policy Delta (FT − UC)</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                      {output.meanPolicyDelta >= 0 ? '+' : ''}
                      {output.meanPolicyDelta.toFixed(4)}
                    </div>
                  </div>
                </div>

                {/* Sensitivity Breakdown */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">
                    One-at-a-Time Parameter Sensitivity (Absolute Policy Delta Swing)
                  </h3>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-1.5 pr-3 font-medium">Parameter</th>
                          <th className="py-1.5 pr-3 font-medium">Low → High</th>
                          <th className="py-1.5 font-medium">Delta Swing</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {output.sensitivity.map((row) => (
                          <tr key={row.parameter}>
                            <td className="py-1.5 pr-3 font-sans text-slate-700">{row.parameter}</td>
                            <td className="py-1.5 pr-3 text-slate-600">
                              {row.lowValueLabel} → {row.highValueLabel}
                            </td>
                            <td className="py-1.5 font-semibold text-slate-900">
                              {row.deltaSwing.toFixed(4)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )
          )}
        </div>
      </section>

      {/* Editable 8x8 Matrices */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Editable Assumption Matrices (8×8)
            </h2>
            <p className="text-xs text-slate-500">
              Edit cells directly to test attribution confusion A_ij (rows must sum to 1.0 ± 0.001) or hypothetical transfer coefficients T_ij (entries in [-1, 1]).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeMatrixTab === 'attribution' && (
              <button
                type="button"
                onClick={handleNormalizeAttribution}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Normalize Rows to 1.0
              </button>
            )}
            <div className="flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveMatrixTab('transfer')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  activeMatrixTab === 'transfer'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Transfer Assumption T_ij
              </button>
              <button
                type="button"
                onClick={() => setActiveMatrixTab('attribution')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  activeMatrixTab === 'attribution'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Attribution Confusion A_ij
              </button>
            </div>
          </div>
        </div>

        {matrixActionError && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
          >
            {matrixActionError}
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 text-left font-mono">
                  {activeMatrixTab === 'transfer' ? 'Source \\ Target' : 'Actual \\ Observed'}
                </th>
                {SHORT_CLUSTERS.map((c) => (
                  <th key={c} className="px-1.5 py-2 text-center font-mono font-semibold text-slate-700">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(activeMatrixTab === 'transfer'
                ? config.transferAssumptionMatrix
                : config.attributionConfusionMatrix
              ).map((row, rIdx) => (
                <tr key={SHORT_CLUSTERS[rIdx]}>
                  <td className="py-1.5 pr-3 font-mono font-semibold text-slate-700">
                    {SHORT_CLUSTERS[rIdx]}
                  </td>
                  {row.map((val, cIdx) => (
                    <td key={cIdx} className="px-1 py-1 text-center">
                      <input
                        type="number"
                        step={0.05}
                        min={activeMatrixTab === 'attribution' ? 0 : -1}
                        max={1}
                        aria-label={`${activeMatrixTab} row ${SHORT_CLUSTERS[rIdx]} col ${SHORT_CLUSTERS[cIdx]}`}
                        value={Number.isFinite(val) ? val : ''}
                        onChange={(e) =>
                          updateMatrixCell(
                            activeMatrixTab === 'transfer'
                              ? 'transferAssumptionMatrix'
                              : 'attributionConfusionMatrix',
                            rIdx,
                            cIdx,
                            e.target.value,
                          )
                        }
                        className={`w-16 rounded border px-1.5 py-1 text-right font-mono text-[11px] tabular-nums ${
                          !Number.isFinite(val) ||
                          val > 1 ||
                          (activeMatrixTab === 'attribution' ? val < 0 : val < -1)
                            ? 'border-rose-400 bg-rose-50'
                            : rIdx === cIdx
                              ? 'border-blue-300 bg-blue-50/40 font-semibold'
                              : val < 0
                                ? 'border-amber-300 bg-amber-50/40'
                                : 'border-slate-200 bg-white'
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Hypothetical Outcomes Chart & Full Readable Decomposition Table */}
      {output && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <h3 className="text-base font-semibold text-slate-900">
              Hypothetical Cluster Outcomes (Illustrative)
            </h3>
            <p className="text-xs text-slate-500">
              Attribution-adjusted targeted vs uniform outcome across FC_01–FC_08.
            </p>
            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={output.clusterResults} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="clusterShort" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                  <ReferenceLine y={0} stroke="#64748B" />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="targetedAttributionAdjustedGain"
                    name="Targeted (Illustrative)"
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="uniformAttributionAdjustedGain"
                    name="Uniform (Illustrative)"
                    fill="#0D9488"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            <h3 className="text-base font-semibold text-slate-900">
              Reproducible Outcome Decomposition Table
            </h3>
            <p className="text-xs text-slate-500">
              {config.allocationMode === 'single_target'
                ? 'Single-target: per-run budget comparison (B_T vs. B_U). Targeted (FT) transfer decomposition: Within + Cross (+) + Neg (-) = FT Net.'
                : `Eight-target sweep: eight independent runs, eight times the aggregate targeted exposure (8 * B_T vs. B_U) (${config.targetedPerRunBudget * 8} vs. ${config.uniformPerRunBudget}). Per-Run Exp (FT/UC) shows the per-run cluster average across the 8 runs; decomposition shows Within + Cross (+) + Neg (-) = FT Net.`}
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Cluster</th>
                    <th className="py-2 pr-3 font-medium">
                      {config.allocationMode === 'eight_target_sweep'
                        ? 'Per-Run Exp (FT/UC; 8*B_T suite)'
                        : 'Exp (FT/UC)'}
                    </th>
                    <th className="py-2 pr-3 font-medium text-blue-700">FT Within</th>
                    <th className="py-2 pr-3 font-medium text-blue-700">FT Cross (+)</th>
                    <th className="py-2 pr-3 font-medium text-blue-700">FT Neg (−)</th>
                    <th className="py-2 pr-3 font-medium">FT Net</th>
                    <th className="py-2 pr-3 font-medium">UC Net</th>
                    <th className="py-2 font-medium">FT − UC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {output.clusterResults.map((row) => (
                    <tr key={row.clusterId}>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{row.clusterShort}</td>
                      <td className="py-2 pr-3 text-slate-600">
                        {row.targetedExposurePerRun.toFixed(0)}/{row.uniformExposurePerRun.toFixed(0)}
                      </td>
                      <td className="py-2 pr-3">{row.targetedWithinClusterContribution.toFixed(3)}</td>
                      <td className="py-2 pr-3 text-emerald-700">
                        +{row.targetedCrossClusterContribution.toFixed(3)}
                      </td>
                      <td className="py-2 pr-3 text-amber-700">
                        {row.targetedNegativeTransferContribution.toFixed(3)}
                      </td>
                      <td className="py-2 pr-3 font-semibold text-blue-700">
                        {row.targetedAttributionAdjustedGain.toFixed(3)}
                      </td>
                      <td className="py-2 pr-3 font-semibold text-teal-700">
                        {row.uniformAttributionAdjustedGain.toFixed(3)}
                      </td>
                      <td className="py-2 font-semibold text-slate-900">
                        {row.policyDelta >= 0 ? '+' : ''}
                        {row.policyDelta.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
