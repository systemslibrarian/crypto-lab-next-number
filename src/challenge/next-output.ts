/**
 * Next-output game for the Python Challenge (GAME-SEARCH). python/oracle.py is the
 * take-home kit's version of the same game, with the same words.
 *
 * Each game seeds a generator freshly. The program sees the first two outputs
 * and must return the third exactly.
 *
 *   toy     the four-digit decimal LCG of exhibit 1: s -> 21 s + 7 mod 10000
 *   java    java.util.Random (exhibit 2): two signed nextInt() values
 *   chacha  RFC 8439 ChaCha20 keystream, read as signed 32-bit little-endian words
 */
import type { StudentGame, StudentQuery } from 'crypto-lab-hidden-bit/experiments';
import { toyNext } from '../gen/toyDecimal';
import { JavaRandom } from '../gen/javaRandom';
import { chachaBytes } from '../gen/chacha';

export type Generator = 'toy' | 'java' | 'chacha';
export const GENERATORS: readonly Generator[] = ['toy', 'java', 'chacha'];
const INT32_MIN = -(2 ** 31);
const INT32_MAX = 2 ** 31 - 1;

export interface NextPlatform {
  randomBytes(length: number): Uint8Array;
}
const webPlatform: NextPlatform = { randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)) };

function fresh(platform: NextPlatform, length: number): Uint8Array {
  const out = platform.randomBytes(length);
  if (!(out instanceof Uint8Array) || out.length !== length) throw new Error('Random source returned an invalid byte string.');
  return out;
}

/** A uniform four-digit state: two bytes by rejection below 60000, then mod 10000. */
export function toySeed(platform: NextPlatform): number {
  for (;;) {
    const [hi, lo] = fresh(platform, 2);
    const v = hi * 256 + lo;
    if (v < 60000) return v % 10000;
  }
}

/** Three consecutive outputs of a freshly seeded generator. */
export function drawOutputs(generator: Generator, platform: NextPlatform): [number, number, number] {
  if (generator === 'toy') {
    const s1 = toyNext(toySeed(platform));
    const s2 = toyNext(s1);
    return [s1, s2, toyNext(s2)];
  }
  if (generator === 'java') {
    const seed = fresh(platform, 6).reduce((acc, b) => (acc << 8n) | BigInt(b), 0n);
    const g = new JavaRandom(seed);
    return [g.nextInt(), g.nextInt(), g.nextInt()];
  }
  const stream = new DataView(chachaBytes(fresh(platform, 32), fresh(platform, 12), 12).buffer);
  return [stream.getInt32(0, true), stream.getInt32(4, true), stream.getInt32(8, true)];
}

export async function createNextChallenge(generator: Generator, platform: NextPlatform = webPlatform): Promise<StudentGame<number>> {
  if (!GENERATORS.includes(generator)) throw new TypeError('Unknown generator.');
  const [first, second, third] = drawOutputs(generator, platform);
  const transcript: StudentQuery[] = [];
  let used = 0;
  let pending = 0;
  let closed = false;
  let failure: Error | undefined;
  const fail = (cause: unknown): never => {
    failure ??= cause instanceof Error ? cause : new Error('The oracle failed.');
    throw failure;
  };
  const checkOpen = (): void => {
    if (failure) throw failure;
    if (closed) throw new Error('This game is already closed.');
  };
  const parseResult = (raw: unknown): number => {
    checkOpen();
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < INT32_MIN || raw > INT32_MAX) {
      return fail(new TypeError('Return the next output as an integer from -2147483648 to 2147483647.'));
    }
    return raw;
  };
  return {
    oracles: Object.freeze({
      outputs: async (raw: unknown) => {
        checkOpen();
        try {
          if (raw !== null) throw new TypeError('Call outputs(None).');
          if (used >= 1) throw new RangeError('This game shows its outputs once.');
          used += 1;
        } catch (error) {
          return fail(error);
        }
        pending += 1;
        try {
          await Promise.resolve();
          checkOpen();
          transcript.push({ method: 'outputs', input: 'None', output: `${first}, ${second}` });
          return { generator, outputs: [first, second] };
        } finally {
          pending -= 1;
        }
      },
    }),
    parseResult,
    finish: (answer: number) => {
      const guess = parseResult(answer);
      if (pending !== 0) return fail(new Error('Await every oracle query before returning an answer.'));
      closed = true;
      const won = guess === third;
      return {
        won,
        title: won ? 'Next output predicted exactly' : 'Not the next output',
        detail: won ? `The third output was ${third}.` : `You answered ${guess}; the third output was ${third}.`,
        queries: transcript.map((q) => ({ ...q })),
        record: { generator, outputs: [first, second, third] },
      };
    },
    dispose: () => { closed = true; },
  };
}
