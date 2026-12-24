# Next Number

## What It Is

Implements a four-digit toy LCG, Java SE 21 java.util.Random’s exact 48-bit recurrence, a 512-bit truncated LCG from Boneh–Shoup v0.6 §3.7.1, and an RFC 8439 ChaCha20 control. The 2-D lattice reduction and Java hidden-bit searches use exact BigInt arithmetic. Not production crypto — a teaching demo. A Python Challenge lets students write their own predictor and measure it. All material is generated in memory; this static site has no account, backend or key storage.

## Exhibits

1. Guess the toy generator’s fourth output from its public recurrence.
2. Recover Java’s internal state from two consecutive nextInt values by checking all 2^16 hidden low bits; optionally search 2^22 low bits after a next(26) pair.
3. Recover a 512-bit LCG state from two truncated outputs with exact 2-D lattice reduction; measure 200 random odd multipliers, the invertible values modulo 2⁵¹². Boneh–Shoup Lemma 3.7 bounds bad values among all q multipliers. Its 98.4375% all-domain lower bound therefore does not transfer unchanged to this odd-only sample; without a sharper distribution result, the lemma alone gives the conservative 96.875% lower bound for the odd subset.
4. Run the same next-bit predictor interface against toy, Java, lattice, and ChaCha20 and inspect the Wilson interval.
5. Count ones and runs in a fixed 1,000-bit sample. Compare each count with its own central 99% interval under independent fair bits. Ones follow Binomial(1000, ½). Runs equal one plus Binomial(999, ½).
6. Challenge: write a Python program that sees two outputs of the toy generator, `java.util.Random` or ChaCha20 and predicts the third.

## Challenge

Students write `def predict(scenario) -> int:` in Python, in the shared Crypto Lab
Challenge panel (`crypto-lab-hidden-bit`, pinned at a reviewed commit). Each game
shows the program two outputs of a freshly seeded generator; it wins only by
naming the third exactly.

- **Toy decimal generator:** applying the public rule wins every game.
- **java.util.Random:** a 2^16 search of the hidden low bits wins every game,
  because two outputs fit only one state; the toy rule scores 0.
- **ChaCha20 control:** both programs score 0.

