import { describe, expect, it } from 'vitest';
import { JavaRandom } from '../gen/javaRandom';
import { toyNext } from '../gen/toyDecimal';
import { chachaBytes } from '../gen/chacha';
import { createNextChallenge, drawOutputs, toySeed, type Generator, type NextPlatform } from './next-output';
import { JAVA_SEARCH_ATTACK, TOY_RULE_ATTACK } from '../student-challenge';

function seeded(seed: number): NextPlatform {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) & 0xff;
  };
  return { randomBytes: (n) => Uint8Array.from({ length: n }, next) };
}
function scripted(...chunks: number[][]): NextPlatform {
  return { randomBytes: (n) => { const c = chunks.shift(); if (!c || c.length !== n) throw new Error(`script wanted ${n}`); return Uint8Array.from(c); } };
}
const compile = (src: string) => new Function(`${src}\nreturn attack;`)() as (o: unknown) => Promise<number>;
async function wins(generator: Generator, src: string, games: number, seed0: number): Promise<number> {
  let w = 0;
  for (let i = 0; i < games; i++) {
    const game = await createNextChallenge(generator, seeded(seed0 + i));
    if ((await game.finish(game.parseResult(await compile(src)(game.oracles)))).won) w++;
  }
  return w;
}

describe('next-output challenger', () => {
  it('draws a uniform toy seed by rejection and steps the exhibit’s rule', () => {
    expect(toySeed(scripted([0xea, 0x60], [0x30, 0x39]))).toBe(2345); // 60000 rejected, then 12345 → 2345
    const [a, b, c] = drawOutputs('toy', scripted([0x00, 0x05]));
    expect([a, b, c]).toEqual([toyNext(5), toyNext(toyNext(5)), toyNext(toyNext(toyNext(5)))]);
  });

  it('gives three consecutive nextInt() values from a 48-bit seed', () => {
    const seed = [1, 2, 3, 4, 5, 6];
    const g = new JavaRandom(0x010203040506n);
    expect(drawOutputs('java', scripted(seed))).toEqual([g.nextInt(), g.nextInt(), g.nextInt()]);
  });

  it('gives the first three little-endian words of RFC 8439 ChaCha20', () => {
    const key = new Array(32).fill(7), nonce = new Array(12).fill(9);
    const view = new DataView(chachaBytes(Uint8Array.from(key), Uint8Array.from(nonce), 12).buffer);
    expect(drawOutputs('chacha', scripted(key, nonce))).toEqual([0, 4, 8].map((o) => view.getInt32(o, true)));
  });

  it('shows the first two outputs and scores only the third', async () => {
    const game = await createNextChallenge('java', seeded(1));
    const { outputs } = await game.oracles.outputs(null) as { outputs: number[] };
    const record = (await createNextChallenge('java', seeded(1)).then((g) => g.finish(0))).record as { outputs: number[] };
    expect(outputs).toEqual(record.outputs.slice(0, 2));
    expect((await game.finish(record.outputs[2])).won).toBe(true);
    const g2 = await createNextChallenge('java', seeded(1));
    expect((await g2.finish(record.outputs[1])).won).toBe(false);
  });

  it('shows outputs once, refuses other arguments, and the failure is fatal', async () => {
    const game = await createNextChallenge('toy', seeded(2));
    await game.oracles.outputs(null);
    await expect(game.oracles.outputs(null)).rejects.toThrow('This game shows its outputs once.');
    await expect(game.oracles.outputs(null)).rejects.toThrow('This game shows its outputs once.');
    const g2 = await createNextChallenge('toy', seeded(3));
    await expect(g2.oracles.outputs(1)).rejects.toThrow('Call outputs(null).');
    await expect(g2.oracles.outputs(null)).rejects.toThrow('Call outputs(null).');
  });

  it('accepts only an int32 answer', async () => {
    for (const bad of [1.5, 2 ** 31, -(2 ** 31) - 1, '5', null, NaN]) {
      const g = await createNextChallenge('toy', seeded(4));
      expect(() => g.parseResult(bad)).toThrow('Return the next output as an integer from -2147483648 to 2147483647.');
    }
    const g = await createNextChallenge('toy', seeded(4));
    expect(g.parseResult(-(2 ** 31))).toBe(-(2 ** 31));
  });

  it('rejects a result while a query is outstanding, and closes after finish', async () => {
    const game = await createNextChallenge('chacha', seeded(5));
    void game.oracles.outputs(null).catch(() => undefined);
    expect(() => game.finish(0)).toThrow('Await every oracle query before returning an answer.');
    const g2 = await createNextChallenge('chacha', seeded(6));
    await g2.finish(0);
    await expect(g2.oracles.outputs(null)).rejects.toThrow('This game is already closed.');
  });
});

describe('worked programs', () => {
  it('the public rule predicts every toy game', async () => {
    expect(await wins('toy', TOY_RULE_ATTACK, 30, 100)).toBe(30);
  });
  it('the 2^16 search predicts every java game', async () => {
    expect(await wins('java', JAVA_SEARCH_ATTACK, 20, 200)).toBe(20);
  });
  it('the toy rule loses every java game', async () => {
    expect(await wins('java', TOY_RULE_ATTACK, 20, 300)).toBe(0);
  });
  it('neither program predicts ChaCha20', async () => {
    expect(await wins('chacha', JAVA_SEARCH_ATTACK, 10, 400)).toBe(0);
    expect(await wins('chacha', TOY_RULE_ATTACK, 20, 500)).toBe(0);
  });
});
