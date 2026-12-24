MASK = (1 << 48) - 1  # java.util.Random keeps a 48-bit state


def step(state: int) -> int:
    # The public rule of java.util.Random.
    return (state * 0x5DEECE66D + 0xB) & MASK


def output(state: int) -> int:
    # nextInt() is the top 32 bits of the state, read as a signed number.
    top = state >> 16
    return top - (1 << 32) if top >= 1 << 31 else top


def predict(scenario) -> int:
    first, second = scenario.outputs(None)["outputs"]
    # The first output shows the top 32 bits of the state. 16 bits stay hidden.
    known = (first & 0xFFFFFFFF) << 16
    for hidden in range(1 << 16):
        state = step(known | hidden)  # the state after the second call, if this guess is right
        if output(state) == second:
            return output(step(state))
    return 0  # no Java state fits these two outputs
