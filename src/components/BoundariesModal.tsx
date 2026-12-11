import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import protocolJson from '../data/protocolSpec.json';
import { ProtocolSpecification } from '../types/vgcl';

const protocol = protocolJson as ProtocolSpecification;

interface BoundariesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const REFERENCE_LINKS = [
  {
    label: 'VGCL Pipeline Repository',
    href: 'https://github.com/tazwaryayyyy/VGCL_Pipeline',
    detail: 'Source of truth for experimental methodology and implementation.',
  },
  {
    label: 'Experiment Freeze Specification',
    href: 'https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/main/docs/EXPERIMENT_FREEZE.md',
    detail: 'Frozen protocol rules, subtype domains, and cluster definitions.',
  },
  {
    label: 'Reproducibility Protocol',
    href: 'https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/main/docs/REPRODUCIBILITY.md',
    detail: 'Determinism requirements, seed management, and audit procedures.',
  },
  {
    label: 'Transfer Matrix Implementation',
    href: 'https://github.com/tazwaryayyyy/VGCL_Pipeline/blob/main/transfer_matrix.py',
    detail: 'Reference implementation of within-cluster and cross-cluster evaluation.',
  },
];

export const BoundariesModal: React.FC<BoundariesModalProps> = ({ isOpen, onClose }) => {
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
              Scientific Boundaries & Source Provenance
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Scope constraints separating VGCL Explorer inspections from empirical claims.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close boundaries dialog"
            className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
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
            <ul className="mt-2 space-y-2.5">
              {protocol.scientificBoundaries.map((boundary, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-700"
                >
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums mt-0.5">
                    0{idx + 1}.
                  </span>
                  <span>{boundary}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900">Reference Documentation</h3>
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
