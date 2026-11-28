import { describe, expect, it } from 'vitest';
import { inBand, onesBand, runsBand } from './sampleBands';

// Find the first count whose cumulative reference probability reaches 0.5%.
// Integer weights make the quantile independent of rounding or an approximation.
function lowerQuantile(trials: number): number {
  const outcomes = 2n ** BigInt(trials);
  let weight = 1n;
  let cumulative = 0n;
  for (let k = 0; k <= trials; k++) {
    cumulative += weight;
    if (cumulative * 200n >= outcomes) return k;
    weight = weight * BigInt(trials - k) / BigInt(k + 1);
  }
  throw new Error('No quantile found');
}

describe('reference intervals for 1,000 independent fair bits', () => {
  it.each([
    { name: 'ones', trials: 1000, offset: 0, band: onesBand },
    { name: 'runs', trials: 999, offset: 1, band: runsBand },
  ])('checks both inclusive endpoints for $name', ({ trials, offset, band }) => {
    const low = lowerQuantile(trials);
    expect(band).toEqual({ low: low + offset, high: trials - low + offset });
    expect(inBand(band.low, band)).toBe(true);
    expect(inBand(band.high, band)).toBe(true);
    expect(inBand(band.low - 1, band)).toBe(false);
    expect(inBand(band.high + 1, band)).toBe(false);
  });
});
