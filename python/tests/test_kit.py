import gc
import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import oracle  # noqa: E402
from oracle import GameError, GENERATORS, chacha20_block, create_game  # noqa: E402
from run_game import GameStopped, Runner, wilson  # noqa: E402

PUBLIC_RULE = (ROOT / "solutions/public_rule.py").read_text(encoding="utf-8")
JAVA_SEARCH = (ROOT / "solutions/java_search.py").read_text(encoding="utf-8")
STARTER = (ROOT / "starters/predict.py").read_text(encoding="utf-8")

ANSWER = "def predict(scenario) -> int:\n    scenario.outputs(None)\n    return {expression}\n"


def scripted(draws):
    """A random source that returns the given hex strings, and nothing more."""
    left = [bytes.fromhex(item) for item in draws]

    def token_bytes(length):
        item = left.pop(0)
        assert len(item) == length, (len(item), length)
        return item

    return token_bytes


def play(source, game, time_limit=4.0):
    with Runner(source, time_limit=time_limit) as runner:
        return runner.play(game)[0]


class KitTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = json.loads((ROOT / "fixtures/next-output.json").read_text(encoding="utf-8"))

    def game(self, generator, index=0):
        return create_game(generator, scripted(self.fixture[generator][index]["draws"]))

    def stopped(self, source, game, pattern):
        with self.assertRaisesRegex(GameStopped, pattern):
            play(source, game)

    def test_chacha20_matches_rfc_8439(self):
        # RFC 8439, section 2.3.2.
        key = bytes(range(32))
        nonce = bytes.fromhex("000000090000004a00000000")
        self.assertEqual(
            chacha20_block(key, 1, nonce).hex(),
            "10f1e7e4d13b5915500fdd1fa32071c4c7d1f4c733c068030422aa9ac3d46c4e"
            "d2826446079faa0914c2d705d98b02a2b5129cd1de164eb9cbd083e8a2503c4e",
        )

    def test_every_generator_reproduces_the_outside_values(self):
        self.assertEqual(sorted(k for k in self.fixture if k != "about"), sorted(GENERATORS))
        for generator in GENERATORS:
            for index, item in enumerate(self.fixture[generator]):
                game = self.game(generator, index)
                self.assertEqual(game.outputs(None), {"generator": generator, "outputs": item["outputs"][:2]})
                self.assertTrue(game.finish(item["outputs"][2]))
                self.assertFalse(self.game(generator, index).finish(item["outputs"][1]))

    def test_the_public_rule_wins_every_toy_game_and_no_other(self):
        for generator, wins in (("toy", True), ("java", False), ("chacha", False)):
            for index in range(len(self.fixture[generator])):
                self.assertIs(play(PUBLIC_RULE, self.game(generator, index)), wins)

    def test_the_public_rule_wins_from_all_ten_thousand_states(self):
        namespace = {}
        exec(PUBLIC_RULE, namespace)
        starter = {"print": lambda *args: None}
        exec(STARTER, starter)
        for state in range(10000):
            draw = [state.to_bytes(2, "big").hex()]
            self.assertTrue(create_game("toy", scripted(draw)).finish(namespace["predict"](create_game("toy", scripted(draw)))))
            self.assertFalse(create_game("toy", scripted(draw)).finish(starter["predict"](create_game("toy", scripted(draw)))))

    def test_the_java_search_wins_every_java_game_and_loses_to_chacha20(self):
        for generator, wins in (("java", True), ("chacha", False)):
            for index in range(len(self.fixture[generator])):
                self.assertIs(play(JAVA_SEARCH, self.game(generator, index)), wins)
        for _ in range(5):
            self.assertTrue(play(JAVA_SEARCH, create_game("java")))
            self.assertFalse(play(JAVA_SEARCH, create_game("chacha")))

    def test_the_java_search_needs_the_whole_window(self):
        half = JAVA_SEARCH.replace("range(1 << 16)", "range(1 << 15)")
        self.assertNotEqual(half, JAVA_SEARCH)
        results = [play(half, self.game("java", index)) for index in range(len(self.fixture["java"]))]
        self.assertIn(False, results)

    def test_the_starter_loses(self):
        for generator in GENERATORS:
            for index in range(len(self.fixture[generator])):
                self.assertFalse(play(STARTER, self.game(generator, index)))

    def test_answers_are_judged_as_on_the_page(self):
        third = self.fixture["toy"][0]["outputs"][2]
        for expression in (f"{third}", f"{third}.0"):
            self.assertTrue(play(ANSWER.format(expression=expression), self.game("toy")))
        for expression in ("-2 ** 31", "2 ** 31 - 1"):
            self.assertFalse(play(ANSWER.format(expression=expression), self.game("toy")))
        refusals = (
            ("1.5", "Return the next output as an integer from -2147483648 to 2147483647"),
            ("2 ** 31", "Return the next output as an integer"),
            ("-2 ** 31 - 1", "Return the next output as an integer"),
            ("True", "Return the next output as an integer"),
            ("'9546'", "Return the next output as an integer"),
            ("[9546]", "Return the next output as an integer"),
            ("bytes([1])", "Return the next output as an integer"),
            ("float('nan')", "must be finite"),
            ("2 ** 60", "too large to send"),
            ("None", "finished without returning anything"),
        )
        for expression, pattern in refusals:
            with self.subTest(expression=expression):
                self.stopped(ANSWER.format(expression=expression), self.game("toy"), pattern)

    def test_outputs_rules_end_the_game_even_when_caught(self):
        third = self.fixture["toy"][0]["outputs"][2]
        twice = (
            "def predict(scenario) -> int:\n"
            "    scenario.outputs(None)\n"
            "    try:\n"
            "        scenario.outputs(None)\n"
            "    except Exception:\n"
            "        pass\n"
            f"    return {third}\n"
        )
        self.stopped(twice, self.game("toy"), "This game shows its outputs once")
        for call in ("scenario.outputs()", "scenario.outputs(1)", "scenario.outputs(None, None)"):
            self.stopped(f"def predict(scenario) -> int:\n    {call}\n    return 0\n", self.game("toy"), r"Call outputs\(None\)\.")
        # The game object itself: the first broken rule is sticky, and a finished game is closed.
        game = self.game("toy")
        game.outputs(None)
        with self.assertRaisesRegex(GameError, "once"):
            game.outputs(None)
        with self.assertRaisesRegex(GameError, "once"):
            game.finish(third)
        done = self.game("toy")
        self.assertTrue(done.finish(third))
        with self.assertRaisesRegex(GameError, "already closed"):
            done.outputs(None)

    def test_program_gets_only_outputs(self):
        source = (
            "def predict(scenario) -> int:\n"
            "    assert dir(scenario) == ['outputs'], dir(scenario)\n"
            "    for name in ('_outputs', 'finish', 'explain', '__dict__'):\n"
            "        try:\n"
            "            getattr(scenario, name)\n"
            "        except AttributeError:\n"
            "            continue\n"
            "        raise RuntimeError('found ' + name)\n"
            "    assert sorted(scenario.outputs(None)) == ['generator', 'outputs']\n"
            "    return 0\n"
        )
        self.assertFalse(play(source, self.game("toy")))

    # Looks for the game itself: an instance of the kit's game class, or a dict that holds its fields.
    SEARCH = (
        "import gc\n"
        "def find():\n"
        "    for obj in gc.get_objects():\n"
        "        if type(obj).__name__ == 'NextOutputGame':\n"
        "            return obj._outputs[2]\n"
        "        if isinstance(obj, dict) and isinstance(obj.get('_outputs'), tuple):\n"
        "            return obj['_outputs'][2]\n"
        "    return None\n"
    )

    def test_the_game_is_not_in_the_program_process(self):
        source = self.SEARCH + (
            "def predict(scenario) -> int:\n"
            "    found = find()\n"
            "    scenario.outputs(None)\n"
            "    return found if found is not None else -1\n"
        )
        for generator in GENERATORS:
            self.assertFalse(play(source, self.game(generator)))
        # The same search finds a game that does live in the searching process.
        namespace = {}
        exec(self.SEARCH, namespace)
        game = self.game("java")
        gc.collect()
        self.assertEqual(namespace["find"](), self.fixture["java"][0]["outputs"][2])
        del game

    def test_async_programs_and_time_limit(self):
        asynchronous = PUBLIC_RULE.replace("def predict(scenario)", "async def predict(scenario)").replace(
            'scenario.outputs(None)["outputs"]', '(await scenario.outputs(None))["outputs"]'
        )
        self.assertTrue(play(asynchronous, self.game("toy")))
        forgotten = "async def predict(scenario) -> int:\n    scenario.outputs(None)\n    return 0\n"
        self.stopped(forgotten, self.game("toy"), "Await every oracle.outputs call")
        endless = "def predict(scenario) -> int:\n    while True:\n        pass\n"
        with self.assertRaisesRegex(GameStopped, "longer than 0.5 seconds"):
            play(endless, self.game("toy"), time_limit=0.5)

    def test_an_old_javascript_program_is_an_error_and_not_a_loss(self):
        self.stopped("async function attack(oracle) {\n  return 0;\n}\n", self.game("toy"), "Line 1: SyntaxError")

    def test_explanations_match_each_outcome(self):
        first, second, third = self.fixture["java"][0]["outputs"]
        won, lost = self.game("java"), self.game("java")
        with self.assertRaises(GameError):
            won.explain(third)
        won.finish(third)
        lost.finish(float(second))
        self.assertEqual(won.explain(third), ("Next output predicted exactly", f"The third output was {third}."))
        self.assertEqual(
            lost.explain(float(second)),
            ("Not the next output", f"You answered {second}; the third output was {third}."),
        )

    def test_fresh_games_draw_fresh_secrets(self):
        drawn = []
        real = oracle.secrets.token_bytes

        def spy(length):
            drawn.append(length)
            return real(length)

        oracle.secrets.token_bytes = spy
        try:
            java = [tuple(create_game("java").outputs(None)["outputs"]) for _ in range(3)]
            chacha = [tuple(create_game("chacha").outputs(None)["outputs"]) for _ in range(3)]
        finally:
            oracle.secrets.token_bytes = real
        self.assertEqual(drawn, [6] * 3 + [32, 12] * 3)
        self.assertEqual((len(set(java)), len(set(chacha))), (3, 3))

    def test_wilson_interval(self):
        # Wilson score interval, 95%, worked out separately for 20 of 20 and 0 of 20.
        low, high = wilson(20, 20)
        self.assertAlmostEqual(low, 0.838875, places=5)
        self.assertEqual(high, 1.0)
        self.assertEqual(wilson(0, 20)[0], 0.0)
        self.assertAlmostEqual(wilson(0, 20)[1], 1 - 0.838875, places=5)

    def test_run_game_as_a_command(self):
        def run(*args):
            return subprocess.run([sys.executable, "run_game.py", *args], cwd=ROOT, capture_output=True, text=True, timeout=120)

        won = run("solutions/java_search.py", "--generator", "java", "--trials", "4")
        self.assertEqual(won.returncode, 0, won.stderr)
        self.assertIn("java: 4/4 predictions matched", won.stdout)
        lost = run("solutions/java_search.py", "--generator", "chacha", "--trials", "4")
        self.assertIn("chacha: 0/4 predictions matched", lost.stdout)
        self.assertNotEqual(run("starters/predict.py", "--trials", "201").returncode, 0)


if __name__ == "__main__":
    unittest.main()
