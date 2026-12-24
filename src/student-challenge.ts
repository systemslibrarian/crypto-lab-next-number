import { mountStudentWorkspace, type StudentExercise } from 'crypto-lab-hidden-bit/experiments';
import 'crypto-lab-hidden-bit/experiments/style.css';

import javaSearchPython from '../python/solutions/java_search.py?raw';
import publicRulePython from '../python/solutions/public_rule.py?raw';
import starterPython from '../python/starters/predict.py?raw';
import { createNextChallenge, type Generator } from './challenge/next-output';

export const PYTHON_STARTER = starterPython;
export const PYTHON_PUBLIC_RULE = publicRulePython;
export const PYTHON_JAVA_SEARCH = javaSearchPython;

// The same programs in JavaScript. The page offers Python only; the unit tests play these
// against the page's own game, from every toy state and on seeded Java and ChaCha20 games.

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
  const { outputs: [a, b] } = await oracle.outputs(null);
  return b;
}`;

const apiHint = 'def predict(scenario) -> int: call scenario.outputs(None) once. It returns a dict: "generator" is "toy", "java" or "chacha", and "outputs" is a list with the first two outputs. Return the third output as one whole number.';

const budget = 'One call to outputs(None) in each game. The third output and the seed are never shown to your program.';

function exercise(
  id: string,
  generator: Generator,
  label: string,
  description: string,
  explanation: string,
  card: StudentExercise<number>['card'],
  worked: StudentExercise<number>['worked'],
): StudentExercise<number> {
  return {
    id, label, description, apiHint, starter, card, worked,
    python: { starter: starterPython, apiHint },
    inputHint: 'Return one whole number from −2147483648 to 2147483647. Your program sees the first two outputs of a freshly seeded generator and must give the third exactly.',
    metric: { kind: 'prediction', explanation },
    createGame: () => createNextChallenge(generator),
  };
}

export const nextExercises: readonly StudentExercise<number>[] = [
  exercise('next-toy', 'toy', '1. Toy decimal generator: s → 21·s + 7 mod 10000',
    'The four-digit generator from exhibit 1. Each output is the whole state, and the rule is public.',
    'Every game starts the generator from a new four-digit state. The page shows the share of games in which your program gave the third output exactly, and its 95% Wilson interval.',
    {
      construction: 'The toy generator of exhibit 1: multiply the state by 21, add 7, keep the last four digits. The output is the state itself.',
      game: 'You see the first two outputs. Give the third.',
      budget,
      predict: 'How often should a program that knows the rule win? How much searching does it need?',
    },
    {
      source: TOY_RULE_ATTACK,
      pythonSource: publicRulePython,
      title: 'Apply the public rule',
      prediction: 'Success 1. The output is the state, so the rule gives the next output with no search.',
      explanation: 'A generator whose output is its whole state, under a public rule, predicts itself. Everything after this is about how much of the state is hidden.',
    }),
  exercise('next-java', 'java', '2. java.util.Random: two signed nextInt() values',
    'The Java SE 21 recurrence from exhibit 2. Each nextInt() shows the top 32 of 48 state bits.',
    'Every game seeds java.util.Random with 48 new random bits. The page shows the share of games in which your program gave the third nextInt() exactly, and its 95% Wilson interval.',
    {
      construction: 'java.util.Random as Java SE 21 specifies it: state × 0x5DEECE66D + 0xB mod 2⁴⁸. nextInt() is the top 32 bits of the new state, read as a signed number.',
      game: 'You see two nextInt() values in a row. Give the third.',
      budget,
      predict: 'Each output hides 16 bits of the state. How many states fit the first output, and how many of them also fit the second?',
    },
    {
      source: JAVA_SEARCH_ATTACK,
      pythonSource: javaSearchPython,
      title: 'Search the 65,536 hidden low bits',
      prediction: 'Success 1. The true low bits always match, and no other low bits reproduce the second output: a check of all 65,535 possible differences shows it. The toy program scores 0 here.',
      explanation: 'Hiding 16 bits costs the attacker 65,536 tries, a fraction of a second. Java’s own documentation says Random is not cryptographically secure.',
    }),
  exercise('next-chacha', 'chacha', '3. Control: ChaCha20 keystream (RFC 8439)',
    'The same interface over signed 32-bit words of real ChaCha20 output, under a fresh random key and nonce: the control of exhibit 4.',
    'Every game draws a new random key and nonce. A guess made without the key is right with probability about 2^−32, so a batch of 20 games should show no wins.',
    {
      construction: 'ChaCha20 as RFC 8439 specifies it, under a new random key and nonce. The outputs are the first three 32-bit little-endian words of the keystream, read as signed numbers.',
      game: 'You see the first two words. Give the third.',
      budget,
      predict: 'What does your Java program do when no Java state fits the two outputs? How often will it be right?',
    },
    {
      source: JAVA_SEARCH_ATTACK,
      pythonSource: javaSearchPython,
      title: 'The Java search against ChaCha20',
      prediction: 'Success 0, up to about 2^−32 per game. No 48-bit Java state reproduces ChaCha20 output except by chance, so the program usually falls through to 0, which is right with probability 2^−32.',
      explanation: 'This is the control. Unlike the predictors above, failure here is not a proof: it shows only that these programs fail. ChaCha20’s unpredictability is a computational assumption about every efficient program.',
    }),
];

export function mountNextChallenge(after: HTMLElement): void {
  const panel = document.createElement('section');
  panel.id = 'challenge';
  panel.className = 'student-workspace';
  panel.setAttribute('aria-label', 'Challenge');
  after.after(panel);
  mountStudentWorkspace(panel, {
    exercises: nextExercises,
    kind: 'Predict',
    level: 'Advanced',
    heading: 'Challenge',
    kicker: 'STUDENT-WRITTEN PYTHON',
    goal: 'Write a Python program that sees two outputs of a random number generator and predicts the third exactly.',
    intro: 'The first two generators follow a public rule and hide little or nothing of their state, so two outputs are enough to work out the third. The third generator is ChaCha20, the control. Predict how often your program will win before you run it. This Challenge now takes Python: a JavaScript program that you saved before the end of December 2026 no longer runs here and has to be rewritten in Python.',
    rules: 'Each game seeds the generator with new random bytes. Your program calls scenario.outputs(None) once and gets the first two outputs. It returns one whole number, and wins if that number equals the third output. An answer that is not a whole number from −2147483648 to 2147483647, a second outputs call, an error in your program, or a game longer than 4 seconds stops the batch. That game is recorded as an error, not as a loss. To move an old JavaScript program here, write def predict(scenario) in place of async function attack(oracle), and scenario.outputs(None) in place of await oracle.outputs(null). Python whole numbers have no size limit, so BigInt is not needed.',
    runtimeHint: 'Your program runs in a separate, isolated Python worker, with a limit of 4 seconds for each game. It receives only the generator’s name and the first two outputs. The seed and the third output stay in the page.',
    traceHint: 'The last game below shows your outputs(None) call, your answer and the third output.',
    languages: ['python'],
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
    pythonKit: { href: 'next-number-python-kit.zip', label: 'Download the Python kit' },
    exportFilename: 'next-number-prediction-experiment.json',
  });

  // Links published before the Challenge took its shared name still land on it.
  const route = (): void => {
    if (location.hash === '#attack-challenge' || location.hash === '#student-adversary') history.replaceState(null, '', '#challenge');
    if (location.hash === '#challenge') panel.scrollIntoView({ block: 'start' });
  };
  window.addEventListener('hashchange', route);
  route();
}
