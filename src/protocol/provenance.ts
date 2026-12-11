import snapshotJson from './snapshot.json';
import { ProtocolSnapshot, ProvenanceStatus, SourceReference } from '../types/vgcl';

export const PROTOCOL_SNAPSHOT = snapshotJson as ProtocolSnapshot;

/**
 * Returns the plain pinned upstream file URL without inventing unsupported symbol line anchors.
 */
export function buildUpstreamSourceUrl(ref: SourceReference): string {
  return `https://github.com/${ref.repository}/blob/${ref.commit}/${ref.file}`;
}

export function formatSourceCitation(ref: SourceReference): string {
  return ref.symbol ? `${ref.file} (${ref.symbol})` : ref.file;
}

export const PROVENANCE_STATUS_META: Record<
  ProvenanceStatus,
  { label: string; description: string; badgeClass: string }
> = {
  Implemented: {
    label: 'Implemented',
    description: 'Present directly in the pinned upstream VGCL_Pipeline implementation.',
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  'Pre-registered': {
    label: 'Pre-registered',
    description: 'Specified in the frozen experimental protocol, not yet executed.',
    badgeClass: 'border-slate-300 bg-slate-100 text-slate-800',
  },
  Measured: {
    label: 'Measured',
    description: 'Observed in an actual recorded execution or validated experiment export.',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  Illustrative: {
    label: 'Illustrative',
    description: 'Hypothetical parameter, fixture, or demonstration model only.',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  'Not recorded': {
    label: 'Not recorded',
    description: 'No measurement recorded; never replaced with zero or estimates.',
    badgeClass: 'border-slate-200 bg-slate-50 text-slate-600',
  },
  Unspecified: {
    label: 'Unspecified',
    description: 'No authoritative specification found in the pinned commit.',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
  },
};
