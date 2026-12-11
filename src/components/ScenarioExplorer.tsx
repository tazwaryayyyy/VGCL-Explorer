import React, { useMemo, useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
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
import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import { buildPresetConfiguration, evaluateScenario } from '../simulation/scenario';
import { normalizeRowStochasticMatrix } from '../simulation/transfer';
import { ScenarioConfiguration, ScenarioPresetId } from '../types/vgcl';

const SHORT_CLUSTERS = CANONICAL_CLUSTER_IDS.map((id) => id.slice(0, 5));

export const ScenarioExplorer: React.FC = () => {
  const [config, setConfig] = useState<ScenarioConfiguration>(() =>
    buildPresetConfiguration('neutral'),
  );
  const [activeMatrixTab, setActiveMatrixTab] = useState<'attribution' | 'transfer'>(
    'transfer',
  );

  const output = useMemo(() => evaluateScenario(config), [config]);

  const applyPreset = (preset: ScenarioPresetId) => {
    setConfig(buildPresetConfiguration(preset));
  };

  const updateScalar = <K extends keyof ScenarioConfiguration>(
    key: K,
    value: ScenarioConfiguration[K],
  ) => {
    setConfig((prev) => ({ ...prev, preset: 'custom', [key]: value }));
  };

  const updateMatrixCell = (
    matrixKey: 'attributionConfusionMatrix' | 'transferAssumptionMatrix',
    rowIdx: number,
    colIdx: number,
    value: number,
  ) => {
    setConfig((prev) => {
      const cloned = prev[matrixKey].map((r) => [...r]);
      cloned[rowIdx][colIdx] = Number.isFinite(value) ? value : 0;
      return {
        ...prev,
        preset: 'custom',
        [matrixKey]: cloned,
      };
    });
  };

  const handleNormalizeAttribution = () => {
    setConfig((prev) => ({
      ...prev,
      preset: 'custom',
      attributionConfusionMatrix: normalizeRowStochasticMatrix(
        prev.attributionConfusionMatrix,
      ),
    }));
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      isIllustrative: true,
      configuration: output.config,
      equations: output.equations,
      results: {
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
    a.download = `vgcl-scenario-${config.preset}-seed${config.seed}.json`;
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
            Investigates hypothetical relationships between attribution confusion A_ij, transfer
            assumptions T_ij, and learning exposure. Contains zero hidden constants—every displayed
            result is directly reproducible from the stated equations and inputs.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
          assumptions and sensitivity; it does not predict actual VGCL performance or substitute for
          empirical training.
        </span>
      </div>

      {/* Presets & Explicit Equations */}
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
                { id: 'favourable', label: 'Favourable', note: 'Targeting works well' },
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

          <div className="space-y-3 border-t border-slate-200 pt-4 text-xs">
            <div>
              <div className="flex justify-between">
                <label htmlFor="sc-ft-exp" className="font-medium text-slate-700">
                  Targeted Exposure / Cluster (E_T)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {config.targetedExposurePerCluster} units
                </span>
              </div>
              <input
                id="sc-ft-exp"
                type="range"
                min={0}
                max={100}
                step={2}
                value={config.targetedExposurePerCluster}
                onChange={(e) =>
                  updateScalar('targetedExposurePerCluster', Number(e.target.value))
                }
                className="mt-1 w-full accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between">
                <label htmlFor="sc-uc-exp" className="font-medium text-slate-700">
                  Uniform Exposure / Cluster (E_U)
                </label>
                <span className="font-mono font-semibold tabular-nums">
                  {config.uniformExposurePerCluster} units
                </span>
              </div>
              <input
                id="sc-uc-exp"
                type="range"
                min={0}
                max={100}
                step={2}
                value={config.uniformExposurePerCluster}
                onChange={(e) =>
                  updateScalar('uniformExposurePerCluster', Number(e.target.value))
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

        {/* Equations & Summary */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <h2 className="text-sm font-semibold text-slate-900">
            Explicit Model Equations
          </h2>
          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-mono text-xs text-slate-800">
            {output.equations.map((eq, idx) => (
              <div key={idx}>{eq}</div>
            ))}
          </div>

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
              Edit cells directly to test attribution confusion A_ij or hypothetical transfer coefficients T_ij.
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
                ? output.config.transferAssumptionMatrix
                : output.config.attributionConfusionMatrix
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
                        value={val}
                        onChange={(e) =>
                          updateMatrixCell(
                            activeMatrixTab === 'transfer'
                              ? 'transferAssumptionMatrix'
                              : 'attributionConfusionMatrix',
                            rIdx,
                            cIdx,
                            Number(e.target.value),
                          )
                        }
                        className={`w-16 rounded border px-1.5 py-1 text-right font-mono text-[11px] tabular-nums ${
                          rIdx === cIdx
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
            Complete numeric breakdown (within-cluster, positive cross-cluster, negative transfer, and policy delta).
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Cluster</th>
                  <th className="py-2 pr-3 font-medium">Within</th>
                  <th className="py-2 pr-3 font-medium">Cross (+)</th>
                  <th className="py-2 pr-3 font-medium">Negative (−)</th>
                  <th className="py-2 pr-3 font-medium">Targeted Net</th>
                  <th className="py-2 pr-3 font-medium">Uniform Net</th>
                  <th className="py-2 font-medium">FT − UC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {output.clusterResults.map((row) => (
                  <tr key={row.clusterId}>
                    <td className="py-2 pr-3 font-semibold text-slate-900">{row.clusterShort}</td>
                    <td className="py-2 pr-3">{row.withinClusterContribution.toFixed(3)}</td>
                    <td className="py-2 pr-3 text-emerald-700">
                      +{row.crossClusterContribution.toFixed(3)}
                    </td>
                    <td className="py-2 pr-3 text-amber-700">
                      {row.negativeTransferContribution.toFixed(3)}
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
    </div>
  );
};
