import React, { useEffect, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { PROTOCOL_SNAPSHOT } from '../protocol/provenance';

interface BoundariesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PINNED_COMMIT = PROTOCOL_SNAPSHOT.upstreamCommit;
const REPO_BASE = `https://github.com/${PROTOCOL_SNAPSHOT.upstreamRepository}/blob/${PINNED_COMMIT}`;

const REFERENCE_LINKS = [
  {
    label: 'VGCL_Pipeline Snapshot (Tag phase0-experiment-freeze-v9)',
    href: `https://github.com/${PROTOCOL_SNAPSHOT.upstreamRepository}/tree/${PINNED_COMMIT}`,
    detail: `Tag phase0-experiment-freeze-v9 · Commit ${PINNED_COMMIT}`,
  },
  {
    label: 'Experiment Freeze Specification',
    href: `${REPO_BASE}/${PROTOCOL_SNAPSHOT.freezeDoc}`,
    detail: 'Frozen subtype domain, cluster definitions, and pre-registered experimental rules.',
  },
  {
    label: 'Reproducibility Protocol',
    href: `${REPO_BASE}/${PROTOCOL_SNAPSHOT.reproducibilityDoc}`,
    detail: 'Seed discipline, ledger integrity, and probe digest verification.',
  },
  {
    label: 'Targeted & Uniform Generation Schedulers',
    href: `${REPO_BASE}/targeted_generation.py`,
    detail: 'CLUSTER_SUBTYPE_COMPATIBILITY, stratum intersection, and w_s = 1 + 0.5 r_s weighting.',
  },
  {
    label: 'Quality Gates, Executor & Probe Merge',
    href: `${REPO_BASE}/quality_gates.py`,
    detail: 'AST independence (< 0.85), deduplication (< 0.70), Phase A/B sandbox, and reconciliation.',
  },
  {
    label: 'Statistical Analysis',
    href: `${REPO_BASE}/statistical_analysis.py`,
    detail: 'Welch t-test, Holm-Bonferroni correction, and seed-level reporting.',
  },
];

export const BoundariesModal: React.FC<BoundariesModalProps> = ({ isOpen, onClose }) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="boundaries-modal-title"
    >
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 id="boundaries-modal-title" className="text-xl font-semibold text-slate-900">
              Scientific Boundaries & Pinned Provenance
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500">
              Tag phase0-experiment-freeze-v9 · Commit {PINNED_COMMIT.slice(0, 12)} · Snapshot {PROTOCOL_SNAPSHOT.schemaVersion}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close boundaries dialog"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          <section>
            <h3 className="text-sm font-semibold text-slate-900">Central Research Hypothesis</h3>
            <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
              Failure-targeted verified synthetic curricula produce greater capability transfer than
              uniformly sampled verified synthetic curricula under identical compute budgets.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900">Methodological Boundaries</h3>
            <ul className="mt-2 space-y-2">
              {PROTOCOL_SNAPSHOT.scientificBoundaries.map((boundary, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-700"
                >
                  <span className="mt-0.5 font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span>{boundary}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900">Pinned Upstream Sources</h3>
            <div className="mt-2 divide-y divide-slate-200 rounded-lg border border-slate-200">
              {REFERENCE_LINKS.map((ref) => (
                <a
                  key={ref.href}
                  href={ref.href}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-4 p-3 transition-colors hover:bg-slate-50"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">{ref.label}</div>
                    <div className="text-xs text-slate-500">{ref.detail}</div>
                  </div>
                  <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                </a>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
