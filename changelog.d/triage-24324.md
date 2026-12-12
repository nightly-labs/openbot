### Fixed

- A message to a working agent whose provider or model change waits for its next turn now waits for
  that turn and gets its answer from the new provider or model. Before, the message went into the
  running turn, and the old provider answered it. An answer to the agent's question and the Steer
  button still go into the running turn.
