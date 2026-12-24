import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createNextChallenge, drawOutputs, GENERATORS, type Generator, type NextPlatform } from './next-output';
import { nextExercises } from '../student-challenge';

const kit = resolve('python');
const read = (path: string): string => readFileSync(resolve(kit, path), 'utf8');
const hex = (text: string): Uint8Array => Uint8Array.from(text.match(/../g) ?? [], (pair) => parseInt(pair, 16));

/** A random source that returns the fixture's draws in order. */
function scripted(draws: readonly string[]): NextPlatform {
  const left = draws.map(hex);
  return { randomBytes: (n) => { const next = left.shift(); if (!next || next.length !== n) throw new Error(`the fixture has no draw of ${n} bytes`); return next; } };
}

// The kit needs Python 3.10 or newer and nothing else. Where that is missing, the last test is reported as skipped.
const python = spawnSync('python3', ['-c', 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)'], { encoding: 'utf8' });
const pythonReady = !python.error && python.status === 0;

describe('take-home Python kit', () => {
  it('uses the same helpers file as the page', () => {
    expect(read('labkit/helpers.py')).toBe(readFileSync(resolve('node_modules/crypto-lab-hidden-bit/python/labkit/helpers.py'), 'utf8'));
  });

  it('shows the page the same starter and solutions as the kit', () => {
    for (const exercise of nextExercises) expect(exercise.python?.starter).toBe(read('starters/predict.py'));
    expect(nextExercises.map((exercise) => exercise.worked?.pythonSource)).toEqual(
      ['solutions/public_rule.py', 'solutions/java_search.py', 'solutions/java_search.py'].map(read),
    );
  });

  it('gives the page the outputs in the shared fixture, computed outside the lab', () => {
    const fixture = JSON.parse(read('fixtures/next-output.json')) as Record<Generator, { draws: string[]; outputs: number[] }[]>;
    for (const generator of GENERATORS) {
      expect(fixture[generator].length).toBeGreaterThan(3);
      for (const { draws, outputs } of fixture[generator]) expect(drawOutputs(generator, scripted(draws)), `${generator} ${draws}`).toEqual(outputs);
    }
  });

  it('states the same messages as the page game', async () => {
    const oracle = read('oracle.py');
    const message = async (run: () => unknown): Promise<string> => {
      try { await run(); } catch (error) { return (error as Error).message; }
      throw new Error('expected an error');
    };
    const fresh = () => createNextChallenge('toy', scripted(['0005']));
    const wrongCall = await fresh(), twice = await fresh(), closed = await fresh(), wrongType = await fresh();
    await twice.oracles.outputs(null);
    const won = await closed.finish(9546);
    const lost = await (await fresh()).finish(1);
    expect(oracle).toContain(`OUTPUTS_ARGUMENT = "${await message(() => wrongCall.oracles.outputs(0))}"`);
    expect(oracle).toContain(`OUTPUTS_ONCE = "${await message(() => twice.oracles.outputs(null))}"`);
    expect(oracle).toContain(`CLOSED = "${await message(() => closed.oracles.outputs(null))}"`);
    expect(oracle).toContain(`ANSWER_TYPE = "${await message(() => wrongType.parseResult('5'))}"`);
    expect(oracle).toContain(`return "${won.title}", f"${won.detail.replace('9546', '{third}')}"`);
    expect(oracle).toContain(`return "${lost.title}", f"${lost.detail.replace('1;', '{int(answer)};').replace('9546', '{third}')}"`);
  });

  it.skipIf(!pythonReady)('passes its own tests (python3 -m unittest)', () => {
    const run = spawnSync('python3', ['-m', 'unittest', 'discover', '-s', 'tests'], {
      cwd: kit, encoding: 'utf8', timeout: 240_000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    });
    console.log(`python kit: ${run.stderr.trim().split('\n').slice(-3).join(' | ')}`);
    expect(run.status, run.stderr.slice(-3000)).toBe(0);
  }, 300_000);
});
