const c = 32;

// Boneh-Shoup Lemma 3.7 bounds bad multipliers among all q values in S_q.
export const allMultiplierGoodPercent = 100 * (1 - 16 / c ** 2);

// For q = 2^512 the worker samples the q/2 odd (invertible) values only.
// In the worst case all values excluded by the lemma could lie in that half,
// so the lemma alone doubles the possible bad fraction after conditioning.
export const oddMultiplierGoodPercent = 100 * (1 - 32 / c ** 2);
