export const expected = (a, b) => 1 / (1 + 10 ** ((b - a) / 400));

/** New players move faster so they reach their real level quickly. */
export const kFactor = (n) => (n < 30 ? 40 : 20);

export const delta = (mine, theirs, score, n) =>
  Math.round(kFactor(n) * (score - expected(mine, theirs)));

/** Rating pool for a time control such as "3+2" (minutes + increment seconds). */
export function pool(tc) {
  const [m, inc] = tc.split('+').map(Number);
  const est = m * 60 + 40 * inc;
  return est < 180 ? 'bullet' : est < 600 ? 'blitz' : 'rapid';
}

export const clampRating = (r) => Math.max(100, Math.min(3500, r));
