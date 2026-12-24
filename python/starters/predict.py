def predict(scenario) -> int:
    view = scenario.outputs(None)  # call it only once; it returns a dict
    first, second = view["outputs"]  # the first two outputs, as whole numbers
    print(view["generator"], first, second)
    # TODO: work out the third output from the first two.
    return second  # your answer: one whole number