The Challenge took JavaScript until the end of December 2026. A JavaScript program
from then has to be rewritten in Python; [the kit's guide](python/README.md#if-you-have-an-old-javascript-program)
shows how.

The game, the predictions and the checker's 20 tested mutations are in
[docs/attack-challenge.md](docs/attack-challenge.md). The `python/` folder is a
take-home kit: the same game, the starter and the worked programs, with no
dependency beyond Python 3.10. The page offers it as a ZIP.

## When to Use It

Use this to study the exact mechanism and its failure boundary. Do not use the toy implementation, keys or protocols in a deployed security system.

## Live Demo

[Open Next Number](https://systemslibrarian.github.io/crypto-lab-next-number/) to drive the exhibits. The build uses Vite's `/crypto-lab-next-number/` base for GitHub Pages.

## What Can Go Wrong

Java Random is not a cryptographic generator. Its output can look balanced while the published recurrence lets an adversary derive the next output. A measured half-win rate for this particular predictor against ChaCha20 is not a proof of security against all efficient predictors.

## Real-World Usage

Java documents Random as unsuitable for cryptographic use and recommends SecureRandom. Browser V8’s Math.random uses xorshift128+, not Java’s LCG; neither should supply unpredictable security tokens.

## How to Run Locally

```sh
npm ci
npm run dev
```

## Build & Verify

```sh
npm test
npm run build
npx playwright install chromium
npm run test:a11y
npm run test:mutations
npm run test:student-mutations
```

Unit tests cover the exact reference intervals, pinned OpenJDK 21 nextInt/nextDouble sequences, a Java state recovery, 40-bit lattice instances cross-checked against exhaustive enumeration, and RFC 8439 ChaCha20 block and two-block ciphertext output. They also play the Challenge’s game and run the Python kit’s own tests, which need Python 3.10 or newer; the page and the kit must give the same outputs, with Java’s taken from the JDK and ChaCha20’s from Python’s `cryptography` package; browser claims rederive the displayed prediction. The replayable mutation harness contains 4 concrete source patches. Each run first passes its named baseline test, requires a non-empty diff, a successful build and changed JavaScript bundle hash, then requires the owning test to fail and restores the original hash. The Playwright suite scans reachable desktop and mobile states for WCAG 2.1 A/AA issues and independently rederives displayed claims. GitHub Actions runs unit tests, production build and browser gate before deploying; it also gates Dependabot pull requests, groups minor/patch npm updates and dispatches a deploy after an automated merge.

## Performance

All runs are local to the browser. Work figures shown in the page are either actual counted operations or explicitly labelled mathematical estimates/extrapolations. Workers keep long searches cancellable where used. No speed number is a claim about a production deployment.

## Sources

- [Boneh–Shoup v0.6 §§3.5–3.7.1](https://toc.cryptobook.us/)
- [Java SE 21 Random API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Random.html)
- [RFC 8439](https://www.rfc-editor.org/rfc/rfc8439)

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Next-bit unpredictability.** M. Blum, S. Micali. How to Generate Cryptographically Strong Sequences of Pseudorandom Bits. SIAM Journal on Computing 13(4), pp. 850–864, 1984. [doi:10.1137/0213053](https://doi.org/10.1137/0213053). Asks for bits that no efficient strategy predicts with better than a 50–50 chance, and builds a generator whose next-bit prediction is as hard as computing discrete logarithms; Exhibit 4’s next-bit game measures one predictor against that demand.
- **Predicting congruential generators with secret parameters.** J. Boyar. Inferring Sequences Produced by Pseudo-Random Number Generators. Journal of the ACM 36(1), pp. 129–141, 1989. [doi:10.1145/58562.59305](https://doi.org/10.1145/58562.59305). Gives efficient algorithms that infer the sequence of a linear congruential generator, and of other congruential generators, even when the coefficients and the modulus are unknown; in Exhibit 1 and the toy Challenge the rule is public, so predicting it needs no inference at all.
- **Congruential generators that hide low-order bits.** J. Boyar. Inferring Sequences Produced by a Linear Congruential Generator Missing Low-Order Bits. Journal of Cryptology 1(3), pp. 177–184, 1989. [doi:10.1007/bf02252875](https://doi.org/10.1007/bf02252875). Predicts a linear congruential generator whose multiplier, increment and modulus are secret, when each output leaves out only a few low-order bits of the state (a number that grows like log log of the modulus). java.util.Random’s nextInt in Exhibit 2 and the Java Challenge leaves out 16 of 48 bits, more than this theorem covers, but Java’s constants are public, so a program can simply try them all.
- **Breaking truncated congruential generators.** J. Håstad, A. Shamir. The Cryptographic Security of Truncated Linearly Related Variables. STOC 1985, pp. 356–362, 1985. [doi:10.1145/22145.22184](https://doi.org/10.1145/22145.22184). Gives a polynomial-time algorithm that recovers variables from some of their bits and known linear relations between them, and uses it to break linear congruential generators with truncated outputs: the problem Exhibit 3 solves with exact 2-D lattice reduction for a 512-bit generator.
- **Seed recovery for a popular congruential generator.** C. Bouillaguet, F. Martinez, J. Sauvage. Practical Seed-Recovery for the PCG Pseudo-Random Number Generator. IACR Transactions on Symmetric Cryptology 2020(3), pp. 175–196, 2020. [doi:10.46586/tosc.v2020.i3.175-196](https://doi.org/10.46586/tosc.v2020.i3.175-196). Recovers the hidden parameters and successive internal states of PCG, the default generator of NumPy, from 512 bytes of output, with a guess-and-determine search that solves many closest-vector problems on a very small lattice; the lattice idea of Exhibit 3 against a generator in wide use.
- **Predictable output that passes randomness tests.** M. Goll, S. Gueron. Randomness Tests in Hostile Environments. IEEE Transactions on Dependable and Secure Computing 15(2), pp. 289–294, 2018. [doi:10.1109/tdsc.2016.2537799](https://doi.org/10.1109/tdsc.2016.2537799). Builds deterministic 128-bit sequences confined to 2^29 possible values that still pass the DIEHARD battery and the NIST Statistical Test Suite, and proposes a way to detect them; Exhibit 5 makes the same point with two simple counts on Java output.
- **ChaCha20 control construction.** Y. Nir, A. Langley. ChaCha20 and Poly1305 for IETF Protocols. RFC 8439, 2018. [doi:10.17487/RFC8439](https://doi.org/10.17487/RFC8439). The ChaCha20 specification used by the separate random-number control.

<!-- END GENERATED FURTHER READING -->

The page and this list share `src/reading.json`, and the related demos below share `src/related.json`. Run `npm run reading:write` in the application directory after editing either; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Good Randomness](https://systemslibrarian.github.io/crypto-lab-good-randomness/)
- [Entropy Collapse](https://systemslibrarian.github.io/crypto-lab-entropy-collapse/)
- [DRBG Arena](https://systemslibrarian.github.io/crypto-lab-drbg-arena/)
- [ChaCha20 Stream](https://systemslibrarian.github.io/crypto-lab-chacha20-stream/)
- [Lattice Gentle](https://systemslibrarian.github.io/crypto-lab-lattice-gentle/)

<!-- END GENERATED RELATED DEMOS -->

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
