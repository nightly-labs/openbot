### Fixed

- When the automatic assignment limit stops a channel task, a "continue" message in the chat now
  starts the task again with a new limit, as the Continue button does. Before, the task stopped
  again at the next handoff.
- A reply to a subtask of a stopped channel task now starts the stopped task again. Before, the
  chat said "Continuing existing work with …" and then nothing started.
