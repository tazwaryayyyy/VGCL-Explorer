import React, { useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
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
import { runScenarioSimulation } from '../engine/scenarioSimulator';
import { ClusterId, ScenarioParameters } from '../types/vgcl';

const CLUSTERS: ClusterId[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'];

const DEFAULT_PARAMS: ScenarioParameters = {
  attributionReliability: 0.8,
  learningEffectiveness: 0.72,
  withinClusterImprovement: 0.34,
  crossClusterTransfer: 0.14,
  negativeTransfer: 0.06,
  budgetSteps: 96,
  seed: 2026,
};

const PRESETS: { label: string; params: ScenarioParameters }[] = [
  {
    label: 'Balanced Reference',
    params: DEFAULT_PARAMS,
  },
  {
    label: 'Noisy Attribution',
    params: {
      ...DEFAULT_PARAMS,
      attributionReliability: 0.35,
      withinClusterImprovement: 0.28,
      crossClusterTransfer: 0.08,
    },
  },
  {
    label: 'High Interference',
    params: {
      ...DEFAULT_PARAMS,
      withinClusterImprovement: 0.3,
      crossClusterTransfer: 0.06,
      negativeTransfer: 0.22,
    },
  },
  {
    label: 'Strong Cross-Transfer',
    params: {
      ...DEFAULT_PARAMS,
      attributionReliability: 0.9,
      learningEffectiveness: 0.85,
      withinClusterImprovement: 0.42,
      crossClusterTransfer: 0.26,
      negativeTransfer: 0.03,
    },
  },
];

function getMatrixCellStyle(val: number): { bg: string; text: string } {
  if (val >= 0.25) return { bg: '#1D4ED8', text: '#FFFFFF' };
  if (val >= 0.12) return { bg: '#3B82F6', text: '#FFFFFF' };
  if (val >= 0.04) return { bg: '#93C5FD', text: '#0F172A' };
  if (val > 0) return { bg: '#DBEAFE', text: '#0F172A' };
  if (val === 0) return { bg: '#F8FAFC', text: '#475569' };
  if (val > -0.05) return { bg: '#FEF3C7', text: '#92400E' };
  return { bg: '#F59E0B', text: '#0F172A' };
}

export const ScenarioExplorer: React.FC = () => {
  const [params, setParams] = useState<ScenarioParameters>(DEFAULT_PARAMS);
  const [hoveredCell, setHoveredCell] = useState<{
    row: number;
    col: number;
    value: number;
  } | null>(null);

  const result = useMemo(() => runScenarioSimulation(params), [params]);

  const updateParam = <K extends keyof ScenarioParameters>(
    key: K,
    value: ScenarioParameters[K],
  ) => {
    setParams((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Header & Illustrative Disclaimer */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Scenario Explorer · Illustrative Synthetic Simulation · Not Empirical Evidence
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Hypothetical Capability-Transfer Simulator
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Explore how attribution reliability, learning effectiveness, within-cluster gain, and
            cross-cluster or negative transfer assumptions alter projected outcomes under matched
            budgets.
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 max-w-md">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Illustrative model only: simulated outcomes depend strictly on your selected
            assumptions and do not predict actual VGCL fine-tuning performance.
          </span>
        </div>
      </section>

      {/* Preset Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600 mr-1">Assumptions Presets:</span>
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setParams(preset.params)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setParams(DEFAULT_PARAMS)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Defaults</span>
        </button>
      </section>

      {/* Two-Zone Split: Parameter Control Deck (left) + Visualization Stage (right) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Parameter Sliders */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="border-b border-slate-200 pb-3 text-base font-semibold text-slate-900">
            Simulation Parameters
          </h2>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="param-attr" className="font-medium text-slate-700">
                  Attribution Reliability
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {(params.attributionReliability * 100).toFixed(0)}%
                </span>
              </div>
              <input
                id="param-attr"
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={params.attributionReliability}
                onChange={(e) => updateParam('attributionReliability', Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-600"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Accuracy with which Stage 4 probe traces isolate the true failure mode.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="param-learn" className="font-medium text-slate-700">
                  Learning Effectiveness
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {(params.learningEffectiveness * 100).toFixed(0)}%
                </span>
              </div>
              <input
                id="param-learn"
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={params.learningEffectiveness}
                onChange={(e) => updateParam('learningEffectiveness', Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-600"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Overall conversion from accepted curriculum exposure to capability gain.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="param-within" className="font-medium text-slate-700">
                  Within-Cluster Improvement
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  +{(params.withinClusterImprovement * 100).toFixed(0)}%
                </span>
              </div>
              <input
                id="param-within"
                type="range"
                min={0.05}
                max={0.6}
                step={0.02}
                value={params.withinClusterImprovement}
                onChange={(e) => updateParam('withinClusterImprovement', Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-600"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Diagonal transfer coefficient (training on Ci improving held-out Ci).
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="param-cross" className="font-medium text-slate-700">
                  Cross-Cluster Transfer
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  +{(params.crossClusterTransfer * 100).toFixed(0)}%
                </span>
              </div>
              <input
                id="param-cross"
                type="range"
                min={0.0}
                max={0.35}
                step={0.02}
                value={params.crossClusterTransfer}
                onChange={(e) => updateParam('crossClusterTransfer', Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-600"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Positive off-diagonal spillover between structurally coupled clusters.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="param-neg" className="font-medium text-slate-700">
                  Negative Transfer Penalty
                </label>
                <span className="font-mono font-semibold text-amber-700 tabular-nums">
                  -{(params.negativeTransfer * 100).toFixed(0)}%
                </span>
              </div>
              <input
                id="param-neg"
                type="range"
                min={0.0}
                max={0.25}
                step={0.01}
                value={params.negativeTransfer}
                onChange={(e) => updateParam('negativeTransfer', Number(e.target.value))}
                className="mt-1.5 w-full accent-amber-600"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Interference across competing failure modes (e.g., strict format vs overflow).
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="param-budget" className="font-medium text-slate-700">
                  Matched Attempt Budget
                </label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {params.budgetSteps} attempts
                </span>
              </div>
              <input
                id="param-budget"
                type="range"
                min={48}
                max={192}
                step={12}
                value={params.budgetSteps}
                onChange={(e) => updateParam('budgetSteps', Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Right Visualization Stage */}
        <div className="space-y-6 lg:col-span-8">
          {/* Illustrative Summary Metrics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Illustrative Mean Gain (FT)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-blue-700 tabular-nums">
                {result.meanFailureTargetedGain >= 0 ? '+' : ''}
                {result.meanFailureTargetedGain.toFixed(2)} pp
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Simulated mean across C1–C8
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Illustrative Mean Gain (UC)
              </div>
              <div className="mt-1 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
                {result.meanUniformControlGain >= 0 ? '+' : ''}
                {result.meanUniformControlGain.toFixed(2)} pp
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Simulated mean across C1–C8
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Illustrative Policy Delta (FT − UC)
              </div>
              <div
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  result.netTransferAdvantage >= 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {result.netTransferAdvantage >= 0 ? '+' : ''}
                {result.netTransferAdvantage.toFixed(2)} pp
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Hypothetical net difference
              </div>
            </div>
          </div>

          {/* Cluster Capability Gain Bar Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Illustrative Cluster Transfer Outcomes (C1–C8)
                </h3>
                <p className="text-xs text-slate-500">
                  Projected percentage-point pass-rate delta under current assumptions (illustrative only).
                </p>
              </div>
            </div>

            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={result.clusterOutcomes}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="clusterId" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    tickFormatter={(v) => `${v > 0 ? '+' : ''}${v}`}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <ReferenceLine y={0} stroke="#64748B" />
                  <Tooltip
                    formatter={(value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)} pp`}
                    contentStyle={{ borderRadius: '8px', borderColor: '#CBD5E1', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="failureTargetedGain"
                    name="Failure-Targeted (Illustrative)"
                    fill="#2563EB"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="uniformControlGain"
                    name="Uniform Control (Illustrative)"
                    fill="#0D9488"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 8x8 SVG Transfer Matrix Heatmap */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Parameterized 8×8 Transfer Matrix
                </h3>
                <p className="text-xs text-slate-500">
                  Row = Source training cluster · Column = Evaluated target cluster.
                </p>
              </div>
              <div className="font-mono text-xs text-slate-700 tabular-nums">
                {hoveredCell
                  ? `${CLUSTERS[hoveredCell.row]} → ${CLUSTERS[hoveredCell.col]}: ${hoveredCell.value >= 0 ? '+' : ''}${hoveredCell.value.toFixed(3)}`
                  : 'Hover cell for exact coefficient'}
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <svg
                viewBox="0 0 560 320"
                className="w-full min-w-[480px] max-w-[680px]"
                role="img"
                aria-label="8 by 8 capability transfer matrix heatmap across clusters C1 through C8"
              >
                {/* Column labels */}
                {CLUSTERS.map((colId, colIdx) => (
                  <text
                    key={`col-${colId}`}
                    x={74 + colIdx * 58 + 26}
                    y={22}
                    textAnchor="middle"
                    className="font-mono text-[11px] font-semibold fill-slate-600"
                  >
                    {colId}
                  </text>
                ))}

                {result.transferMatrix.map((row, rowIdx) => (
                  <g key={`row-${CLUSTERS[rowIdx]}`}>
                    <text
                      x={56}
                      y={36 + rowIdx * 34 + 19}
                      textAnchor="end"
                      className="font-mono text-[11px] font-semibold fill-slate-600"
                    >
                      {CLUSTERS[rowIdx]}
                    </text>

                    {row.map((val, colIdx) => {
                      const style = getMatrixCellStyle(val);
                      const isDiag = rowIdx === colIdx;
                      return (
                        <g
                          key={`cell-${rowIdx}-${colIdx}`}
                          onMouseEnter={() => setHoveredCell({ row: rowIdx, col: colIdx, value: val })}
                          onMouseLeave={() => setHoveredCell(null)}
                        >
                          <rect
                            x={74 + colIdx * 58}
                            y={36 + rowIdx * 34}
                            width={52}
                            height={28}
                            rx={4}
                            fill={style.bg}
                            stroke={isDiag ? '#0F172A' : '#E2E8F0'}
                            strokeWidth={isDiag ? 1.5 : 0.75}
                          />
                          <text
                            x={74 + colIdx * 58 + 26}
                            y={36 + rowIdx * 34 + 18}
                            textAnchor="middle"
                            fill={style.text}
                            className="font-mono text-[10px] font-medium tabular-nums pointer-events-none"
                          >
                            {val >= 0 ? `+${val.toFixed(2)}` : val.toFixed(2)}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                ))}
              </svg>
            </div>

            {/* Active Assumptions Footer */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              <h4 className="text-xs font-semibold text-slate-900">
                Explicit Model Assumptions
              </h4>
              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                {result.assumptions.map((line, i) => (
                  <li key={i}>• {line}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
