import React, { useRef, useState } from 'react';
import { Upload, FileCheck2, AlertCircle, Trash2, FlaskConical } from 'lucide-react';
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
import { validateEmpiricalExport } from '../engine/empiricalValidator';
import { EmpiricalRunExport } from '../types/vgcl';

const SCHEMA_TEMPLATE_SAMPLE: EmpiricalRunExport = {
  schemaVersion: 'vgcl.empirical.v1',
  runId: 'schema-fixture-example',
  status: 'validated',
  provenance: {
    sourceRepository: 'https://github.com/tazwaryayyyy/VGCL_Pipeline',
    commitSha: 'fixture-only-not-empirical',
    experimentFreezeRef: 'docs/EXPERIMENT_FREEZE.md',
    exportedAt: '2026-12-10T00:00:00Z',
    evaluatorNotes:
      'Format-verification fixture demonstrating vgcl.empirical.v1 provenance and evaluation structure. Not an empirical training result.',
  },
  budgets: [
    {
      condition: 'failure_targeted',
      label: 'Failure-Targeted Curriculum',
      provenanceTag: 'Schema Fixture',
      generationAttempts: { value: 240, unit: 'attempts', recordedAt: 'Stage 1', measurementNote: 'Fixed budget' },
      primaryApprovals: { value: 118, unit: 'approvals', recordedAt: 'Stage 5', measurementNote: 'Verified' },
      apiCalls: { value: 640, unit: 'calls', recordedAt: 'Stages 1-4', measurementNote: 'Recorded' },
      verificationCostUsd: { value: 0.85, unit: 'USD', recordedAt: 'Stage 2', measurementNote: 'Recorded' },
      probingCostUsd: { value: 4.12, unit: 'USD', recordedAt: 'Stage 3', measurementNote: 'Recorded' },
      trainingTokens: { value: 2150000, unit: 'tokens', recordedAt: 'Fine-tune', measurementNote: 'Recorded' },
      computeGpuHours: { value: 4.5, unit: 'GPU-hrs', recordedAt: 'Fine-tune', measurementNote: 'Recorded' },
    },
    {
      condition: 'uniform_control',
      label: 'Uniform Control Curriculum',
      provenanceTag: 'Schema Fixture',
      generationAttempts: { value: 240, unit: 'attempts', recordedAt: 'Stage 1', measurementNote: 'Fixed budget' },
      primaryApprovals: { value: 89, unit: 'approvals', recordedAt: 'Stage 5', measurementNote: 'Verified' },
      apiCalls: { value: 612, unit: 'calls', recordedAt: 'Stages 1-4', measurementNote: 'Recorded' },
      verificationCostUsd: { value: 0.82, unit: 'USD', recordedAt: 'Stage 2', measurementNote: 'Recorded' },
      probingCostUsd: { value: 3.74, unit: 'USD', recordedAt: 'Stage 3', measurementNote: 'Recorded' },
      trainingTokens: { value: 2150000, unit: 'tokens', recordedAt: 'Fine-tune', measurementNote: 'Matched' },
      computeGpuHours: { value: 4.5, unit: 'GPU-hrs', recordedAt: 'Fine-tune', measurementNote: 'Matched' },
    },
  ],
  clusterEvaluations: [
    { clusterId: 'C1', baselinePassRate: 0.42, failureTargetedPassRate: 0.56, uniformControlPassRate: 0.48, sampleCount: 60 },
    { clusterId: 'C2', baselinePassRate: 0.38, failureTargetedPassRate: 0.52, uniformControlPassRate: 0.45, sampleCount: 60 },
    { clusterId: 'C3', baselinePassRate: 0.46, failureTargetedPassRate: 0.59, uniformControlPassRate: 0.51, sampleCount: 60 },
    { clusterId: 'C4', baselinePassRate: 0.35, failureTargetedPassRate: 0.51, uniformControlPassRate: 0.41, sampleCount: 60 },
    { clusterId: 'C5', baselinePassRate: 0.44, failureTargetedPassRate: 0.55, uniformControlPassRate: 0.47, sampleCount: 60 },
    { clusterId: 'C6', baselinePassRate: 0.31, failureTargetedPassRate: 0.44, uniformControlPassRate: 0.38, sampleCount: 60 },
    { clusterId: 'C7', baselinePassRate: 0.52, failureTargetedPassRate: 0.61, uniformControlPassRate: 0.58, sampleCount: 60 },
    { clusterId: 'C8', baselinePassRate: 0.39, failureTargetedPassRate: 0.49, uniformControlPassRate: 0.43, sampleCount: 60 },
  ],
};

