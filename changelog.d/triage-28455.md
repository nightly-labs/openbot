### Fixed

- A channel task now moves to the agent's next ready backup model when the agent's model is at a
  limit or is not offered when the task starts, as a direct chat does. Before, the task stopped with
  "The provider could not start this assignment." When no backup model can take over, the task now
  says why. The server must also be on this version.
