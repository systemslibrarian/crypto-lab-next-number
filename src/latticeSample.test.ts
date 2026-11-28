import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { allMultiplierGoodPercent, oddMultiplierGoodPercent } from './latticeSample';

describe('Boneh-Shoup multiplier-domain bounds', () => {
  it('keeps the all-domain theorem separate from the odd-only experiment', () => {
    expect(allMultiplierGoodPercent).toBe(98.4375);
    expect(oddMultiplierGoodPercent).toBe(96.875);
    expect(oddMultiplierGoodPercent).toBeLessThan(allMultiplierGoodPercent);
  });

  it('renders the sampled domain and both scoped bounds for students', () => {
    const lesson = readFileSync(new URL('./main.ts', import.meta.url), 'utf8');
    const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    expect(lesson).toContain('random odd multiplier');
    expect(lesson).toContain('allMultiplierGoodPercent.toFixed(4)');
    expect(lesson).toContain('oddMultiplierGoodPercent.toFixed(3)');
    expect(readme).toContain('random odd multipliers');
    expect(readme).toContain('98.4375%');
    expect(readme).toContain('96.875%');
    expect(lesson).toContain('invertible modulo 2⁵¹²');
    expect(lesson).toContain('Neither percentage guarantees this 200-trial sample');
  });
});
