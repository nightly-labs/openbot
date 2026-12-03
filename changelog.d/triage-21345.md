### Fixed

- An agent that sends work to a channel and waits for the result no longer gets automatic
  continuations that repeat "still waiting" messages. It continues when the channel result arrives.
