import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { CLUSTERS, FAILURE_MAPPER_PRECEDENCE } from '../protocol/clusters';
import {
  getCompatibleClustersForSubtype,
  getCompatibleSubtypesForCluster,
  isSubtypeCompatibleWithCluster,
} from '../protocol/compatibility';
import { EXECUTION_ZONES, PIPELINE_STEPS } from '../protocol/pipeline';
import {
  buildUpstreamSourceUrl,
  formatSourceCitation,
  PROTOCOL_SNAPSHOT,
  PROVENANCE_STATUS_META,
} from '../protocol/provenance';
import { CANONICAL_SUBTYPE_IDS, SUBTYPES } from '../protocol/subtypes';
import { ProvenanceStatus } from '../types/vgcl';

type ProvenanceFilter = 'ALL' | 'Implemented' | 'Pre-registered' | 'Measured' | 'Illustrative';

export const ProtocolExplorer: React.FC = () => {
  const [selectedStepId, setSelectedStepId] = useState<string>(PIPELINE_STEPS[0].id);
  const [provenanceFilter, setProvenanceFilter] = useState<ProvenanceFilter>('ALL');
  const [domainView, setDomainView] = useState<
    'matrix' | 'precedence' | 'clusters' | 'subtypes'
  >('matrix');

  const visibleSteps = useMemo(() => {
    if (provenanceFilter === 'ALL') return PIPELINE_STEPS;
    return PIPELINE_STEPS.filter((s) => s.provenanceStatus === provenanceFilter);
  }, [provenanceFilter]);

  const activeStep =
    PIPELINE_STEPS.find((s) => s.id === selectedStepId) ?? PIPELINE_STEPS[0];

  const zoneStepsMap = useMemo(() => {
    return EXECUTION_ZONES.map((zone) => ({
      zone,
      steps: visibleSteps.filter((s) => s.zone === zone.id),
    }));
  }, [visibleSteps]);

  return (
    <div className="space-y-8">
      {/* Header & Pinned Provenance */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <p className="font-mono text-xs text-slate-500">
            Protocol Explorer · Pinned {PROTOCOL_SNAPSHOT.upstreamRepository}@
            {PROTOCOL_SNAPSHOT.upstreamCommit.slice(0, 10)} · Snapshot{' '}
            {PROTOCOL_SNAPSHOT.schemaVersion}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Three-Zone VGCL Pipeline & Domain Specification
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Authoritative architecture distinguishing Local Generation & Verification, Remote Model
            Probing (frozen Qwen2.5-1.5B-Instruct), Local Ingestion & Eligibility, and the
            pre-registered, uncompleted Training & Evaluation stage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['ALL', 'Implemented', 'Pre-registered', 'Measured', 'Illustrative'] as ProvenanceFilter[]).map(
            (filterKey) => (
              <button
                key={filterKey}
                type="button"
                onClick={() => setProvenanceFilter(filterKey)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  provenanceFilter === filterKey
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {filterKey === 'ALL' ? 'All Provenance' : filterKey}
              </button>
            ),
          )}
        </div>
      </section>

      {/* Three-Zone + Pre-registered Architecture SVG & Interactive Selector */}
      <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Execution Boundaries & Stage Flow
            </h2>
            <p className="text-xs text-slate-500">
              Select any stage box (keyboard accessible) to inspect rules, thresholds, fallback isolation, and upstream source files.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
              <span>Local Execution</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />
              <span>Remote Probing</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-500" />
              <span>Pre-registered (Not Run)</span>
            </span>
          </div>
        </div>

        {/* Interactive SVG Boundary Overview */}
        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 1120 118"
            className="w-full min-w-[780px]"
            role="img"
            aria-label="Four execution zones of VGCL pipeline: Local Generation and Verification, Remote Model Probing, Local Ingestion and Eligibility, and Pre-registered Training and Evaluation"
          >
            <defs>
              <marker
                id="zone-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
              </marker>
            </defs>

            {EXECUTION_ZONES.map((zone, idx) => {
              const x = 12 + idx * 280;
              const width = 252;
              const isPrereg = zone.provenanceStatus === 'Pre-registered';
              const isRemote = zone.id === 'remote_probing';
              const stroke = isPrereg ? '#94A3B8' : isRemote ? '#0D9488' : '#2563EB';
              const fill = isPrereg ? '#F8FAFC' : isRemote ? '#F0FDFA' : '#EFF6FF';
              const stepCount = PIPELINE_STEPS.filter((s) => s.zone === zone.id).length;

              return (
                <g key={zone.id}>
                  {idx < EXECUTION_ZONES.length - 1 && (
                    <line
                      x1={x + width + 2}
                      y1={56}
                      x2={x + 276}
                      y2={56}
                      stroke="#64748B"
                      strokeWidth="1.75"
                      strokeDasharray={idx === 2 ? '4 4' : undefined}
                      markerEnd="url(#zone-arrow)"
                    />
                  )}
                  <rect
                    x={x}
                    y={10}
                    width={width}
                    height={92}
                    rx={8}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={1.5}
                    strokeDasharray={isPrereg ? '5 3' : undefined}
                  />
                  <text x={x + 14} y={32} className="font-mono text-[10px] font-semibold fill-slate-600">
                    {`${zone.provenanceStatus.toUpperCase()} · ${stepCount} STEP${stepCount > 1 ? 'S' : ''}`}
                  </text>
                  <text x={x + 14} y={54} className="text-[13px] font-semibold fill-slate-900">
                    {zone.title
                      .replace(/^Zone \d · /, '')
                      .replace(/\s*\(Pre-registered, Not Completed\)$/, '')}
                  </text>
                  <text x={x + 14} y={78} className="text-[11px] fill-slate-600">
                    {zone.executionEnvironment}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Interactive Stage Cards Grouped by Zone */}
        <div className="space-y-4">
          {zoneStepsMap.map(({ zone, steps }) => {
            if (steps.length === 0) return null;
            return (
              <div
                key={zone.id}
                className={`rounded-lg border p-4 ${
                  zone.provenanceStatus === 'Pre-registered'
                    ? 'border-dashed border-slate-300 bg-slate-50/70'
                    : 'border-slate-200 bg-slate-50/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{zone.title}</h3>
                    <p className="text-xs text-slate-500">{zone.subtitle}</p>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                      PROVENANCE_STATUS_META[zone.provenanceStatus].badgeClass
                    }`}
                  >
                    {zone.provenanceStatus}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {steps.map((step) => {
                    const isSelected = step.id === activeStep.id;
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => setSelectedStepId(step.id)}
                        aria-pressed={isSelected}
                        className={`rounded-lg border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-500">
                          <span>Step 0{step.orderInZone}</span>
                          <span>{step.executionContext}</span>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-900">
                          {step.title}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Stage Deep Inspection */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="border-b border-slate-200 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-mono font-semibold text-blue-700">
                  {activeStep.executionContext}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                    PROVENANCE_STATUS_META[activeStep.provenanceStatus].badgeClass
                  }`}
                >
                  {activeStep.provenanceStatus}
                </span>
              </div>

              <a
                href={buildUpstreamSourceUrl(activeStep.source)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-blue-700 hover:underline"
              >
                <span>{formatSourceCitation(activeStep.source)}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <h2 className="mt-2 text-xl font-semibold text-slate-900">
              {activeStep.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">
              {activeStep.purpose}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900">Implementation Rules</h3>
            <ul className="mt-2.5 space-y-2">
              {activeStep.rules.map((rule, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>Acceptance Gate</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                {activeStep.acceptanceConditions.map((c, idx) => (
                  <li key={idx}>• {c}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                <XCircle className="h-4 w-4 text-amber-600" />
                <span>Rejection Gate</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-700">
                {activeStep.rejectionConditions.map((c, idx) => (
                  <li key={idx}>• {c}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right: Parameters, Fallback & Infra Isolation */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h3 className="text-base font-semibold text-slate-900">
            Pinned Thresholds & Failure Boundaries
          </h3>

          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {activeStep.parameters.map((param) => (
              <div key={param.name} className="p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-700">{param.name}</span>
                  <span className="font-mono font-semibold text-slate-900">{param.value}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{param.provenanceStatus}</span>
                  <a
                    href={buildUpstreamSourceUrl(param.source)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-blue-700 hover:underline"
                  >
                    {formatSourceCitation(param.source)}
                  </a>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="font-semibold text-slate-900">
              Infrastructure Failure Separation
            </div>
            <p className="mt-1 leading-relaxed text-slate-600">
              {activeStep.infrastructureFailureHandling}
            </p>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              <span>Fallback Provenance Handling</span>
            </div>
            <p className="mt-1 leading-relaxed text-slate-700">
              {activeStep.fallbackHandling}
            </p>
          </div>
        </div>
      </section>

      {/* Authoritative Taxonomies, Precedence & Bidirectional Compatibility Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Canonical Taxonomies, Classifier Precedence & Compatibility Matrix
            </h2>
            <p className="text-xs text-slate-500">
              Cluster definitions from failure_mapper.py (classify_failure); compatibility sets from targeted_generation.py (CLUSTER_SUBTYPE_COMPATIBILITY).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'matrix', label: 'Bidirectional Matrix' },
                { id: 'precedence', label: 'Classifier Precedence (1–8)' },
                { id: 'clusters', label: 'Clusters (FC_01–FC_08)' },
                { id: 'subtypes', label: 'Subtypes (Type A–F)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDomainView(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  domainView === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {domainView === 'matrix' && (
          <div className="mt-5 space-y-6">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Canonical Failure Cluster</th>
                    {CANONICAL_SUBTYPE_IDS.map((subId) => (
                      <th key={subId} className="px-3 py-2.5 text-center font-mono font-semibold text-slate-900">
                        Type {subId}
                      </th>
                    ))}
                    <th className="py-2.5 pl-4 font-medium">Compatible Subtypes (FC → Type)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {CLUSTERS.map((cluster) => {
                    const compatible = getCompatibleSubtypesForCluster(cluster.id);
                    return (
                      <tr key={cluster.id}>
                        <td className="py-2.5 pr-4">
                          <div className="font-mono font-semibold text-slate-900">{cluster.id}</div>
                          <div className="text-[11px] text-slate-500">{cluster.name}</div>
                        </td>
                        {CANONICAL_SUBTYPE_IDS.map((subId) => {
                          const ok = isSubtypeCompatibleWithCluster(subId, cluster.id);
                          return (
                            <td key={subId} className="px-3 py-2.5 text-center">
                              {ok ? (
                                <span
                                  aria-label={`Compatible: ${cluster.id} and Type ${subId}`}
                                  className="inline-flex items-center justify-center rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-blue-800"
                                >
                                  Yes
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2.5 pl-4 font-mono text-slate-700">
                          {compatible.join(', ')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Reverse direction summary: Subtype -> Failure Clusters */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-xs font-semibold text-slate-900">
                Reverse Direction: Subtype → Compatible Failure Clusters (Type → FC)
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {SUBTYPES.map((sub) => (
                  <div key={sub.id} className="rounded border border-slate-200 bg-white p-3 text-xs">
                    <div className="font-semibold text-slate-900">
                      Type {sub.id} · {sub.name}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-blue-700">
                      {getCompatibleClustersForSubtype(sub.id)
                        .map((id) => id.slice(0, 5))
                        .join(', ')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {domainView === 'precedence' && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-4 font-medium">Order</th>
                  <th className="py-2.5 pr-4 font-medium">Failure Cluster</th>
                  <th className="py-2.5 pr-4 font-medium">Observable Condition Checked</th>
                  <th className="py-2.5 font-medium">Classifier Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {FAILURE_MAPPER_PRECEDENCE.map((cluster) => (
                  <tr key={cluster.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-blue-700 tabular-nums">
                      #{cluster.classifierPrecedence}
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="font-mono font-semibold text-slate-900">{cluster.id}</div>
                      <div className="text-[11px] text-slate-500">{cluster.name}</div>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-700">{cluster.observableCondition}</td>
                    <td className="py-2.5 font-mono text-[11px]">
                      <a
                        href={buildUpstreamSourceUrl(cluster.source)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-700 hover:underline"
                      >
                        {formatSourceCitation(cluster.source)}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {domainView === 'clusters' && (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {CLUSTERS.map((cluster) => (
              <div
                key={cluster.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono font-semibold text-blue-700">
                    {cluster.shortCode} · Precedence #{cluster.classifierPrecedence}
                  </span>
                  <span className="text-slate-500">{cluster.provenanceStatus}</span>
                </div>
                <h3 className="mt-1 font-mono text-xs font-semibold text-slate-900">
                  {cluster.id}
                </h3>
                <div className="text-sm font-medium text-slate-800">{cluster.name}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {cluster.observableSymptom}
                </p>
                <div className="mt-3 space-y-1 border-t border-slate-200 pt-2 font-mono text-[11px] text-slate-600">
                  <div>Subtypes: {cluster.compatibleSubtypes.join(', ')}</div>
                  <div>
                    <a
                      href={buildUpstreamSourceUrl(cluster.source)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 hover:underline"
                    >
                      Def: {formatSourceCitation(cluster.source)}
                    </a>
                  </div>
                  <div>
                    <a
                      href={buildUpstreamSourceUrl(cluster.compatibilitySource)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 hover:underline"
                    >
                      Map: {formatSourceCitation(cluster.compatibilitySource)}
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {domainView === 'subtypes' && (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {SUBTYPES.map((sub) => (
              <div
                key={sub.id}
                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-blue-700">Type {sub.id}</span>
                  <span className="text-[11px] text-slate-500">{sub.provenanceStatus}</span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">{sub.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {sub.domainSummary}
                </p>
                <div className="mt-3 space-y-1 border-t border-slate-200 pt-2 font-mono text-[11px] text-slate-600">
                  <div>Clusters: {sub.compatibleClusters.map((c) => c.slice(0, 5)).join(', ')}</div>
                  <div>
                    <a
                      href={buildUpstreamSourceUrl(sub.source)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 hover:underline"
                    >
                      {formatSourceCitation(sub.source)}
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Provenance Legend */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-slate-900">Provenance Classifications</h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(PROVENANCE_STATUS_META) as ProvenanceStatus[]).map((key) => {
            const meta = PROVENANCE_STATUS_META[key];
            return (
              <div key={key} className="rounded-lg border border-slate-200 p-3 text-xs">
                <span className={`inline-block rounded border px-2 py-0.5 font-medium ${meta.badgeClass}`}>
                  {meta.label}
                </span>
                <p className="mt-1.5 text-slate-600">{meta.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
