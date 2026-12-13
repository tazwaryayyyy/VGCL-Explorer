import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Trash2,
  FlaskConical,
  FileCheck2,
} from 'lucide-react';
import { EMPIRICAL_V3_SCHEMA_FIXTURE } from '../data/fixtures/empiricalV3Fixture';
import {
  MAX_EMPIRICAL_IMPORT_BYTES,
  validateEmpiricalV3Payload,
} from '../imports/empirical';
import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';
import { buildStatisticalAudit } from '../statistics/audit';
import {
  computeClusterStatistics,
  computeEmpiricalTransferMatrix,
  getAvailableEvaluationDatasets,
  getAvailableInterventionClusters,
} from '../statistics/endpoints';
import { ClusterId, EmpiricalRunV3, ProvenanceVerificationState } from '../types/vgcl';

interface EmpiricalResultsProps {
  loadedRun: EmpiricalRunV3 | null;
  onRunChange: (run: EmpiricalRunV3 | null) => void;
}

const DEFAULT_REJECTED_PROVENANCE: ProvenanceVerificationState = {
  schemaValid: false,
  internallyConsistentAndSupplied: false,
  provenanceAuthenticated: false,
  authenticationNote:
    'Local browser validation checks schema and internal consistency only; remote provenance authentication requires independent upstream verification.',
};

