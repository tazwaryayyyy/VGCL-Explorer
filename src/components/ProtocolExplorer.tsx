import React, { useState } from 'react';
import { CheckCircle2, XCircle, ArrowRight, Layers } from 'lucide-react';
import protocolJson from '../data/protocolSpec.json';
import { PipelineStageId, ProtocolSpecification } from '../types/vgcl';

const protocol = protocolJson as ProtocolSpecification;

export const ProtocolExplorer: React.FC = () => {
  const [selectedStageId, setSelectedStageId] = useState<PipelineStageId>('generation');
  const [activeDomainTab, setActiveDomainTab] = useState<'subtypes' | 'clusters'>('subtypes');

  const activeStage =
    protocol.stages.find((s) => s.id === selectedStageId) ?? protocol.stages[0];

  return (
    <div className="space-y-8">
      {/* Research framing header */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Protocol Explorer · Schema {protocol.schemaVersion} · Source: VGCL Pipeline
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Verification-Guided Curriculum Pipeline
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Inspect how candidate problems progress from policy-guided generation through
            deterministic verification, frozen base-model probing, execution-based failure
            attribution, and primary curriculum eligibility.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 max-w-md">
          <span className="font-semibold text-slate-900">Research Question:</span>{' '}
          Do failure-targeted verified synthetic curricula produce greater capability transfer than
          uniformly sampled verified synthetic curricula under identical compute budgets?
        </div>
      </section>

      {/* Interactive SVG Pipeline Architecture */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Interactive Stage Flow
            </h2>
            <p className="text-xs text-slate-500">
              Select any stage node to inspect implementation rules, acceptance gates, and candidate traces.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
              <span>Selected Stage</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" />
              <span>Gating Transition</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
              <span>Rejection Exit</span>
            </span>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <svg
            viewBox="0 0 1120 225"
            className="w-full min-w-[760px]"
            role="img"
            aria-label="Five-stage VGCL verification and curriculum eligibility pipeline"
          >
            <defs>
              <marker
                id="arrow-forward"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
              </marker>
              <marker
                id="arrow-reject"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="5"
                markerHeight="5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
              </marker>
            </defs>

            {protocol.stages.map((stage, index) => {
              const x = 16 + index * 224;
              const y = 32;
              const width = 188;
              const height = 96;
              const isSelected = stage.id === selectedStageId;
              const hasNext = index < protocol.stages.length - 1;
              const rejectLabel =
                index === 0
                  ? 'Schema reject'
                  : index === 1
                    ? 'Broken oracle'
                    : index === 2
                      ? 'Base passes (0 gap)'
                      : index === 3
                        ? 'Unattributable'
                        : 'Duplicate / cap';

              return (
                <g key={stage.id}>
                  {/* Forward transition arrow */}
                  {hasNext && (
                    <line
                      x1={x + width + 2}
                      y1={y + height / 2}
                      x2={x + 220}
                      y2={y + height / 2}
                      stroke="#64748B"
                      strokeWidth="1.75"
                      markerEnd="url(#arrow-forward)"
                    />
                  )}

                  {/* Downward rejection branch */}
                  <line
                    x1={x + width / 2}
                    y1={y + height + 2}
                    x2={x + width / 2}
                    y2={y + height + 44}
                    stroke="#D97706"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                    markerEnd="url(#arrow-reject)"
                  />
                  <text
                    x={x + width / 2}
                    y={y + height + 64}
                    textAnchor="middle"
                    className="fill-amber-700 text-[11px] font-medium"
                  >
                    {rejectLabel}
                  </text>

                  {/* Stage Interactive Box */}
                  <g
                    onClick={() => setSelectedStageId(stage.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedStageId(stage.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSelected}
                    className="cursor-pointer focus:outline-none"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={width}
                      height={height}
                      rx={10}
                      fill={isSelected ? '#EFF6FF' : '#F8FAFC'}
                      stroke={isSelected ? '#2563EB' : '#CBD5E1'}
                      strokeWidth={isSelected ? 2 : 1.25}
                    />
                    <text
                      x={x + 16}
                      y={y + 26}
                      className={`font-mono text-[11px] font-semibold ${
                        isSelected ? 'fill-blue-700' : 'fill-slate-500'
                      }`}
                    >
                      {`0${stage.order}. STAGE`}
                    </text>
                    <text
                      x={x + 16}
                      y={y + 52}
                      className="fill-slate-900 text-[14px] font-semibold"
                    >
                      {stage.title}
                    </text>
                    <text
                      x={x + 16}
                      y={y + 76}
                      className="fill-slate-600 text-[11px]"
                    >
                      {index === 0
                        ? 'Type A–F + optional cluster'
                        : index === 1
                          ? 'Sandbox oracle pass'
                          : index === 2
                            ? 'Observe base model failure'
                            : index === 3
                              ? 'Evidence -> C1–C8'
                              : 'Update counts & weights'}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Selected Stage Deep-Dive */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Purpose & Rules */}
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="border-b border-slate-200 pb-4">
            <div className="flex items-center justify-between gap-4">
              <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                Stage 0{activeStage.order} of 05
              </span>
              <span className="text-xs text-slate-500">
                Inputs: {activeStage.inputs.join(' · ')}
              </span>
            </div>
            <h2 className="mt-1.5 text-xl font-semibold text-slate-900">
              {activeStage.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {activeStage.purpose}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Implementation Rules</h3>
            <ul className="mt-2.5 space-y-2">
              {activeStage.implementationRules.map((rule, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Acceptance Conditions</span>
              </div>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                {activeStage.acceptanceConditions.map((cond, idx) => (
                  <li key={idx}>• {cond}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                <XCircle className="h-4 w-4 text-amber-600" />
                <span>Rejection Conditions</span>
              </div>
              <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-700">
                {activeStage.rejectionConditions.map((cond, idx) => (
                  <li key={idx}>• {cond}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right: Concrete Candidate Trace Examples */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Stage Audit Traces
            </h3>
            <p className="text-xs text-slate-500">
              Representative accepted and rejected candidate outcomes at {activeStage.title}.
            </p>
          </div>

          <div className="space-y-3">
            {activeStage.examples.map((ex) => {
              const isAccepted = ex.outcome === 'accepted';
              return (
                <div
                  key={ex.candidateId + ex.outcome}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-900">
                      {ex.candidateId} · Subtype {ex.subtype}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        isAccepted ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {isAccepted ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      <span>{isAccepted ? 'Accepted' : 'Rejected'}</span>
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-800">{ex.summary}</p>
                  <p className="mt-1.5 font-mono text-xs text-slate-500">
                    Evidence: {ex.evidence}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-200 pt-4">
            <div className="text-xs font-medium text-slate-500">Stage Outputs</div>
            <div className="mt-1 text-sm text-slate-800">
              {activeStage.outputs.join(' · ')}
            </div>
          </div>
        </div>
      </section>

      {/* Shared Subtype Domain (A-F) vs Operational Clusters (C1-C8) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-slate-600" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Experimental Domain Reference
              </h2>
              <p className="text-xs text-slate-500">
                Shared Type A–F task subtypes and the 8 operational failure clusters (C1–C8).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveDomainTab('subtypes')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeDomainTab === 'subtypes'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Type A–F Subtypes (6)
            </button>
            <button
              type="button"
              onClick={() => setActiveDomainTab('clusters')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeDomainTab === 'clusters'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Operational Clusters C1–C8 (8)
            </button>
          </div>
        </div>

        {activeDomainTab === 'subtypes' ? (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {protocol.subtypes.map((sub) => (
              <div
                key={sub.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{sub.label}</h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {sub.domainSummary}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 pt-2.5 font-mono text-xs text-slate-600 tabular-nums">
                  <span>Compatible: {sub.compatibleClusters.join(', ')}</span>
                  <span aria-hidden="true">·</span>
                  <span>Prior Pass: {(sub.baselineApprovalRate * 100).toFixed(0)}%</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {protocol.clusters.map((cluster) => (
              <div
                key={cluster.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-blue-700">{cluster.id}</span>
                  <span className="capitalize text-slate-500">{cluster.group}</span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">{cluster.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {cluster.observableSymptom}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
