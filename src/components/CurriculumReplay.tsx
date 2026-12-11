import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Download,
  Info,
} from 'lucide-react';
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
import {
  createEmptyLedger,
  exportReplayAsCsv,
  runPolicyComparisonReplay,
} from '../policies/replay';
import { CLUSTERS } from '../protocol/clusters';
import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import {
  ClusterId,
  LedgerState,
  ReplayBudgetMode,
  SubtypeId,
  TargetedSelectionTrace,
  UniformSelectionTrace,
} from '../types/vgcl';

const SEED_OPTIONS = [2026, 1337, 4096];

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const CurriculumReplay: React.FC = () => {
  const [targetCluster, setTargetCluster] = useState<ClusterId>('FC_01_MICRO_CORRECTNESS');
  const [budgetMode, setBudgetMode] = useState<ReplayBudgetMode>('candidate_attempts');
  const [budgetTarget, setBudgetTarget] = useState<number>(36);
  const [seed, setSeed] = useState<number>(2026);
  const [initialLedger, setInitialLedger] = useState<LedgerState>(() => createEmptyLedger());
  const [showLedgerEditor, setShowLedgerEditor] = useState<boolean>(false);

  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const comparison = useMemo(
    () =>
      runPolicyComparisonReplay({
        targetCluster,
        budgetMode,
        budgetTarget,
        seed,
        initialLedger,
      }),
    [targetCluster, budgetMode, budgetTarget, seed, initialLedger],
  );

  const maxSteps = Math.max(
    comparison.targetedSteps.length,
    comparison.uniformSteps.length,
  );

  useEffect(() => {
    setCurrentStepIdx((prev) => Math.min(prev, Math.max(0, maxSteps - 1)));
  }, [maxSteps]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentStepIdx((prev) => {
        if (prev >= maxSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 450);
    return () => window.clearInterval(timer);
  }, [isPlaying, maxSteps]);

  const ftStep =
    comparison.targetedSteps[
      Math.min(currentStepIdx, comparison.targetedSteps.length - 1)
    ];
  const ucStep =
    comparison.uniformSteps[
      Math.min(currentStepIdx, comparison.uniformSteps.length - 1)
    ];

  const ftDetail = ftStep?.selectionDetail as TargetedSelectionTrace | undefined;
  const ucDetail = ucStep?.selectionDetail as UniformSelectionTrace | undefined;

  const subtypeChartData = useMemo(() => {
    return CANONICAL_SUBTYPE_IDS.map((s) => ({
      subtype: `Type ${s}`,
      ftAccepted: ftStep ? ftStep.ledgerAfter[s].accepted : 0,
      ucAccepted: ucStep ? ucStep.ledgerAfter[s].accepted : 0,
      ftAttempts: ftStep ? ftStep.ledgerAfter[s].attempts : 0,
      ucAttempts: ucStep ? ucStep.ledgerAfter[s].attempts : 0,
    }));
  }, [ftStep, ucStep]);

  const updateInitialSubtype = (
    sub: SubtypeId,
    field: 'attempts' | 'accepted',
    val: number,
  ) => {
    const safeVal = Math.max(0, Math.min(50, Math.floor(val)));
    setInitialLedger((prev) => {
      const next = { ...prev, [sub]: { ...prev[sub] } };
      if (field === 'accepted') {
        next[sub].accepted = safeVal;
        if (next[sub].attempts < safeVal) next[sub].attempts = safeVal;
      } else {
        next[sub].attempts = safeVal;
        if (next[sub].accepted > safeVal) next[sub].accepted = safeVal;
      }
      return next;
    });
    setCurrentStepIdx(0);
    setIsPlaying(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="font-mono text-xs text-slate-500">
            Curriculum Replay · Batch Size 1 (Serial) · Policy-Faithful TypeScript Replay (Not CPython RNG)
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Targeted Scheduler vs. Uniform Accepted-Count Round-Robin
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Reproduces targeted_generation.py (fixed target_cluster, least-accepted subtype stratum
            intersected with compatible subtypes, never-attempted priority, w_s = 1 + 0.5 r_s) and
            uniform_generation.py (round-robin indexed by accepted count).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `vgcl-replay-${targetCluster}-seed${seed}.json`,
                JSON.stringify(comparison, null, 2),
                'application/json',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `vgcl-replay-${targetCluster}-seed${seed}.csv`,
                exportReplayAsCsv(comparison),
                'text/csv',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </section>

      {/* Configuration & Ambiguity Control Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <label className="block text-xs">
            <span className="font-medium text-slate-700">Fixed Target Cluster (Targeted Run)</span>
            <select
              value={targetCluster}
              onChange={(e) => {
                setIsPlaying(false);
                setTargetCluster(e.target.value as ClusterId);
                setCurrentStepIdx(0);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
            >
              {CLUSTERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} ({c.name})
                </option>
              ))}
            </select>
          </label>

          <div className="text-xs">
            <span className="font-medium text-slate-700">Budget Stopping Rule</span>
            <div className="mt-1.5 flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setBudgetMode('candidate_attempts');
                  setBudgetTarget(36);
                  setCurrentStepIdx(0);
                }}
                className={`flex-1 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                  budgetMode === 'candidate_attempts'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Attempt Budget
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setBudgetMode('primary_approvals');
                  setBudgetTarget(18);
                  setCurrentStepIdx(0);
                }}
                className={`flex-1 rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                  budgetMode === 'primary_approvals'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Primary Approvals
              </button>
            </div>
          </div>

          <label className="block text-xs">
            <span className="font-medium text-slate-700">
              {budgetMode === 'candidate_attempts'
                ? 'Target Candidate Attempts'
                : 'Target Primary Approvals (num_samples)'}
            </span>
            <select
              value={budgetTarget}
              onChange={(e) => {
                setIsPlaying(false);
                setBudgetTarget(Number(e.target.value));
                setCurrentStepIdx(0);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
            >
              {[12, 18, 24, 36, 48, 72].map((val) => (
                <option key={val} value={val}>
                  {val} {budgetMode === 'candidate_attempts' ? 'attempts' : 'approvals'}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-medium text-slate-700">Deterministic Replay Seed</span>
            <select
              value={seed}
              onChange={(e) => {
                setIsPlaying(false);
                setSeed(Number(e.target.value));
                setCurrentStepIdx(0);
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
            >
              {SEED_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  Seed {s}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-blue-600" />
            <span>{comparison.note}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowLedgerEditor((v) => !v)}
            className="font-medium text-blue-700 hover:underline"
          >
            {showLedgerEditor ? 'Hide Initial Ledger State' : 'Edit Initial Ledger State'}
          </button>
        </div>

        {showLedgerEditor && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2 pb-3">
              <span className="text-xs font-semibold text-slate-900">
                Initial Pre-Seeded Subtype Ledger (Applies to Both Policies)
              </span>
              <button
                type="button"
                onClick={() => {
                  setInitialLedger(createEmptyLedger());
                  setCurrentStepIdx(0);
                }}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Clear to Empty Ledger
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {CANONICAL_SUBTYPE_IDS.map((sub) => (
                <div key={sub} className="rounded border border-slate-200 bg-white p-2.5 text-xs">
                  <div className="font-mono font-semibold text-slate-900">Type {sub}</div>
                  <label className="mt-1.5 flex items-center justify-between text-[11px] text-slate-600">
                    <span>Accepted</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={initialLedger[sub].accepted}
                      onChange={(e) =>
                        updateInitialSubtype(sub, 'accepted', Number(e.target.value))
                      }
                      className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-right font-mono"
                    />
                  </label>
                  <label className="mt-1 flex items-center justify-between text-[11px] text-slate-600">
                    <span>Attempts</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={initialLedger[sub].attempts}
                      onChange={(e) =>
                        updateInitialSubtype(sub, 'attempts', Number(e.target.value))
                      }
                      className="w-14 rounded border border-slate-300 px-1.5 py-0.5 text-right font-mono"
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Playback Controls */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStepIdx(0);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStepIdx((p) => Math.max(0, p - 1));
            }}
            disabled={currentStepIdx === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <SkipBack className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (currentStepIdx >= maxSteps - 1) setCurrentStepIdx(0);
              setIsPlaying((p) => !p);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStepIdx((p) => Math.min(maxSteps - 1, p + 1));
            }}
            disabled={currentStepIdx >= maxSteps - 1}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <span>Step</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-1 items-center gap-3 sm:max-w-md">
          <label htmlFor="replay-step-range" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Step
          </label>
          <input
            id="replay-step-range"
            type="range"
            min={0}
            max={Math.max(0, maxSteps - 1)}
            value={currentStepIdx}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentStepIdx(Number(e.target.value));
            }}
            className="w-full accent-blue-600"
          />
          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
            {currentStepIdx + 1} / {maxSteps}
          </span>
        </div>
      </section>

      {/* Side-by-Side Policy Decision Mechanics */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* A. Targeted Policy Replay */}
        {ftStep && ftDetail && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  A. Failure-Targeted Scheduler
                </h2>
                <p className="font-mono text-xs text-slate-500">
                  Fixed target: {ftDetail.targetCluster} · Step {ftStep.stepIndex} of {comparison.targetedSteps.length}
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-blue-700">
                {ftStep.candidateId}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">Compatible Subtypes</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  {ftDetail.compatibleSubtypes.join(', ')}
                </div>
              </div>
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">
                  Min Accepted Stratum (min={ftDetail.minAcceptedCountOverall})
                </div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  {ftDetail.leastAcceptedStratum.join(', ')}
                </div>
              </div>
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">Eligible Pool</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  {ftDetail.eligiblePool.join(', ')}{' '}
                  {ftDetail.usedFullCompatibleFallback ? '(full fallback)' : '(stratum ∩ compat)'}
                </div>
              </div>
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">Selected & Outcome</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  Type {ftStep.selectedSubtype} → {ftStep.outcome}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1.5">
              <div>
                <span className="font-semibold text-slate-900">Never-Attempted Priority: </span>
                {ftDetail.prioritizedNeverAttempted
                  ? `Yes — selected first never-attempted subtype (${ftDetail.neverAttemptedEligible.join(', ')})`
                  : 'No never-attempted subtypes in eligible pool; weighted sampling applied.'}
              </div>
              <div className="font-mono text-[11px] text-slate-700">
                Weights (w_s = 1 + 0.5 r_s):{' '}
                {ftDetail.eligiblePool
                  .map(
                    (s) =>
                      `${s}: ${ftDetail.weightsBySubtype[s]} (r=${ftDetail.approvalRatesBySubtype[s]})`,
                  )
                  .join(' · ')}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs tabular-nums">
              <div className="rounded border border-slate-200 p-2">
                <div className="text-[11px] text-slate-500">Attempts</div>
                <div className="font-semibold text-slate-900">{ftStep.cumulativeAttempts}</div>
              </div>
              <div className="rounded border border-emerald-200 bg-emerald-50/40 p-2">
                <div className="text-[11px] text-emerald-700">Primary</div>
                <div className="font-semibold text-emerald-900">{ftStep.cumulativePrimaryApprovals}</div>
              </div>
              <div className="rounded border border-amber-200 bg-amber-50/40 p-2">
                <div className="text-[11px] text-amber-700">Auxiliary</div>
                <div className="font-semibold text-amber-900">{ftStep.cumulativeAuxiliary}</div>
              </div>
              <div className="rounded border border-slate-200 p-2">
                <div className="text-[11px] text-slate-500">Rejected / Infra</div>
                <div className="font-semibold text-slate-900">
                  {ftStep.cumulativeRejections} / {ftStep.cumulativeInfraFailures}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* B. Uniform Control Replay */}
        {ucStep && ucDetail && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  B. Uniform Control Scheduler
                </h2>
                <p className="font-mono text-xs text-slate-500">
                  Shared A–F round-robin · Step {ucStep.stepIndex} of {comparison.uniformSteps.length}
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-teal-700">
                {ucStep.candidateId}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">Accepted Count Before Step</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {ucDetail.acceptedCountBefore}
                </div>
              </div>
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">Round-Robin Index (mod 6)</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {ucDetail.roundRobinIndex} → Type {ucDetail.selectedSubtype}
                </div>
              </div>
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">Target Cluster</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  None (shared domain)
                </div>
              </div>
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">Attempt Outcome</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  {ucStep.outcome}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
              <div>
                <span className="font-semibold text-slate-900">Accepted-Counter Rule: </span>
                {ucStep.advancesAcceptedCounter
                  ? 'Primary approval — accepted counter incremented by 1; next step advances round-robin.'
                  : 'Non-primary outcome (rejected, auxiliary fallback, or infra failure) — accepted counter held constant.'}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center font-mono text-xs tabular-nums">
              <div className="rounded border border-slate-200 p-2">
                <div className="text-[11px] text-slate-500">Attempts</div>
                <div className="font-semibold text-slate-900">{ucStep.cumulativeAttempts}</div>
              </div>
              <div className="rounded border border-emerald-200 bg-emerald-50/40 p-2">
                <div className="text-[11px] text-emerald-700">Primary</div>
                <div className="font-semibold text-emerald-900">{ucStep.cumulativePrimaryApprovals}</div>
              </div>
              <div className="rounded border border-amber-200 bg-amber-50/40 p-2">
                <div className="text-[11px] text-amber-700">Auxiliary</div>
                <div className="font-semibold text-amber-900">{ucStep.cumulativeAuxiliary}</div>
              </div>
              <div className="rounded border border-slate-200 p-2">
                <div className="text-[11px] text-slate-500">Rejected / Infra</div>
                <div className="font-semibold text-slate-900">
                  {ucStep.cumulativeRejections} / {ucStep.cumulativeInfraFailures}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* C. Side-by-Side Comparison Chart & Exact Table */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h3 className="text-base font-semibold text-slate-900">
            Accepted Subtype Distribution (Primary Approvals)
          </h3>
          <p className="text-xs text-slate-500">
            Comparison of accepted counts across Types A–F at the current replay step.
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subtypeChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="subtype" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="ftAccepted" name="Targeted Accepted" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ucAccepted" name="Uniform Accepted" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h3 className="text-base font-semibold text-slate-900">
            Side-by-Side Ledger Summary
          </h3>
          <p className="text-xs text-slate-500">
            Exact numerical breakdown accompanying the chart above.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Subtype</th>
                  <th className="py-2 pr-3 font-medium text-blue-700">FT Accepted / Att</th>
                  <th className="py-2 pr-3 font-medium text-teal-700">UC Accepted / Att</th>
                  <th className="py-2 font-medium">FT Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {subtypeChartData.map((row) => {
                  const rate =
                    row.ftAttempts > 0
                      ? ((row.ftAccepted / row.ftAttempts) * 100).toFixed(1)
                      : '—';
                  return (
                    <tr key={row.subtype}>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{row.subtype}</td>
                      <td className="py-2 pr-3 text-slate-700">
                        {row.ftAccepted} / {row.ftAttempts}
                      </td>
                      <td className="py-2 pr-3 text-slate-700">
                        {row.ucAccepted} / {row.ucAttempts}
                      </td>
                      <td className="py-2 text-slate-700">{rate}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
