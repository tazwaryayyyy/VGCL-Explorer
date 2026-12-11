import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  CheckCircle2,
  XCircle,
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
  computeClusterBalanceSpread,
  runCurriculumReplayComparison,
} from '../engine/curriculumReplay';
import { ClusterId, ReplayStep, SubtypeId } from '../types/vgcl';

const SUBTYPES: SubtypeId[] = ['A', 'B', 'C', 'D', 'E', 'F'];
const CLUSTERS: ClusterId[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'];
const SEED_OPTIONS = [2026, 1337, 4096];
const HORIZON_OPTIONS = [48, 72, 120];

const PolicyDecisionCard: React.FC<{
  title: string;
  subtitle: string;
  stepData: ReplayStep;
  accentClass: string;
}> = ({ title, subtitle, stepData, accentClass }) => {
  const hasDrift =
    stepData.requestedCluster !== null &&
    stepData.attributedCluster !== null &&
    stepData.requestedCluster !== stepData.attributedCluster;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3.5">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className={`font-mono text-xs font-semibold tabular-nums ${accentClass}`}>
          {stepData.candidateId}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div className="rounded-lg bg-slate-50 p-2.5">
          <div className="text-slate-500">Selected Subtype</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
            Type {stepData.selectedSubtype}
          </div>
        </div>
        <div className="rounded-lg bg-slate-50 p-2.5">
          <div className="text-slate-500">Requested Cluster</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
            {stepData.requestedCluster ?? 'None (A–F)'}
          </div>
        </div>
        <div className="rounded-lg bg-slate-50 p-2.5">
          <div className="text-slate-500">Probe Attributed</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
            {stepData.attributedCluster ?? '—'}
          </div>
        </div>
        <div className="rounded-lg bg-slate-50 p-2.5">
          <div className="text-slate-500">Approved / Total</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
            {stepData.cumulativeApprovals} / {stepData.cumulativeAttempts}
          </div>
        </div>
      </div>

      <div className="mt-3.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-700">
        <span className="font-semibold text-slate-900">Selection Decision: </span>
        {stepData.selectionRationale}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          {stepData.primaryEligible ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Primary Eligible · Admitted to {stepData.attributedCluster}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
              <XCircle className="h-4 w-4 text-amber-600" />
              <span>
                Rejected ({stepData.rejectionStage}): {stepData.rejectionReason}
              </span>
            </span>
          )}
        </div>

        {hasDrift && (
          <span className="inline-flex items-center gap-1 font-medium text-blue-700">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>
              Probe drift: requested {stepData.requestedCluster}, observed{' '}
              {stepData.attributedCluster}
            </span>
          </span>
        )}
      </div>
    </div>
  );
};

