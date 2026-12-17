### Fixed

- An agent that waits for an event, such as the end of a build, no longer continues by itself in
  that chat when a new message comes in. Before, a progress message could start many automatic
  continuations with "The agent stopped before its next step" lines and the same status replies.
  The event still wakes the agent as before.
