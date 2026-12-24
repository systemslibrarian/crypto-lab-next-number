"""The Next Number Challenge game in plain Python (standard library only).

The same rules, limits and game messages as the page. run_game.py keeps this game in
its own process; your program gets only scenario.outputs(None).
"""

import secrets

GENERATORS = ("toy", "java", "chacha")
INT32_MIN = -(2**31)
INT32_MAX = 2**31 - 1

# The texts a student sees. The page (src/challenge/next-output.ts) uses the same words.
OUTPUTS_ARGUMENT = "Call outputs(None)."
OUTPUTS_ONCE = "This game shows its outputs once."
ANSWER_TYPE = "Return the next output as an integer from -2147483648 to 2147483647."
CLOSED = "This game is already closed."


class GameError(Exception):
    pass


# --- the three generators --------------------------------------------------------

def toy_next(state):
    """Exhibit 1: multiply by 21, add 7, keep the last four digits."""
    return (21 * state + 7) % 10000


def signed32(bits):
    return bits - 2**32 if bits >= 2**31 else bits


def java_step(state):
    """The recurrence of java.util.Random (Java SE 21), on its 48-bit state."""
    return (state * 0x5DEECE66D + 0xB) % 2**48


def java_scramble(seed):
    """What new Random(seed) does with its seed."""
    return (seed ^ 0x5DEECE66D) % 2**48


def _rotate(value, count):
    return ((value << count) | (value >> (32 - count))) & 0xFFFFFFFF


def _quarter_round(x, a, b, c, d):
    x[a] = (x[a] + x[b]) & 0xFFFFFFFF
    x[d] = _rotate(x[d] ^ x[a], 16)
    x[c] = (x[c] + x[d]) & 0xFFFFFFFF
    x[b] = _rotate(x[b] ^ x[c], 12)
    x[a] = (x[a] + x[b]) & 0xFFFFFFFF
    x[d] = _rotate(x[d] ^ x[a], 8)
    x[c] = (x[c] + x[d]) & 0xFFFFFFFF
    x[b] = _rotate(x[b] ^ x[c], 7)


def chacha20_block(key, counter, nonce):
    """One 64-byte ChaCha20 block (RFC 8439, section 2.3)."""
    words = lambda data: [int.from_bytes(data[i:i + 4], "little") for i in range(0, len(data), 4)]
    state = words(b"expand 32-byte k") + words(key) + [counter] + words(nonce)
    x = list(state)
    for _ in range(10):
        _quarter_round(x, 0, 4, 8, 12)
        _quarter_round(x, 1, 5, 9, 13)
        _quarter_round(x, 2, 6, 10, 14)
        _quarter_round(x, 3, 7, 11, 15)
        _quarter_round(x, 0, 5, 10, 15)
        _quarter_round(x, 1, 6, 11, 12)
        _quarter_round(x, 2, 7, 8, 13)
        _quarter_round(x, 3, 4, 9, 14)
    return b"".join(((a + b) & 0xFFFFFFFF).to_bytes(4, "little") for a, b in zip(x, state))


def draw_outputs(generator, token_bytes):
    """Three consecutive outputs of a freshly seeded generator."""
    if generator == "toy":
        while True:  # a uniform four-digit state: draw again at 60000 or more
            value = int.from_bytes(token_bytes(2), "big")
            if value < 60000:
                break
        first = toy_next(value % 10000)
        second = toy_next(first)
        return first, second, toy_next(second)
    if generator == "java":
        state = java_scramble(int.from_bytes(token_bytes(6), "big"))
        outputs = []
        for _ in range(3):
            state = java_step(state)
            outputs.append(signed32(state >> 16))
        return tuple(outputs)
    if generator == "chacha":
        key = token_bytes(32)
        nonce = token_bytes(12)
        stream = chacha20_block(key, 0, nonce)
        return tuple(int.from_bytes(stream[i:i + 4], "little", signed=True) for i in (0, 4, 8))
    raise GameError("Unknown generator.")


# --- the game ----------------------------------------------------------------------

class NextOutputGame:
    def __init__(self, generator="toy", token_bytes=None):
        self._outputs = draw_outputs(generator, token_bytes or secrets.token_bytes)
        self._generator = generator
        self._used = 0
        self._closed = False
        self._failure = None

    def _check(self):
        if self._failure is not None:
            raise self._failure
        if self._closed:
            raise GameError(CLOSED)

    def _fail(self, message):
        self._failure = GameError(message)
        raise self._failure

    def outputs(self, argument):
        self._check()
        if argument is not None:
            self._fail(OUTPUTS_ARGUMENT)
        if self._used >= 1:
            self._fail(OUTPUTS_ONCE)
        self._used += 1
        return {"generator": self._generator, "outputs": list(self._outputs[:2])}

    def finish(self, answer):
        """Judge the answer; True for a win. As on the page, 5.0 counts as 5 and True is refused."""
        self._check()
        whole = type(answer) is int or (type(answer) is float and answer.is_integer())
        if not whole or not INT32_MIN <= answer <= INT32_MAX:
            self._fail(ANSWER_TYPE)
        self._closed = True
        return answer == self._outputs[2]

    def explain(self, answer):
        """The outcome title and detail, as on the page. Only for a finished game."""
        if not self._closed:
            raise GameError("This game is not finished.")
        third = self._outputs[2]
        if answer == third:
            return "Next output predicted exactly", f"The third output was {third}."
        return "Not the next output", f"You answered {int(answer)}; the third output was {third}."


def create_game(generator="toy", token_bytes=None):
    return NextOutputGame(generator, token_bytes)
