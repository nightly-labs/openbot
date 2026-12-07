### Fixed

- An agent with automatic backup models now continues its work on the next backup when Claude stops a
  turn with "You're out of usage credits · resets …". Before, the turn stopped halfway when the agent
  had already done work. The chat now says "Usage limit reached", and the agent goes back to its own
  model at the reset time. A spent balance with no reset time shows the error as before.
