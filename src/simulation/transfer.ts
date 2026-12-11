import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';

export function createIdentityMatrix(size = 8): number[][] {
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (i === j ? 1 : 0)),
  );
}

export function createZeroMatrix(size = 8): number[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 0));
}

export function createSymmetricConfusionMatrix(diagonalProb: number): number[][] {
  const size = CANONICAL_CLUSTER_IDS.length;
  const clampedDiag = Math.max(0, Math.min(1, diagonalProb));
  const offDiag = Number(((1 - clampedDiag) / (size - 1)).toFixed(4));
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (i === j ? Number(clampedDiag.toFixed(4)) : offDiag)),
  );
}

export function normalizeRowStochasticMatrix(matrix: number[][]): number[][] {
  return matrix.map((row) => {
    const safeRow = row.map((v) => (Number.isFinite(v) && v >= 0 ? v : 0));
    const sum = safeRow.reduce((a, b) => a + b, 0);
    if (sum <= 0) {
      return safeRow.map((_, idx) => (idx === 0 ? 1 : 0));
    }
    return safeRow.map((v) => Number((v / sum).toFixed(4)));
  });
}

export function clampTransferMatrix(matrix: number[][]): number[][] {
  return matrix.map((row) =>
    row.map((v) => {
      if (!Number.isFinite(v)) return 0;
      return Number(Math.max(-1, Math.min(1, v)).toFixed(4));
    }),
  );
}