export const EmpiricalResults: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importedRun, setImportedRun] = useState<EmpiricalRunExport | null>(null);
  const [isFixturePreview, setIsFixturePreview] = useState<boolean>(false);
  const [jsonInput, setJsonInput] = useState<string>('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const handleValidateAndLoad = (raw: string, fixtureFlag = false) => {
    const res = validateEmpiricalExport(raw);
    if (!res.valid || !res.data) {
      setValidationErrors(res.errors);
      return;
    }
    setValidationErrors([]);
    setImportedRun(res.data);
    setIsFixturePreview(fixtureFlag);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonInput(text);
    handleValidateAndLoad(text, false);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Empirical Results · Schema vgcl.empirical.v1 · Strict Provenance Isolation
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Validated Experiment Run Inspector
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Inspect completed fine-tuning and evaluation exports from VGCL Pipeline. Imported runs
            retain full commit and freeze provenance and are never mixed with synthetic simulation
            data.
          </p>
        </div>
      </section>

      {!importedRun ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Empty / Untested Status Notice */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
            <div className="flex items-start gap-3">
              <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  No Validated Empirical Run Loaded
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  The central VGCL hypothesis remains empirically untested until the corresponding
                  fine-tuning and evaluation comparison is completed in VGCL Pipeline.
                </p>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
              <div className="font-semibold text-slate-900">Required Export Contract</div>
              <ul className="mt-2 space-y-1">
                <li>• Schema version must equal <span className="font-mono">vgcl.empirical.v1</span></li>
                <li>• Status must be <span className="font-mono">validated</span></li>
                <li>• Provenance must include repository URL, commit SHA, and experiment freeze ref</li>
                <li>• Cluster pass rates must bind to C1–C8 with sample counts</li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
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
                <span>Upload Validated Export (.json)</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleValidateAndLoad(JSON.stringify(SCHEMA_TEMPLATE_SAMPLE, null, 2), true)
                }
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileCheck2 className="h-4 w-4" />
                <span>Inspect Schema Fixture</span>
              </button>
            </div>
          </section>

          {/* Direct JSON Paste Validator */}
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Paste Experiment Export JSON
              </h2>
              <p className="text-xs text-slate-500">
                Validate a JSON export payload directly against the vgcl.empirical.v1 schema.
              </p>
            </div>

            <textarea
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              rows={8}
              placeholder='{"schemaVersion": "vgcl.empirical.v1", "runId": "...", "status": "validated", ...}'
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />

            {validationErrors.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  <span>Schema Validation Failed</span>
                </div>
                <ul className="mt-1.5 space-y-1">
                  {validationErrors.map((err, idx) => (
                    <li key={idx}>• {err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleValidateAndLoad(jsonInput, false)}
                disabled={!jsonInput.trim()}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
              >
                Validate & Load Export
              </button>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Provenance Banner */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-semibold text-blue-700">
                    {importedRun.runId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700">
                    {isFixturePreview
                      ? 'Schema Fixture Preview (Not Empirical Data)'
                      : 'Validated Empirical Run'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-500">{importedRun.schemaVersion}</span>
                </div>
                <p className="mt-2 text-sm text-slate-700">
                  {importedRun.provenance.evaluatorNotes}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-slate-500">
                  <span>Commit: {importedRun.provenance.commitSha}</span>
                  <span>Freeze: {importedRun.provenance.experimentFreezeRef}</span>
                  <span>Exported: {importedRun.provenance.exportedAt}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setImportedRun(null);
                  setIsFixturePreview(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Unload Run</span>
              </button>
            </div>
          </section>

          {/* Empirical Pass Rate Comparison */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-base font-semibold text-slate-900">
              Cluster Pass Rates (Baseline vs. Uniform Control vs. Failure-Targeted)
            </h3>
            <p className="text-xs text-slate-500">
              Evaluated pass rates from the loaded export file across clusters C1–C8.
            </p>

            <div className="mt-4 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={importedRun.clusterEvaluations.map((row) => ({
                    ...row,
                    baselinePct: Number((row.baselinePassRate * 100).toFixed(1)),
                    ftPct: Number((row.failureTargetedPassRate * 100).toFixed(1)),
                    ucPct: Number((row.uniformControlPassRate * 100).toFixed(1)),
                  }))}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="clusterId" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: '#475569' }}
                  />
                  <Tooltip
                    formatter={(value: number) => `${value.toFixed(1)}%`}
                    contentStyle={{ borderRadius: '8px', borderColor: '#CBD5E1', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="baselinePct" name="Base Model" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ucPct" name="Uniform Control" fill="#0D9488" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ftPct" name="Failure-Targeted" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
