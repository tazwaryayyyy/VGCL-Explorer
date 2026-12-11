import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Trash2,
  FlaskConical,
  FileCheck2,
} from 'lucide-react';
import { EMPIRICAL_V2_SCHEMA_FIXTURE } from '../data/fixtures/empiricalV2Fixture';
import { validateEmpiricalV2Payload } from '../imports/empirical';
import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import { buildStatisticalAudit } from '../statistics/audit';
import {
  computeClusterStatistics,
  computeEmpiricalTransferMatrix,
} from '../statistics/endpoints';
import { EmpiricalRunV2, ProvenanceVerificationState } from '../types/vgcl';

interface EmpiricalResultsProps {
  loadedRun: EmpiricalRunV2 | null;
  onRunChange: (run: EmpiricalRunV2 | null) => void;
}

export const EmpiricalResults: React.FC<EmpiricalResultsProps> = ({
  loadedRun,
  onRunChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isFixturePreview, setIsFixturePreview] = useState<boolean>(false);
  const [jsonText, setJsonText] = useState<string>('');
  const [errors, setErrors] = useState<string[]>([]);
  const [provenance, setProvenance] = useState<ProvenanceVerificationState | null>(null);

  const handleImport = (raw: string, byteLength?: number, fixtureFlag = false) => {
    const res = validateEmpiricalV2Payload(raw, byteLength);
    setProvenance(res.provenanceState);
    if (!res.valid || !res.data) {
      setErrors(res.errors);
      return;
    }
    setErrors([]);
    setIsFixturePreview(fixtureFlag);
    onRunChange(res.data);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonText(text);
    handleImport(text, file.size, false);
    e.target.value = '';
  };

  const clusterStats = useMemo(
    () => (loadedRun ? computeClusterStatistics(loadedRun) : []),
    [loadedRun],
  );
  const transferMatrix = useMemo(
    () => (loadedRun ? computeEmpiricalTransferMatrix(loadedRun) : []),
    [loadedRun],
  );
  const auditReport = useMemo(
    () => (loadedRun ? buildStatisticalAudit(loadedRun) : null),
    [loadedRun],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="border-b border-slate-200 pb-5">
        <p className="font-mono text-xs text-slate-500">
          Empirical Results · JSON Schema 2020-12 (vgcl.empirical.v2) · Three-Tier Provenance Audit
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Empirical Experiment Validator & Statistical Analysis
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600">
          Imports completed experimental exports with per-seed observations, full 8×8
          intervention-by-evaluation matrices, Welch’s t-tests, and Holm-Bonferroni correction.
          Local JSON validation never treats user-supplied metadata as cryptographic proof.
        </p>
      </section>

      {!loadedRun ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Untested Hypothesis Notice & File Import */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
            <div className="flex items-start gap-3">
              <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  No Empirical Fine-Tuning Run Loaded
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  The central VGCL research hypothesis remains empirically untested until upstream
                  fine-tuning and evaluation runs complete and produce a{' '}
                  <span className="font-mono">vgcl.empirical.v2</span> export.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
              <div className="font-semibold text-slate-900">vgcl.empirical.v2 Requirements</div>
              <div>• Full experiment identity (7–40 hex commit SHA, base model, tokenizer, policy hash)</div>
              <div>• Treatment & control conditions with seed-level observations (successes ≤ trials)</div>
              <div>• All 8 baseline evaluations (FC_01–FC_08) and stage-level resource entries</div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Upload className="h-4 w-4" />
                <span>Upload vgcl.empirical.v2 (.json)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleImport(
                    JSON.stringify(EMPIRICAL_V2_SCHEMA_FIXTURE, null, 2),
                    undefined,
                    true,
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileCheck2 className="h-4 w-4" />
                <span>Inspect v2 Schema Fixture</span>
              </button>
            </div>
          </section>

          {/* Direct JSON Paste Validator */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Paste vgcl.empirical.v2 Payload
              </h2>
              <p className="text-xs text-slate-500">
                Runs Ajv JSON Schema 2020-12 checks plus semantic consistency verification.
              </p>
            </div>

            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={8}
              placeholder='{"schemaVersion": "vgcl.empirical.v2", ...}'
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />

            {errors.length > 0 && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                  <span>Import Rejected ({errors.length} issue{errors.length > 1 ? 's' : ''})</span>
                </div>
                <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto font-mono text-[11px]">
                  {errors.map((err, i) => (
                    <li key={i}>• {err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleImport(jsonText, undefined, false)}
                disabled={!jsonText.trim()}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
              >
                Validate & Load v2 Export
              </button>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Fixture Warning if applicable */}
          {isFixturePreview && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
              <strong>Schema Fixture Preview Active:</strong> This payload is a format-verification
              fixture demonstrating the <span className="font-mono">vgcl.empirical.v2</span>{' '}
              contract and statistical tables. It is NOT real experimental data.
            </div>
          )}

          {/* Three Separate Provenance States */}
          {provenance && (
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Three-Tier Provenance Verification Status
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onRunChange(null);
                    setIsFixturePreview(false);
                    setProvenance(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Unload Export</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>1. Schema-valid</span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    Passed JSON Schema 2020-12 structural validation for vgcl.empirical.v2.
                  </p>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>2. Consistent & Provenance Supplied</span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    Identity fields, seed mapping, and count bounds passed local audit.
                  </p>
                </div>

                <div className="rounded-lg border border-amber-300 bg-amber-50/60 p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-900">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    <span>3. Provenance Authenticated: No</span>
                  </div>
                  <p className="mt-1 text-amber-900">{provenance.authenticationNote}</p>
                </div>
              </div>
            </section>
          )}

          {/* Experiment Identity */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Experiment Identity</h2>
            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="text-slate-500">Run ID</div>
                <div className="font-mono font-semibold text-slate-900">
                  {loadedRun.experimentIdentity.runId}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Commit SHA</div>
                <div className="font-mono text-slate-900">
                  {loadedRun.experimentIdentity.commitSha}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Base Model / Tokenizer</div>
                <div className="font-mono text-slate-900">
                  {loadedRun.experimentIdentity.baseModel}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Freeze & Eval Policy</div>
                <div className="font-mono text-slate-900">
                  {loadedRun.experimentIdentity.experimentFreezeRef} ·{' '}
                  {loadedRun.experimentIdentity.evaluationPolicy}
                </div>
              </div>
            </div>
          </section>

          {/* Statistical Inference Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                Seed-Level Statistical Comparison (Welch’s t-Test & Holm-Bonferroni)
              </h2>
              <p className="text-xs text-slate-500">
                Reports per-seed rates, arm means/SDs, absolute difference, Hedges’ g, Welch p-value, and Holm-adjusted p-value.
              </p>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Evaluation Cluster</th>
                    <th className="py-2 pr-3 font-medium">Baseline</th>
                    <th className="py-2 pr-3 font-medium text-blue-700">FT Mean (SD)</th>
                    <th className="py-2 pr-3 font-medium text-teal-700">UC Mean (SD)</th>
                    <th className="py-2 pr-3 font-medium">Abs Diff</th>
                    <th className="py-2 pr-3 font-medium">Hedges g</th>
                    <th className="py-2 pr-3 font-medium">Welch p</th>
                    <th className="py-2 pr-3 font-medium">Holm p</th>
                    <th className="py-2 font-medium">Inference Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {clusterStats.map((row) => (
                    <tr key={row.evaluationCluster}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {row.evaluationCluster.slice(0, 5)}
                      </td>
                      <td className="py-2.5 pr-3">{(row.baselineRate * 100).toFixed(1)}%</td>
                      <td className="py-2.5 pr-3 text-blue-800">
                        {(row.targetedMean * 100).toFixed(1)}% ({(row.targetedSd * 100).toFixed(2)})
                      </td>
                      <td className="py-2.5 pr-3 text-teal-800">
                        {(row.uniformMean * 100).toFixed(1)}% ({(row.uniformSd * 100).toFixed(2)})
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {row.absoluteDifference >= 0 ? '+' : ''}
                        {(row.absoluteDifference * 100).toFixed(2)} pp
                      </td>
                      <td className="py-2.5 pr-3">
                        {row.hedgesG !== null ? row.hedgesG.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        {row.rawPValue !== null ? row.rawPValue.toFixed(4) : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        {row.holmAdjustedPValue !== null ? row.holmAdjustedPValue.toFixed(4) : '—'}
                      </td>
                      <td className="py-2.5 font-sans text-[11px] text-slate-600">
                        {row.inferenceStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {auditReport && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
                <div className="font-semibold text-slate-900">
                  Statistical Design & Limitations
                </div>
                {auditReport.limitations.map((lim, i) => (
                  <div key={i}>• {lim}</div>
                ))}
              </div>
            )}
          </section>

          {/* 8x8 Empirical Transfer Matrix M[k, j] */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Empirical Transfer Matrix M[k, j] = P(Solve(E_j) | C_k) − P(Solve(E_j) | Base)
            </h2>
            <p className="text-xs text-slate-500">
              Row = intervention cluster C_k · Column = evaluation cluster E_j. Unprobed interventions remain empty (—).
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-center font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 text-left">Intervention \ Eval</th>
                    {CANONICAL_CLUSTER_IDS.map((c) => (
                      <th key={c} className="px-2 py-2">
                        {c.slice(0, 5)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {CANONICAL_CLUSTER_IDS.map((rowId, rIdx) => (
                    <tr key={rowId}>
                      <td className="py-2 pr-3 text-left font-semibold text-slate-900">
                        {rowId.slice(0, 5)}
                      </td>
                      {transferMatrix[rIdx]?.map((val, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-2 py-2 ${
                            val === null
                              ? 'text-slate-300'
                              : val > 0
                                ? 'bg-blue-50/70 font-semibold text-blue-900'
                                : val < 0
                                  ? 'bg-amber-50/70 font-semibold text-amber-900'
                                  : 'text-slate-700'
                          }`}
                        >
                          {val === null
                            ? '—'
                            : `${val >= 0 ? '+' : ''}${(val * 100).toFixed(1)}%`}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
