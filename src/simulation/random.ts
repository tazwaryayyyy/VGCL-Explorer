/**
 * Deterministic seeded PRNG (Mulberry32).
 * Note: Reproduces deterministic TypeScript policy replay sequences for a given seed;
 * it is a policy replay, not a bit-exact recreation of CPython's Mersenne Twister RNG.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
