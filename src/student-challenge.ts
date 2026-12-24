import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import 'crypto-lab-hidden-bit/experiments/style.css';
import { createNextChallenge, type Generator } from './challenge/next-output';

/** Apply the public rule: each output is the whole state. */
export const TOY_RULE_ATTACK = `async function attack(oracle) {
  const { outputs: [a, b] } = await oracle.outputs(null);
  return (21 * b + 7) % 10000;
}`;

/** Try the 65,536 hidden low bits of Java's 48-bit state. */
export const JAVA_SEARCH_ATTACK = `async function attack(oracle) {
  const { outputs: [a, b] } = await oracle.outputs(null);
  const MASK = (1n << 48n) - 1n, MULT = 0x5DEECE66Dn, ADD = 0xBn;
  const step = (s) => (s * MULT + ADD) & MASK;
  const toSigned = (s) => { const v = Number(s >> 16n); return v >= 2 ** 31 ? v - 2 ** 32 : v; };
  const top = BigInt(a >>> 0) << 16n;        // nextInt() is the top 32 bits of the state
  const want = BigInt(b >>> 0);
  for (let low = 0n; low < 65536n; low++) {
    const s2 = step(top | low);              // candidate state after the second call
    if ((s2 >> 16n) === want) return toSigned(step(s2));
  }
  return 0;
}`;

const starter = `async function attack(oracle) {
  // await oracle.outputs(null) → { outputs: [first, second] }, once.
  // Return the third output exactly, as an integer. If you compute with
  // BigInt (such as 5n), convert the answer with Number(...) first.
  const { outputs: [a, b] } = await oracle.outputs(null);
  return b;   // replace with your own prediction
}`;

const apiHint = 'async function attack(oracle) → the third output, as an integer Number (not a BigInt). await oracle.outputs(null) → { outputs: [first, second] }, once.';

function exercise(id: string, generator: Generator, label: string, description: string, worked: StudentExercise<number>['worked']): StudentExercise<number> {
  return {
    id, label, description, apiHint, starter, worked,
    inputHint: 'Each game seeds the generator freshly from crypto.getRandomValues. You see its first two outputs and must give the third exactly.',
    metric: { kind: 'forgery' },
    createGame: () => createNextChallenge(generator),
  };
}

export const nextExercises: readonly StudentExercise<number>[] = [
  exercise('next-toy', 'toy', 'Toy decimal generator: s → 21·s + 7 mod 10000',
    'The four-digit generator from exhibit 1. Each output is the whole state, and the rule is public.',
    {
      source: TOY_RULE_ATTACK,
      title: 'Apply the public rule',
      prediction: 'Success 1. The output is the state, so the rule gives the next output with no search.',
      explanation: 'A generator whose output is its whole state, under a public rule, predicts itself. Everything after this is about how much of the state is hidden.',
    }),
  exercise('next-java', 'java', 'java.util.Random: two signed nextInt() values',
    'The Java SE 21 recurrence from exhibit 2. Each nextInt() shows the top 32 of 48 state bits.',
    {
      source: JAVA_SEARCH_ATTACK,
      title: 'Search the 65,536 hidden low bits',
      prediction: 'Success ≈ 1. The true low bits always match. A wrong candidate that also reproduces the second output turns up with probability about 2^16 / 2^32 = 2^−16 per game, so failures are about 1 in 65,000. The toy program scores 0 here.',
      explanation: 'Hiding 16 bits costs the attacker 65,536 tries, a fraction of a second. Java’s own documentation says Random is not cryptographically secure.',
    }),
  exercise('next-chacha', 'chacha', 'Control: ChaCha20 keystream (RFC 8439)',
    'The same interface over signed 32-bit words of real ChaCha20 output, under a fresh random key and nonce: the control of exhibit 4.',
    {
      source: JAVA_SEARCH_ATTACK,
      title: 'The Java search against ChaCha20',
      prediction: 'Success 0, up to about 2^−32 per game. No 48-bit Java state reproduces ChaCha20 output except by chance, so the program usually falls through to 0, which is right with probability 2^−32.',
      explanation: 'This is the control. Unlike the predictors above, failure here is not a proof: it shows only that these programs fail. ChaCha20’s unpredictability is a computational assumption about every efficient program.',
    }),
];

export function mountNextChallenge(after: HTMLElement): void {
  const panel = document.createElement('section');
  panel.id = 'attack-challenge';
  panel.setAttribute('aria-label', 'Student Attack Challenge');
  after.after(panel);
  mountStudentWorkspace(panel, {
    exercises: nextExercises,
    heading: 'Attack Challenge: predict the next output',
    kicker: 'WRITE, PREDICT, TEST',
    intro: 'Write your own predictor in JavaScript. Each game shows it two outputs of a freshly seeded generator; it must name the third exactly. Predict how often it succeeds, then try the same program on the ChaCha20 control.',
    rules: 'Each game seeds the generator from crypto.getRandomValues. Your program sees two outputs and returns one integer. A win means it equals the third output. The results panel is shared with other labs and speaks of a forgery, a message and a tag; here those words mean only that your integer equals the third output. An answer that is not an integer from −2147483648 to 2147483647, a second outputs call, an error in your program, or a game longer than 2 seconds stops the batch. That game is recorded as an error, not as a loss.',
    classroom: {
      title: 'A classroom experiment',
      steps: [
        'Guess the fourth number in exhibit 1 by hand, then write the rule as a program.',
        'Predict your toy program’s success on java.util.Random, run it, and explain the result.',
        'Write the 2^16 search, predict its success, and run a batch.',
        'Run every program on ChaCha20 and explain what that result does and does not show.',
      ],
      handIn: 'Submit your programs, predictions, exported JSON, batch history and Wilson intervals, and a paragraph on why a hidden state of 16 bits is not a secret.',
      link: { href: 'https://github.com/systemslibrarian/crypto-lab-next-number/blob/main/docs/attack-challenge.md', label: 'Instructor and student worksheet' },
    },
    defaultTrials: 20,
    maxTrials: 200,
    exportFilename: 'next-number-prediction-experiment.json',
  });
}
