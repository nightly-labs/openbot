### Fixed

- A message that a local script sends to a busy agent (`openbot-cli run`) now waits for the current
  turn to end and starts a turn of its own. Before, it could join the running turn, and `run --wait`
  could print the answer of the earlier message.
