// Central equal-tail 99% reference intervals for 1,000 independent fair bits.
// Ones ~ Binomial(1000, 1/2). Runs = 1 + transitions, and the 999
// transition bits are independent fair bits under this reference model.
export const onesBand = { low: 459, high: 541 } as const;
export const runsBand = { low: 460, high: 541 } as const;

export function inBand(value: number, band: { low: number; high: number }): boolean {
  return value >= band.low && value <= band.high;
}
