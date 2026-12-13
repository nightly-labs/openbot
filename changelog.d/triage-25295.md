### Fixed

- A Claude agent with automatic backup models now moves to its next backup model when Claude stays
  overloaded for 3 retries in a row. Before, the agent waited while Claude retried for some minutes,
  the chat showed no answer, and the backup model did not start. A short overload that stops before
  the third retry keeps the agent on its own model. An agent with no backup model now shows that the
  model is at capacity, and Claude continues to retry.