export const EmpiricalResults: React.FC<EmpiricalResultsProps> = ({
  loadedRun,
  onRunChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isFixturePreview, setIsFixturePreview] = useState<boolean>(false);
  const [jsonText, setJsonText] = useState<string>('');
  const [errors, setErrors] = useState<string[]>([]);
  const [provenance, setProvenance] = useState<ProvenanceVerificationState | null>(null);

  const availableDatasets = useMemo(
    () => (loadedRun ? getAvailableEvaluationDatasets(loadedRun) : []),
    [loadedRun],
  );
  const availableInterventions = useMemo(
    () => (loadedRun ? getAvailableInterventionClusters(loadedRun) : []),
    [loadedRun],
  );

  const [selectedDataset, setSelectedDataset] = useState<string>('');
  const [selectedIntervention, setSelectedIntervention] = useState<ClusterId>(
    'FC_01_MICRO_CORRECTNESS',
  );

  useEffect(() => {
    if (!loadedRun) return;
    if (availableDatasets.length > 0 && !availableDatasets.includes(selectedDataset)) {
      setSelectedDataset(availableDatasets[0]);
    }
    if (
      availableInterventions.length > 0 &&
      !availableInterventions.includes(selectedIntervention)
    ) {
      setSelectedIntervention(availableInterventions[0]);
    }
  }, [
    loadedRun,
    availableDatasets,
    availableInterventions,
    selectedDataset,
    selectedIntervention,
  ]);

  const activeDataset = availableDatasets.includes(selectedDataset)
    ? selectedDataset
    : availableDatasets[0] ?? '';
  const activeIntervention = availableInterventions.includes(selectedIntervention)
    ? selectedIntervention
    : availableInterventions[0] ?? 'FC_01_MICRO_CORRECTNESS';

  const handleImport = (raw: string, byteLength?: number, fixtureFlag = false) => {
    const res = validateEmpiricalV3Payload(raw, byteLength);
    setProvenance(res.provenanceState);
    if (!res.valid || !res.data) {
      // Clear any previously loaded run so stale numbers never persist beneath a failed import.
      onRunChange(null);
      setIsFixturePreview(false);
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

    if (file.size > MAX_EMPIRICAL_IMPORT_BYTES) {
      onRunChange(null);
      setIsFixturePreview(false);
      setProvenance(DEFAULT_REJECTED_PROVENANCE);
      setErrors([
        `Import exceeds maximum allowed size of ${MAX_EMPIRICAL_IMPORT_BYTES / (1024 * 1024)} MB (selected file is ${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
      ]);
      e.target.value = '';
      return;
    }

    try {
      const text = await file.text();
      setJsonText(text);
      handleImport(text, file.size, false);
    } catch (err) {
      onRunChange(null);
      setIsFixturePreview(false);
      setProvenance(DEFAULT_REJECTED_PROVENANCE);
      setErrors([
        `Failed to read selected file: ${err instanceof Error ? err.message : 'Unable to read file'}`,
      ]);
    } finally {
      e.target.value = '';
    }
  };

  const clusterStats = useMemo(
    () =>
      loadedRun
        ? computeClusterStatistics(loadedRun, activeDataset, activeIntervention)
        : [],
    [loadedRun, activeDataset, activeIntervention],
  );
  const transferMatrix = useMemo(
    () => (loadedRun ? computeEmpiricalTransferMatrix(loadedRun, activeDataset) : []),
    [loadedRun, activeDataset],
  );
  const auditReport = useMemo(
    () =>
      loadedRun
        ? buildStatisticalAudit(loadedRun, activeDataset, activeIntervention)
        : null,
    [loadedRun, activeDataset, activeIntervention],
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="border-b border-slate-200 pb-5">
        <p className="font-mono text-xs text-slate-500">
          Empirical Results · JSON Schema 2020-12 (vgcl.empirical.v3) · Three-Tier Provenance Audit
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Empirical Experiment Validator & Statistical Analysis
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600">
          Imports completed experimental exports with per-seed observations scoped by benchmark
          dataset and intervention cluster, pre-registered seed schedule checks ([42, 1337, 2026]),
          Cohen’s d (primary) and Hedges’ g (supplementary), and Welch’s t-tests. Supports primary
          cluster-level Pass@1 analysis and partial off-target cluster breakdown rather than the full
          registered secondary endpoint suite. Local JSON validation never treats user-supplied
          metadata as cryptographic proof.
        </p>
      </section>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleFileUpload}
        className="hidden"
      />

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
                  <span className="font-mono">vgcl.empirical.v3</span> export.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1.5">
              <div className="font-semibold text-slate-900">vgcl.empirical.v3 Requirements</div>
              <div>
                • Full 40-hex commit SHA, base model, tokenizerId, structured fineTuningConfig, and policy hash
              </div>
              <div>
                • Treatment & control conditions with complete 8-cluster dataset coverage (successes ≤ trials)
              </div>
              <div>
                • Dataset-specific baseline evaluations (FC_01–FC_08) and canonical stageBudgets.metricId
                parity (per-run mean convention reconciled against conditions)
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Upload className="h-4 w-4" />
                <span>Upload vgcl.empirical.v3 (.json)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleImport(
                    JSON.stringify(EMPIRICAL_V3_SCHEMA_FIXTURE, null, 2),
                    undefined,
                    true,
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileCheck2 className="h-4 w-4" />
                <span>Inspect v3 Schema Fixture</span>
              </button>
            </div>
          </section>

          {/* Direct JSON Paste Validator */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Paste vgcl.empirical.v3 Payload
              </h2>
              <p className="text-xs text-slate-500">
                Runs Ajv JSON Schema 2020-12 checks plus semantic consistency verification.
              </p>
            </div>

            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={8}
              placeholder='{"schemaVersion": "vgcl.empirical.v3", ...}'
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />

            {errors.length > 0 && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="h-4 w-4 text-rose-600" />
                  <span>
                    Import Rejected ({errors.length} issue{errors.length > 1 ? 's' : ''})
                  </span>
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
                Validate & Load v3 Export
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
              fixture demonstrating the <span className="font-mono">vgcl.empirical.v3</span>{' '}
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
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import Another (.json)</span>
                  </button>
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
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>1. Schema-valid</span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    Passed JSON Schema 2020-12 structural validation for vgcl.empirical.v3.
                  </p>
                </div>

                <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>2. Consistent & Provenance Supplied</span>
                  </div>
                  <p className="mt-1 text-slate-600">
                    Identity fields, dataset coverage, and count bounds passed local audit.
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

          {/* Experiment Identity & Endpoint Scope */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Experiment Identity & Comparison Scope
            </h2>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <div className="text-slate-500">Run ID</div>
                <div className="font-mono font-semibold text-slate-900">
                  {loadedRun.experimentIdentity.runId}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Commit SHA (40-hex)</div>
                <div className="break-all font-mono text-slate-900">
                  {loadedRun.experimentIdentity.commitSha}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Base Model & Tokenizer</div>
                <div className="font-mono text-slate-900">
                  {loadedRun.experimentIdentity.baseModel}
                </div>
                <div className="font-mono text-[11px] text-slate-600">
                  Tokenizer: {loadedRun.experimentIdentity.tokenizerId}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Freeze, Eval & Fine-Tuning Spec</div>
                <div className="font-mono text-slate-900">
                  {loadedRun.experimentIdentity.experimentFreezeRef} ·{' '}
                  {loadedRun.experimentIdentity.evaluationPolicy}
                </div>
                <div className="font-mono text-[11px] text-slate-600">
                  {loadedRun.experimentIdentity.fineTuningConfig.method} r=
                  {loadedRun.experimentIdentity.fineTuningConfig.loraRank}/α=
                  {loadedRun.experimentIdentity.fineTuningConfig.loraAlpha} ·{' '}
                  {loadedRun.experimentIdentity.fineTuningConfig.optimizer} lr=
                  {loadedRun.experimentIdentity.fineTuningConfig.learningRate} (
                  {loadedRun.experimentIdentity.fineTuningConfig.lrScheduler},{' '}
                  {loadedRun.experimentIdentity.fineTuningConfig.epochs} ep, bs=
                  {loadedRun.experimentIdentity.fineTuningConfig.effectiveBatchSize})
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-slate-700">Evaluation Dataset Scope</span>
                <select
                  value={activeDataset}
                  onChange={(e) => setSelectedDataset(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900"
                >
                  {availableDatasets.map((ds) => (
                    <option key={ds} value={ds}>
                      {ds}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs">
                <span className="font-medium text-slate-700">
                  Targeted Intervention Cluster Scope
                </span>
                <select
                  value={activeIntervention}
                  onChange={(e) => setSelectedIntervention(e.target.value as ClusterId)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900"
                >
                  {availableInterventions.map((cl) => (
                    <option key={cl} value={cl}>
                      {cl}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {/* Protocol Compliance & Test Evaluability Alerts */}
          {auditReport &&
            (!auditReport.seedScheduleCompliant ||
              !auditReport.budgetParityPassed ||
              auditReport.primaryStatisticalTestStatus !== 'Welch evaluated') && (
              <div
                role="status"
                className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900"
              >
                {auditReport.primaryStatisticalTestStatus !== 'Welch evaluated' && (
                  <div>
                    <strong>Primary Test Not Evaluable ({auditReport.primaryStatisticalTestStatus}):</strong>{' '}
                    {auditReport.primaryStatisticalTestStatus === 'Zero variance'
                      ? 'Outcomes are identical across seeds in both arms, so Welch’s t-test is undefined and the primary endpoint remains Descriptive only (never Confirmatory).'
                      : auditReport.primaryStatisticalTestStatus === 'Insufficient sample size'
                        ? 'Fewer than 2 seeds with valid trials in one or both arms; Welch’s t-test is not evaluable.'
                        : 'No observations are available for the active dataset and intervention scope.'}
                  </div>
                )}
                {!auditReport.seedScheduleCompliant && (
                  <div>
                    <strong>Pre-registered Seed Schedule Not Met:</strong> Active scope uses FT seeds [
                    {auditReport.observedTargetedSeeds.join(', ') || 'none'}] and UC seeds [
                    {auditReport.observedUniformSeeds.join(', ') || 'none'}] rather than the registered
                    schedule [42, 1337, 2026].
                  </div>
                )}
                {!auditReport.budgetParityPassed && (
                  <div>
                    <strong>Measured Budget Parity Not Verified:</strong> Confirmatory status requires
                    measured identical budgets across conditions and all 7 canonical stage-budget axes
                    (with per-run mean reconciliation). Welch’s t-test and effect sizes remain computed
                    below when evaluable, while protocol confirmatory status is withheld:
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 font-mono text-[11px]">
                      {auditReport.budgetParityIssues.slice(0, 5).map((issue, idx) => (
                        <li key={idx}>{issue}</li>
                      ))}
                      {auditReport.budgetParityIssues.length > 5 && (
                        <li>+{auditReport.budgetParityIssues.length - 5} additional budget parity issue(s)</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )}

          {/* Statistical Inference Table */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-base font-semibold text-slate-900">
                Cluster-Level Pass@1 Comparison ({activeDataset} ·{' '}
                {activeIntervention.slice(0, 5)} vs Uniform Control)
              </h2>
              <p className="text-xs text-slate-500">
                Reports PRIMARY target cluster Pass@1 and 7 OFF_TARGET_CLUSTER exploratory breakdown
                rows (Holm adjustment scoped to each group, not the full registered secondary
                endpoint family). Only an evaluable PRIMARY Welch test satisfying both [42, 1337,
                2026] seeds and Measured budget parity achieves Confirmatory status.{' '}
                <span className="font-medium text-slate-700">
                  Confirmatory means: Protocol-compliant confirmatory analysis: eligible for
                  registered inference. Outcome and statistical significance are reported separately.
                </span>
              </p>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Eval Cluster</th>
                    <th className="py-2 pr-3 font-medium">Grouping</th>
                    <th className="py-2 pr-3 font-medium">Baseline</th>
                    <th className="py-2 pr-3 font-medium text-blue-700">FT Mean (SD)</th>
                    <th className="py-2 pr-3 font-medium text-teal-700">UC Mean (SD)</th>
                    <th className="py-2 pr-3 font-medium">Abs Diff</th>
                    <th className="py-2 pr-3 font-medium">Cohen d</th>
                    <th className="py-2 pr-3 font-medium">Hedges g</th>
                    <th className="py-2 pr-3 font-medium">Welch p</th>
                    <th className="py-2 pr-3 font-medium">Group Holm p</th>
                    <th className="py-2 font-medium">Confirmatory & Inference Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {clusterStats.map((row) => (
                    <tr
                      key={row.evaluationCluster}
                      className={row.endpointTier === 'PRIMARY' ? 'bg-blue-50/30' : undefined}
                    >
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {row.evaluationCluster.slice(0, 5)}
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-[11px] font-semibold ${
                          row.endpointTier === 'PRIMARY' ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      >
                        {row.endpointTier}
                      </td>
                      <td className="py-2.5 pr-3">
                        {row.baselineRate !== null
                          ? `${(row.baselineRate * 100).toFixed(1)}%`
                          : '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-blue-800">
                        {row.targetedMean !== null
                          ? `${(row.targetedMean * 100).toFixed(1)}% (${
                              row.targetedSd !== null ? (row.targetedSd * 100).toFixed(2) : '—'
                            })`
                          : '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-teal-800">
                        {row.uniformMean !== null
                          ? `${(row.uniformMean * 100).toFixed(1)}% (${
                              row.uniformSd !== null ? (row.uniformSd * 100).toFixed(2) : '—'
                            })`
                          : '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {row.absoluteDifference !== null
                          ? `${row.absoluteDifference >= 0 ? '+' : ''}${(
                              row.absoluteDifference * 100
                            ).toFixed(2)} pp`
                          : '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold">
                        {row.cohensD !== null ? row.cohensD.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {row.hedgesG !== null ? row.hedgesG.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        {row.rawPValue !== null ? row.rawPValue.toFixed(4) : '—'}
                      </td>
                      <td className="py-2.5 pr-3">
                        {row.holmAdjustedPValue !== null ? row.holmAdjustedPValue.toFixed(4) : '—'}
                      </td>
                      <td className="py-2.5 font-sans text-[11px] text-slate-600">
                        <div className="mb-0.5">
                          <span
                            title={
                              row.confirmatoryStatus === 'Confirmatory'
                                ? 'Protocol-compliant confirmatory analysis: eligible for registered inference. Outcome and statistical significance are reported separately.'
                                : undefined
                            }
                            className={`inline-block rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              row.confirmatoryStatus === 'Confirmatory'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : row.confirmatoryStatus === 'Exploratory (non-confirmatory)'
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {row.confirmatoryStatus}
                          </span>
                        </div>
                        {row.confirmatoryStatus === 'Confirmatory' && (
                          <div className="mb-0.5 text-[11px] font-medium text-emerald-900">
                            Protocol-compliant confirmatory analysis: eligible for registered
                            inference. Outcome and statistical significance are reported separately.
                          </div>
                        )}
                        <div>{row.inferenceStatus}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {auditReport && (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <div className="text-xs font-semibold text-slate-900">
                    Pre-Registered Endpoint Coverage (docs/EXPERIMENT_FREEZE.md)
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3 text-xs">
                    {auditReport.registeredEndpoints.map((ep) => (
                      <div
                        key={ep.name}
                        className="rounded border border-slate-200 bg-slate-50/70 p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-900">{ep.name}</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] ${
                              ep.explorerStatus === 'Evaluated'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : ep.explorerStatus === 'Partial (Descriptive)'
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {ep.explorerStatus}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-slate-500">
                          Tier: {ep.registeredTier}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">{ep.note}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-1">
                  <div className="font-semibold text-slate-900">
                    Statistical Design & Limitations
                  </div>
                  {auditReport.limitations.map((lim, i) => (
                    <div key={i}>• {lim}</div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 8x8 Empirical Transfer Matrix M[k, j] */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Empirical Transfer Matrix ({activeDataset}) M[k, j] = mean_seed(P(Solve(E_j) | C_k))
              − P(Solve(E_j) | Base)
            </h2>
            <p className="text-xs text-slate-500">
              Row = intervention cluster C_k · Column = evaluation cluster E_j. Unprobed
              interventions remain empty (—).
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
