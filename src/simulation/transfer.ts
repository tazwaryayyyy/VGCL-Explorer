import { CANONICAL_CLUSTER_IDS } from '../protocol/clusters';

export const MATRIX_ROW_SUM_TOLERANCE = 1e-3;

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
  if (!Number.isFinite(diagonalProb) || diagonalProb < 0 || diagonalProb > 1) {
    throw new Error(`diagonalProb must be within [0, 1], received ${diagonalProb}`);
  }
  const offDiag = (1 - diagonalProb) / (size - 1);
  return Array.from({ length: size }, (_, i) => {
    const row = Array.from({ length: size }, (_, j) =>
      i === j ? diagonalProb : offDiag,
    );
    return row.map((v) => Number(v.toFixed(6)));
  });
}

/**
 * Explicit user-triggered row normalization for valid nonnegative confusion rows.
 * Throws if any cell is negative, non-finite, or row sum is non-positive.
 */
export function normalizeRowStochasticMatrix(matrix: number[][]): number[][] {
  return matrix.map((row, rIdx) => {
    for (let cIdx = 0; cIdx < row.length; cIdx++) {
      const v = row[cIdx];
      if (!Number.isFinite(v) || v < 0) {
        throw new Error(
          `Cannot normalize row ${rIdx + 1}: entry (${rIdx + 1}, ${cIdx + 1}) must be finite and >= 0.`,
        );
      }
    }
    const sum = row.reduce((a, b) => a + b, 0);
    if (sum <= 0) {
      throw new Error(
        `Cannot normalize row ${rIdx + 1}: row sum must be strictly positive.`,
      );
    }
    return row.map((v) => Number((v / sum).toFixed(6)));
  });
}

export function validateConfusionMatrix(matrix: number[][]): string[] {
  const errors: string[] = [];
  if (matrix.length !== 8 || matrix.some((r) => r.length !== 8)) {
    errors.push('Attribution confusion matrix A must have exact 8x8 dimensions.');
    return errors;
  }

  matrix.forEach((row, rIdx) => {
    let rowSum = 0;
    row.forEach((v, cIdx) => {
      if (!Number.isFinite(v)) {
        errors.push(`A[${rIdx + 1},${cIdx + 1}] is non-finite.`);
      } else if (v < 0 || v > 1) {
        errors.push(`A[${rIdx + 1},${cIdx + 1}] (${v}) must be in [0, 1].`);
      } else {
        rowSum += v;
      }
    });
    if (Math.abs(rowSum - 1) > MATRIX_ROW_SUM_TOLERANCE) {
      errors.push(
        `Row ${rIdx + 1} (${CANONICAL_CLUSTER_IDS[rIdx].slice(0, 5)}) sums to ${rowSum.toFixed(4)}; expected 1.000 (±${MATRIX_ROW_SUM_TOLERANCE}).`,
      );
    }
  });

  return errors;
}

export function validateTransferMatrix(matrix: number[][]): string[] {
  const errors: string[] = [];
  if (matrix.length !== 8 || matrix.some((r) => r.length !== 8)) {
    errors.push('Transfer assumption matrix T must have exact 8x8 dimensions.');
    return errors;
  }

  matrix.forEach((row, rIdx) => {
    row.forEach((v, cIdx) => {
      if (!Number.isFinite(v)) {
        errors.push(`T[${rIdx + 1},${cIdx + 1}] is non-finite.`);
      } else if (v < -1 || v > 1) {
        errors.push(`T[${rIdx + 1},${cIdx + 1}] (${v}) must be within [-1, 1].`);
      }
    });
  });

  return errors;
}
