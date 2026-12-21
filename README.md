# Next Number

## What It Is

Implements a four-digit toy LCG, Java SE 21 java.util.Random’s exact 48-bit recurrence, a 512-bit truncated LCG from Boneh–Shoup v0.6 §3.7.1, and an RFC 8439 ChaCha20 control. The 2-D lattice reduction and Java hidden-bit searches use exact BigInt arithmetic. Not production crypto — a teaching demo. All material is generated in memory; this static site has no account, backend or key storage.

## Exhibits

1. Guess the toy generator’s fourth output from its public recurrence.
2. Recover Java’s internal state from two consecutive nextInt values by checking all 2^16 hidden low bits; optionally search 2^22 low bits after a next(26) pair.
3. Recover a 512-bit LCG state from two truncated outputs with exact 2-D lattice reduction; measure 200 random odd multipliers, the invertible values modulo 2⁵¹². Boneh–Shoup Lemma 3.7 bounds bad values among all q multipliers. Its 98.4375% all-domain lower bound therefore does not transfer unchanged to this odd-only sample; without a sharper distribution result, the lemma alone gives the conservative 96.875% lower bound for the odd subset.
4. Run the same next-bit predictor interface against toy, Java, lattice, and ChaCha20 and inspect the Wilson interval.
5. Count ones and runs in a fixed 1,000-bit sample. Compare each count with its own central 99% interval under independent fair bits. Ones follow Binomial(1000, ½). Runs equal one plus Binomial(999, ½).

## Attack Challenge

Students write their own predictor in JavaScript, in the shared Crypto Lab
student runner (`crypto-lab-hidden-bit`, pinned at a reviewed commit). Each game
shows the program two outputs of a freshly seeded generator; it wins only by
naming the third exactly.

- **Toy decimal generator:** applying the public rule wins every game.
- **java.util.Random:** a 2^16 search of the hidden low bits wins all but about
  1 game in 65,000; the toy rule scores 0.
- **ChaCha20 control:** both programs score 0.

The game, the predictions and the checker's 14 tested mutations are in
[docs/attack-challenge.md](docs/attack-challenge.md).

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

## Related Demos

[Good Randomness](https://github.com/systemslibrarian/crypto-lab-good-randomness) · [Entropy Collapse](https://github.com/systemslibrarian/crypto-lab-entropy-collapse) · [DRBG Arena](https://github.com/systemslibrarian/crypto-lab-drbg-arena) · [ChaCha20 Stream](https://github.com/systemslibrarian/crypto-lab-chacha20-stream) · [Lattice Gentle](https://github.com/systemslibrarian/crypto-lab-lattice-gentle)

## Build & Verify

```sh
npm test
npm run build
npx playwright install chromium
npm run test:a11y
npm run test:mutations
```

Unit tests cover the exact reference intervals, pinned OpenJDK 21 nextInt/nextDouble sequences, a Java state recovery, 40-bit lattice instances cross-checked against exhaustive enumeration, and RFC 8439 ChaCha20 block and two-block ciphertext output; browser claims rederive the displayed prediction. The replayable mutation harness contains 4 concrete source patches. Each run first passes its named baseline test, requires a non-empty diff, a successful build and changed JavaScript bundle hash, then requires the owning test to fail and restores the original hash. The Playwright suite scans reachable desktop and mobile states for WCAG 2.1 A/AA issues and independently rederives displayed claims. GitHub Actions runs unit tests, production build and browser gate before deploying; it also gates Dependabot pull requests, groups minor/patch npm updates and dispatches a deploy after an automated merge.

## Performance

All runs are local to the browser. Work figures shown in the page are either actual counted operations or explicitly labelled mathematical estimates/extrapolations. Workers keep long searches cancellable where used. No speed number is a claim about a production deployment.

## Sources

- [Boneh–Shoup v0.6 §§3.5–3.7.1](https://toc.cryptobook.us/)
- [Java SE 21 Random API](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/Random.html)
- [RFC 8439](https://www.rfc-editor.org/rfc/rfc8439)

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

- **ChaCha20 control construction.** Y. Nir, A. Langley. ChaCha20 and Poly1305 for IETF Protocols. RFC 8439, 2018. [doi:10.17487/RFC8439](https://doi.org/10.17487/RFC8439). The ChaCha20 specification used by the separate random-number control.

<!-- END GENERATED FURTHER READING -->

The page and this list share `src/reading.json`. Run `npm run reading:write` in the application directory after editing it; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.
