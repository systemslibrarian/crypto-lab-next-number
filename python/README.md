# Next Number Python kit

The same Challenge as the page, on your own computer. You need Python 3.10 or newer and nothing else.

## Start here

Write `def predict(scenario) -> int:` in a file, then run it:

```bash
python3 run_game.py starters/predict.py
python3 run_game.py solutions/public_rule.py --generator toy --trials 20
python3 run_game.py solutions/java_search.py --generator java --trials 20
python3 run_game.py solutions/java_search.py --generator chacha --trials 20
```

`--generator` names the exercise: `toy` (the default), `java` or `chacha`. `--trials` is from 1 to 200 (default 20).

## The game

Each game seeds a generator with new random bytes and draws three outputs from it.

- `scenario.outputs(None)` returns a dict: `generator` (`"toy"`, `"java"` or `"chacha"`) and `outputs`, a list with the
  first two outputs. Call it only once in each game, and only with `None`.
- Return one whole number. You win if it equals the third output.

| Exercise | Generator | What one output shows |
|---|---|---|
| `toy` | s → 21·s + 7 mod 10000 | the whole state |
| `java` | `java.util.Random` (Java SE 21), three `nextInt()` values in a row | the top 32 of 48 state bits |
| `chacha` | ChaCha20 (RFC 8439), new key and nonce, signed 32-bit little-endian words | the control |

## Rules, as on the page

- Your program runs in a separate Python process. `scenario` has one method, `outputs`, and nothing else: the seed and
  the third output stay in the other process.
- Each game may take at most 4 seconds.
- The answer must be a whole number from −2147483648 to 2147483647. `5.0` counts as 5. Text, a list, bytes, `True` or
  `1.5` is an error.
- A broken rule (a second `outputs` call, a wrong argument, a wrong answer) ends the game and the whole run, even when
  your program catches the error. It is never counted as a win or a loss.
- `print(...)` output appears in your terminal.

## If you have an old JavaScript program

The page took JavaScript until the end of December 2026. To move a program to Python:

| JavaScript | Python |
|---|---|
| `async function attack(oracle) {` | `def predict(scenario) -> int:` |
| `const { outputs: [a, b] } = await oracle.outputs(null);` | `a, b = scenario.outputs(None)["outputs"]` |
| `5n`, `BigInt(x)`, `Number(x)` | not needed: Python whole numbers have no size limit |
| `x >>> 0` | `x & 0xFFFFFFFF` |
| `x \| 0`, `BigInt.asIntN(32, x)` | `x &= 0xFFFFFFFF`, then `x - 2**32 if x >= 2**31 else x` |

## What is in the kit

- `starters/predict.py`: the page's starter. It loses, because it repeats the second output.
- `solutions/public_rule.py` and `solutions/java_search.py`: the page's worked solutions, with comments.
- `run_game.py`: plays fresh games against your program and prints the wins and the 95% Wilson interval.
- `oracle.py`: the game, with the three generators written in plain Python. The page uses the lab's own TypeScript
  instead; `fixtures/next-output.json` holds values that both must reproduce. They come from the JDK's own `Random` and
  from Python's `cryptography` package.
- `labkit/helpers.py`: the helpers that are also in scope on the page: `hex`, `xor`, `blocks`, `concat`, `equal`,
  `complement` and `fill`.
- `tests/test_kit.py`: the kit's own tests (`python3 -m unittest discover -s tests`).

Losing against ChaCha20 is not a proof that ChaCha20 is unpredictable. It shows only that this program fails.