export const CurriculumReplay: React.FC = () => {
  const [seed, setSeed] = useState<number>(2026);
  const [totalSteps, setTotalSteps] = useState<number>(72);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(23); // 0-indexed -> Step 24
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const replay = useMemo(
    () => runCurriculumReplayComparison(totalSteps, seed),
    [totalSteps, seed],
  );

  useEffect(() => {
    setCurrentStepIdx((prev) => Math.min(prev, replay.totalSteps - 1));
  }, [replay.totalSteps]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setCurrentStepIdx((prev) => {
        if (prev >= replay.totalSteps - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 380);
    return () => window.clearInterval(timer);
  }, [isPlaying, replay.totalSteps]);

  const ftStep = replay.failureTargeted[currentStepIdx];
  const ucStep = replay.uniformControl[currentStepIdx];

  const subtypeChartData = useMemo(
    () =>
      SUBTYPES.map((s) => ({
        subtype: `Type ${s}`,
        failureTargeted: ftStep.subtypeCounts[s],
        uniformControl: ucStep.subtypeCounts[s],
      })),
    [ftStep, ucStep],
  );

  const clusterChartData = useMemo(
    () =>
      CLUSTERS.map((c) => ({
        cluster: c,
        failureTargeted: ftStep.clusterAcceptedCounts[c],
        uniformControl: ucStep.clusterAcceptedCounts[c],
      })),
    [ftStep, ucStep],
  );

  const ftSpread = useMemo(
    () => computeClusterBalanceSpread(ftStep.clusterAcceptedCounts),
    [ftStep],
  );
  const ucSpread = useMemo(
    () => computeClusterBalanceSpread(ucStep.clusterAcceptedCounts),
    [ucStep],
  );

  const recentLogRows = useMemo(() => {
    const start = Math.max(0, currentStepIdx - 7);
    const sliceFt = replay.failureTargeted.slice(start, currentStepIdx + 1);
    const sliceUc = replay.uniformControl.slice(start, currentStepIdx + 1);
    return sliceFt
      .map((ft, idx) => ({
        step: ft.step,
        ft,
        uc: sliceUc[idx],
      }))
      .reverse();
  }, [replay, currentStepIdx]);

  return (
    <div className="space-y-6">
      {/* Header & Scientific Framing */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Curriculum Replay · Deterministic Policy Comparison · Seed {seed}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Failure-Targeted vs. Uniform Control Replay
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Step through candidate selection decisions and curriculum composition changes. Uniform
            control cycles round-robin across Type A–F subtypes and does not uniformly sample the
            eight failure clusters C1–C8.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>Seed</span>
            <select
              value={seed}
              onChange={(e) => {
                setIsPlaying(false);
                setSeed(Number(e.target.value));
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            >
              {SEED_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>Budget Horizon</span>
            <select
              value={totalSteps}
              onChange={(e) => {
                setIsPlaying(false);
                const nextTotal = Number(e.target.value);
                setTotalSteps(nextTotal);
                setCurrentStepIdx((prev) => Math.min(prev, nextTotal - 1));
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
            >
              {HORIZON_OPTIONS.map((h) => (
                <option key={h} value={h}>
                  {h} attempts
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {/* Playback Toolbar */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStepIdx(0);
            }}
            aria-label="Reset replay to step 1"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentStepIdx((prev) => Math.max(0, prev - 1));
            }}
            disabled={currentStepIdx === 0}
            aria-label="Step backward"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <SkipBack className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (currentStepIdx >= replay.totalSteps - 1) {
                setCurrentStepIdx(0);
              }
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
              setCurrentStepIdx((prev) => Math.min(replay.totalSteps - 1, prev + 1));
            }}
            disabled={currentStepIdx >= replay.totalSteps - 1}
            aria-label="Step forward"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <span>Step</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-1 items-center gap-3 sm:max-w-md">
          <label htmlFor="replay-scrubber" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Iteration
          </label>
          <input
            id="replay-scrubber"
            type="range"
            min={0}
            max={replay.totalSteps - 1}
            value={currentStepIdx}
            onChange={(e) => {
              setIsPlaying(false);
              setCurrentStepIdx(Number(e.target.value));
            }}
            className="w-full accent-blue-600"
          />
          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
            {currentStepIdx + 1} / {replay.totalSteps}
          </span>
        </div>
      </section>

      {/* Side-by-Side Current Step Decisions */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PolicyDecisionCard
          title="Failure-Targeted Policy"
          subtitle="Cluster-compatible subtype + accepted-count balancing + approval weighting"
          stepData={ftStep}
          accentClass="text-blue-700"
        />
        <PolicyDecisionCard
          title="Uniform Control Policy"
          subtitle="Deterministic round-robin across shared Type A–F subtype domain"
          stepData={ucStep}
          accentClass="text-teal-700"
        />
      </section>

      {/* Composition Charts */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Subtype Selection Counts (Type A–F)
              </h3>
              <p className="text-xs text-slate-500">
                Uniform control stays balanced across A–F; Failure-targeted shifts toward high-yield compatible subtypes.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              n = {currentStepIdx + 1}
            </span>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={subtypeChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="subtype" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="failureTargeted"
                  name="Failure-Targeted"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="uniformControl"
                  name="Uniform Control"
                  fill="#0D9488"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Accepted Cluster Coverage (C1–C8)
              </h3>
              <p className="text-xs text-slate-500">
                Accepted-count balancing actively lifts underrepresented clusters under probe attribution.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-600 tabular-nums">
              σ FT {ftSpread.stdDev} vs UC {ucSpread.stdDev}
            </span>
          </div>

          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clusterChartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="cluster" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="failureTargeted"
                  name="Failure-Targeted"
                  fill="#2563EB"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="uniformControl"
                  name="Uniform Control"
                  fill="#0D9488"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Step Audit Log */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Recent Replay Audit Log
            </h3>
            <p className="text-xs text-slate-500">
              Last 8 iterations leading up to Step {currentStepIdx + 1}.
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4 font-medium">Step</th>
                <th className="py-2 pr-4 font-medium">FT Selection</th>
                <th className="py-2 pr-4 font-medium">FT Outcome</th>
                <th className="py-2 pr-4 font-medium">UC Selection</th>
                <th className="py-2 font-medium">UC Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentLogRows.map(({ step, ft, uc }) => (
                <tr key={step} className={step === currentStepIdx + 1 ? 'bg-blue-50/40' : ''}>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900 tabular-nums">
                    #{step}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-700">
                    {ft.requestedCluster} → Type {ft.selectedSubtype}
                  </td>
                  <td className="py-2.5 pr-4">
                    {ft.primaryEligible ? (
                      <span className="font-medium text-emerald-700">
                        ● Eligible ({ft.attributedCluster})
                      </span>
                    ) : (
                      <span className="font-medium text-amber-700">
                        ✖ Rejected ({ft.rejectionStage})
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-700">
                    Type {uc.selectedSubtype} (round-robin)
                  </td>
                  <td className="py-2.5">
                    {uc.primaryEligible ? (
                      <span className="font-medium text-emerald-700">
                        ● Eligible ({uc.attributedCluster})
                      </span>
                    ) : (
                      <span className="font-medium text-amber-700">
                        ✖ Rejected ({uc.rejectionStage})
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
