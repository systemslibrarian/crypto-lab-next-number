def predict(scenario) -> int:
    first, second = scenario.outputs(None)["outputs"]
    # The toy generator's output is its whole state, and its rule is public:
    # multiply by 21, add 7, keep the last four digits.
    return (21 * second + 7) % 10000
