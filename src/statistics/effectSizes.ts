export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function sampleStandardDeviation(values: number[]): number | null {
  if (values.length < 2) return null;
  const m = mean(values);
  if (m === null) return null;
  const sumSq = values.reduce((acc, v) => acc + (v - m) ** 2, 0);
  return Math.sqrt(sumSq / (values.length - 1));
}

/**
 * Primary pre-registered standardized mean difference: Cohen's d.
 * Returns full-precision float (or null if either sample has < 2 observations or pooled variance is 0).
 */
export function computeCohensD(
  treatment: number[],
  control: number[],
): number | null {
  const n1 = treatment.length;
  const n2 = control.length;
  if (n1 < 2 || n2 < 2) return null;

  const m1 = mean(treatment);
  const m2 = mean(control);
  const sd1 = sampleStandardDeviation(treatment);
  const sd2 = sampleStandardDeviation(control);
  if (m1 === null || m2 === null || sd1 === null || sd2 === null) return null;

  const pooledVar =
    ((n1 - 1) * sd1 * sd1 + (n2 - 1) * sd2 * sd2) / (n1 + n2 - 2);
  if (pooledVar <= 0) return null;

  const pooledSd = Math.sqrt(pooledVar);
  return (m1 - m2) / pooledSd;
}

/**
 * Small-sample bias-corrected Hedges' g (reported supplementary to Cohen's d).
 * Uses exact unrounded Cohen's d before applying J(df) correction.
 */
export function computeHedgesG(
  treatment: number[],
  control: number[],
): number | null {
  const d = computeCohensD(treatment, control);
  if (d === null) return null;
  const df = treatment.length + control.length - 2;
  const correction = 1 - 3 / (4 * df - 1);
  return d * correction;
}

function logGamma(z: number): number {
  const coeffs = [
    76.18009172947146, -86.50532032941678, 24.01409824083091,
    -1.231739572450155, 0.001208650973866179, -0.000005395239384953,
  ];
  const x = z;
  let y = z;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < coeffs.length; j++) {
    y += 1;
    ser += coeffs[j] / y;
  }
  return -tmp + Math.log((2.506628274631 * ser) / x);
}

/**
 * Continued fraction for regularized incomplete beta I_x(a, b).
 * Precision parameters (eps = 3e-14, fpmin = 1e-300) match upstream statistical_analysis.py.
 * Throws explicitly if maxIter (200) iterations complete without convergence.
 */
function betacf(a: number, b: number, x: number): number {
  const maxIter = 200;
  const eps = 3.0e-14;
  const fpmin = 1.0e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpmin) d = fpmin;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) return h;
  }
  throw new Error(
    `Incomplete beta continued fraction failed to converge for a=${a}, b=${b}, x=${x}`,
  );
}

export function regularizedIncompleteBeta(a: number, b: number, x: number): number {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
    throw new Error(`Beta shape parameters must be finite and positive (got a=${a}, b=${b})`);
  }
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) -
      logGamma(a) -
      logGamma(b) +
      a * Math.log(x) +
      b * Math.log(1 - x),
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export function welchTTest(
  treatment: number[],
  control: number[],
): { t: number; df: number; pValue: number } | null {
  const n1 = treatment.length;
  const n2 = control.length;
  if (n1 < 2 || n2 < 2) return null;

  const m1 = mean(treatment);
  const m2 = mean(control);
  const s1 = sampleStandardDeviation(treatment);
  const s2 = sampleStandardDeviation(control);
  if (m1 === null || m2 === null || s1 === null || s2 === null) return null;

  const v1 = (s1 * s1) / n1;
  const v2 = (s2 * s2) / n2;
  const seSq = v1 + v2;
  if (seSq <= 0) return null;

  const t = (m1 - m2) / Math.sqrt(seSq);
  const df =
    (seSq * seSq) / ((v1 * v1) / (n1 - 1) + (v2 * v2) / (n2 - 1));
  const x = df / (df + t * t);
  const pValue = Math.min(
    1,
    Math.max(0, regularizedIncompleteBeta(df / 2, 0.5, x)),
  );

  return { t, df, pValue };
}

/**
 * Holm-Bonferroni step-down adjusted p-values preserving input order at full precision.
 */
export function holmBonferroniAdjust(
  pValues: (number | null)[],
): (number | null)[] {
  const validIndices = pValues
    .map((p, idx) => ({ p, idx }))
    .filter((item): item is { p: number; idx: number } => item.p !== null);

  const m = validIndices.length;
  const adjusted: (number | null)[] = Array(pValues.length).fill(null);
  if (m === 0) return adjusted;

  validIndices.sort((a, b) => a.p - b.p);

  let runningMax = 0;
  validIndices.forEach((item, rank) => {
    const scaled = Math.min(1, item.p * (m - rank));
    runningMax = Math.max(runningMax, scaled);
    adjusted[item.idx] = runningMax;
  });

  return adjusted;
}
