### Fixed

- A Claude agent with "While working" set to "Steer" now reacts to a new message in about a second
  while it thinks or prepares a tool. Before, the message waited until the agent's current step, and
  the tool that the step started, were done. A reply that the agent writes in the chat still finishes
  first.
