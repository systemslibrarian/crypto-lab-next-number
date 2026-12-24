# Attack Challenge: predict the next output

Worksheet for instructors and students. The challenge is the **Attack Challenge**
section after the exhibits on the live page. It runs in the shared Crypto Lab
student runner (`crypto-lab-hidden-bit`), pinned at a reviewed commit.

## The game

This is a prediction game, scored exactly.

1. Each game seeds the generator freshly from `crypto.getRandomValues`.
2. The program calls `outputs(null)` once and receives the first two outputs.
3. It returns one integer, and **wins if it equals the third output.**

The answer must be an ordinary JavaScript Number from −2147483648 to
2147483647; a BigInt has to be converted with `Number(...)` first. A wrong type,
a second `outputs` call, an error in the program or a game longer than 2 seconds
stops the batch. That game is recorded as an error, not as a loss.

| Exercise | Generator | What one output shows |
|---|---|---|
| Toy | exhibit 1's s → 21·s + 7 mod 10000 | the whole state |
| Java | java.util.Random, Java SE 21 recurrence (exhibit 2) | the top 32 of 48 state bits |
| Control | RFC 8439 ChaCha20, fresh key and nonce, signed 32-bit little-endian words | — |

## Predictions, worked out before the code

| Program | Exercise | Predicted success |
|---|---|---|
| Apply the rule: (21·b + 7) mod 10000 | Toy | 1 |
| Same program | Java | 0 |
| Search the 2^16 hidden low bits | Java | 1: only the true low bits reproduce the second output |
| Either program | ChaCha20 | 0, up to about 2^−32 per game |

**Why the Java search never picks a wrong state.** Two states that give the same first
output differ by some d with 1 ≤ d < 2^16. After one step they differ by
0x5DEECE66D·d mod 2^48, and the same second output needs a difference below 2^16. Over
all 65,535 values of d the smallest difference is 1,004,285,185, so it never happens.
The unit tests repeat this check.

The ChaCha20 row shows only that these programs fail. ChaCha20's
unpredictability is a computational assumption about every efficient program,
which no batch can establish.

## How the checker is tested

`src/challenge/next-output.test.ts` covers the following:

- **The toy seed.** It is uniform, by two-byte rejection below 60000. Its
  outputs follow the lab's own `toyNext`.
- **Java.** The outputs are three consecutive `nextInt()` values of the lab's
  own `JavaRandom`, from a 48-bit seed.
- **ChaCha20.** The control returns the first three little-endian words of
  the lab's own `chachaBytes`, under the drawn key and nonce.
- **Fixed answers from outside the lab.** The Java and ChaCha20 games are also
  compared with outputs computed by the JDK's own `Random` and by Python's
  `cryptography` package.
- **One state for each pair of Java outputs.** All 65,535 possible differences
  of the hidden bits are checked; none gives the same second output.
- **Fresh randomness.** Every game draws its seed from `crypto.getRandomValues`.
- **What the program sees.** It sees only the first two outputs, and only the
  third is scored.
- **The result shown after a game.** Its title, its text, the list of calls and
  the exported record match what happened.
- **The rules.** There is one `outputs` call, and failures are sticky. Answers
  must be int32 integers. No answer is scored while a query is outstanding.
- **The worked programs.** They meet the predictions on seeded games. The toy
  rule wins from all 10,000 starting states, and the starter wins from none.

`npm run test:student-mutations` applies 18 mutations to the challenger. Each
must be caught by its named owning assertion. The evidence is in
`docs/evidence/student-challenge-mutations.json` and in each CI run's artifact.
