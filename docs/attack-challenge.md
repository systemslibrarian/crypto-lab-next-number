# Attack Challenge: predict the next output

Worksheet for instructors and students. The challenge is the **Attack Challenge**
section after the exhibits on the live page. It runs in the shared Crypto Lab
student runner (`crypto-lab-hidden-bit`), pinned at a reviewed commit.

## The game

This is a prediction game, scored exactly.

1. Each game seeds the generator freshly from `crypto.getRandomValues`.
2. The program calls `outputs(null)` once and receives the first two outputs.
3. It returns one integer, and **wins if it equals the third output.**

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
| Search the 2^16 hidden low bits | Java | ≈ 1: a false candidate turns up with probability about 2^−16 per game |
| Either program | ChaCha20 | 0, up to about 2^−32 per game |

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
- **What the program sees.** It sees only the first two outputs, and only the
  third is scored.
- **The rules.** There is one `outputs` call, and failures are sticky. Answers
  must be int32 integers. No answer is scored while a query is outstanding.
- **The worked programs.** They meet the predictions on seeded games.

`npm run test:student-mutations` applies 14 mutations to the challenger. Each
must be caught by its named owning assertion. The evidence is in
`docs/evidence/student-challenge-mutations.json` and in each CI run's artifact.
