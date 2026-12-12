import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  Download,
  Info,
  AlertTriangle,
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
  createEmptyAcceptedCounts,
  exportReplayAsCsv,
  runPolicyComparisonReplay,
  SYNTHETIC_OUTCOME_PROBABILITIES,
  SYNTHETIC_TARGET_ALIGNMENT_PROBABILITY,
} from '../policies/replay';
import { CLUSTERS } from '../protocol/clusters';
import { CANONICAL_SUBTYPE_IDS } from '../protocol/subtypes';
import {
  ClusterId,
  PersistedAcceptedCounts,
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
  const [initialAcceptedCounts, setInitialAcceptedCounts] = useState<PersistedAcceptedCounts>(() =>
    createEmptyAcceptedCounts(),
  );
  const [showLedgerEditor, setShowLedgerEditor] = useState<boolean>(false);
  const [showSyntheticSpec, setShowSyntheticSpec] = useState<boolean>(false);

  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const comparison = useMemo(
    () =>
      runPolicyComparisonReplay({
        targetCluster,
        budgetMode,
        budgetTarget,
        seed,
        initialAcceptedCounts,
      }),
    [targetCluster, budgetMode, budgetTarget, seed, initialAcceptedCounts],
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
      ftAccepted: ftStep ? ftStep.persistedAcceptedAfter[s] : 0,
      ucAccepted: ucStep ? ucStep.persistedAcceptedAfter[s] : 0,
      ftRunAttempts: ftStep ? ftStep.schedulerLocalAfter[s].attempts : 0,
      ftRunApproved: ftStep ? ftStep.schedulerLocalAfter[s].approved : 0,
      ucRunAttempts: ucStep ? ucStep.schedulerLocalAfter[s].attempts : 0,
      ucRunApproved: ucStep ? ucStep.schedulerLocalAfter[s].approved : 0,
    }));
  }, [ftStep, ucStep]);

  const updateInitialAccepted = (sub: SubtypeId, val: number) => {
    const safeVal = Number.isFinite(val) ? Math.max(0, Math.min(50, Math.floor(val))) : 0;
    setInitialAcceptedCounts((prev) => ({ ...prev, [sub]: safeVal }));
    setCurrentStepIdx(0);
    setIsPlaying(false);
  };

  const safetyLimitHit =
    !comparison.targeted.targetReached || !comparison.uniform.targetReached;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="font-mono text-xs text-slate-500">
            Curriculum Replay · Batch Size 1 (Serial) · Policy-Faithful TypeScript Replay (Synthetic Outcomes, Not CPython RNG)
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Targeted Scheduler vs. Uniform Accepted-Count Round-Robin
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Reproduces targeted_generation.py (fixed target_cluster, persisted SQLite accepted
            counts, fresh in-memory scheduler counters per invocation, never-attempted priority, w_s =
            1 + 0.5 r_s) and uniform_generation.py (invocation-local accepted=0 round-robin across A–F).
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

      {/* Persistent Synthetic Outcome Provenance Notice */}
      <section className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Synthetic Probe Attribution Active (Illustrative Only):</strong> Scheduler
              selection rules follow upstream code, while candidate pass/reject/probe outcomes are
              generated by an illustrative TypeScript PRNG sampler (separate from scheduler RNG) —
              not real LLM generation or Qwen2.5-1.5B-Instruct probe executions.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSyntheticSpec((v) => !v)}
            className="font-medium text-amber-950 underline hover:no-underline"
          >
            {showSyntheticSpec ? 'Hide Outcome Probabilities' : 'Inspect Outcome Probabilities'}
          </button>
        </div>

        {showSyntheticSpec && (
          <div className="rounded border border-amber-200 bg-white p-3 text-slate-700">
            <div className="font-semibold text-slate-900 mb-1.5">
              Illustrative Synthetic Outcome Distribution (Fixed Constants in replay.ts)
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-[11px] sm:grid-cols-3 lg:grid-cols-6">
              <div>infra_failure: {(SYNTHETIC_OUTCOME_PROBABILITIES.infra_failure * 100).toFixed(0)}%</div>
              <div>rejected_verification: {(SYNTHETIC_OUTCOME_PROBABILITIES.rejected_verification * 100).toFixed(0)}%</div>
              <div>rejected_probe_passed: {(SYNTHETIC_OUTCOME_PROBABILITIES.rejected_probe_passed * 100).toFixed(0)}%</div>
              <div>rejected_dedup: {(SYNTHETIC_OUTCOME_PROBABILITIES.rejected_dedup * 100).toFixed(0)}%</div>
              <div>
                auxiliary_fallback (base / UC): {(SYNTHETIC_OUTCOME_PROBABILITIES.auxiliary_fallback * 100).toFixed(0)}%
              </div>
              <div>
                primary_approved (pre-align / UC): {(SYNTHETIC_OUTCOME_PROBABILITIES.primary_approved * 100).toFixed(0)}%
              </div>
            </div>
            <div className="mt-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
              Targeted Effective Post-Alignment ({(SYNTHETIC_TARGET_ALIGNMENT_PROBABILITY * 100).toFixed(0)}% aligned): primary_approved ={' '}
              {(SYNTHETIC_OUTCOME_PROBABILITIES.primary_approved * SYNTHETIC_TARGET_ALIGNMENT_PROBABILITY * 100).toFixed(2)}% · total auxiliary_fallback ={' '}
              {(
                (SYNTHETIC_OUTCOME_PROBABILITIES.auxiliary_fallback +
                  SYNTHETIC_OUTCOME_PROBABILITIES.primary_approved *
                    (1 - SYNTHETIC_TARGET_ALIGNMENT_PROBABILITY)) *
                100
              ).toFixed(2)}%
            </div>
            <p className="mt-1.5 text-[11px] text-slate-600">
              For failure_targeted runs, the {(SYNTHETIC_OUTCOME_PROBABILITIES.primary_approved * 100).toFixed(0)}% pre-alignment mass splits into{' '}
              {(SYNTHETIC_TARGET_ALIGNMENT_PROBABILITY * 100).toFixed(0)}% aligned to target_cluster (VALIDATED → primary_approved, 30.24%) and{' '}
              {((1 - SYNTHETIC_TARGET_ALIGNMENT_PROBABILITY) * 100).toFixed(0)}% drifted to another compatible cluster (UNVERIFIED → auxiliary_fallback, +11.76% added to 6% base = 17.76%), matching quality_gates.py.
            </p>
          </div>
        )}
      </section>

      {safetyLimitHit && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>
            <strong>Safety Iteration Cap Reached:</strong> One or both arms did not reach the
            requested target ({budgetTarget}) before the 500-iteration safety cap (FT:{' '}
            {comparison.targeted.completedPrimaryApprovals} approvals /{' '}
            {comparison.targeted.completedAttempts} attempts; UC:{' '}
            {comparison.uniform.completedPrimaryApprovals} approvals /{' '}
            {comparison.uniform.completedAttempts} attempts).
          </span>
        </div>
      )}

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
            {showLedgerEditor ? 'Hide Initial Persisted Accepted Counts' : 'Edit Initial Persisted Accepted Counts'}
          </button>
        </div>

        {showLedgerEditor && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <span className="text-xs font-semibold text-slate-900">
                Initial Persisted SQLite Accepted Counts (Targeted Stratum Reference; Uniform & Scheduler Local Counters Always Start at 0)
              </span>
              <button
                type="button"
                onClick={() => {
                  setInitialAcceptedCounts(createEmptyAcceptedCounts());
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
                    <span>Persisted Accepted</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={initialAcceptedCounts[sub]}
                      onChange={(e) => updateInitialAccepted(sub, Number(e.target.value))}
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
                  Min Persisted Accepted (min={ftDetail.minAcceptedCountOverall})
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
                <div className="text-slate-500">Selected & Synthetic Outcome</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  Type {ftStep.selectedSubtype} → {ftStep.outcome}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1.5">
              <div>
                <span className="font-semibold text-slate-900">Never-Attempted Priority: </span>
                {ftDetail.prioritizedNeverAttempted
                  ? `Yes — selected first never-attempted subtype in this run (${ftDetail.neverAttemptedEligible.join(', ')})`
                  : 'No never-attempted subtypes in eligible pool; weighted sampling applied.'}
              </div>
              <div className="font-mono text-[11px] text-slate-700">
                Weights (w_s = 1 + 0.5 r_s):{' '}
                {ftDetail.eligiblePool
                  .map((s) => {
                    const w = ftDetail.weightsBySubtype[s] ?? 1;
                    const r = ftDetail.approvalRatesBySubtype[s] ?? 0;
                    return `${s}: ${w.toFixed(4)} (r=${r.toFixed(4)})`;
                  })
                  .join(' · ')}
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                Synthetic Probe Attribution:{' '}
                {ftStep.observedCluster ?? 'None (did not reach/fail probe)'}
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
                  Shared A–F round-robin (batch_size=1) · Step {ucStep.stepIndex} of {comparison.uniformSteps.length}
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-teal-700">
                {ucStep.candidateId}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded bg-slate-50 p-2.5">
                <div className="text-slate-500">Run-Local Accepted Before</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {ucDetail.runAcceptedCountBefore} (persisted: {ucDetail.persistedAcceptedTotalBefore})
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
                <div className="text-slate-500">Synthetic Attempt Outcome</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  {ucStep.outcome}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
              <div>
                <span className="font-semibold text-slate-900">Accepted-Counter Rule: </span>
                {ucStep.advancesAcceptedCounter
                  ? 'Primary approval — invocation-local accepted and persisted count incremented by 1; next step advances round-robin.'
                  : 'Non-primary outcome (rejected, auxiliary fallback, or infra failure) — accepted counters held constant.'}
              </div>
              <div className="font-mono text-[11px] text-slate-500">
                Synthetic Probe Attribution:{' '}
                {ucStep.observedCluster ?? 'None (did not reach/fail probe)'}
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
            Persisted Accepted Subtype Distribution
          </h3>
          <p className="text-xs text-slate-500">
            Comparison of SQLite persisted accepted counts across Types A–F at the current replay step.
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subtypeChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="subtype" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="ftAccepted" name="Targeted Persisted" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="ucAccepted" name="Uniform Persisted" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <h3 className="text-base font-semibold text-slate-900">
            Persisted Ledger vs. Current-Run Scheduler Counters
          </h3>
          <p className="text-xs text-slate-500">
            Separates SQLite persisted accepted counts from fresh per-invocation attempts/approvals (used for r_s).
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Subtype</th>
                  <th className="py-2 pr-3 font-medium text-blue-700">FT Persisted</th>
                  <th className="py-2 pr-3 font-medium text-blue-700">FT Run Appr/Att</th>
                  <th className="py-2 pr-3 font-medium text-teal-700">UC Persisted</th>
                  <th className="py-2 pr-3 font-medium text-teal-700">UC Run Appr/Att</th>
                  <th className="py-2 font-medium">FT Run r_s</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {subtypeChartData.map((row) => {
                  const rate =
                    row.ftRunAttempts > 0
                      ? `${((row.ftRunApproved / row.ftRunAttempts) * 100).toFixed(1)}%`
                      : '—';
                  return (
                    <tr key={row.subtype}>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{row.subtype}</td>
                      <td className="py-2 pr-3 text-slate-700">{row.ftAccepted}</td>
                      <td className="py-2 pr-3 text-slate-700">
                        {row.ftRunApproved} / {row.ftRunAttempts}
                      </td>
                      <td className="py-2 pr-3 text-slate-700">{row.ucAccepted}</td>
                      <td className="py-2 pr-3 text-slate-700">
                        {row.ucRunApproved} / {row.ucRunAttempts}
                      </td>
                      <td className="py-2 text-slate-700">{rate}</td>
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
