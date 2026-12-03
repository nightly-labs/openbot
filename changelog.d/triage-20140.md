### Fixed

- An agent no longer moves to its backup model because a different agent or a routine had a
  temporary provider error, such as an overloaded service or a dropped connection. Only the agent
  whose turn failed moves, for that message, and its next message uses its own model again. After
  a second error, it stays on the backup for 10 minutes. Usage limits, billing and sign-in errors
  still move all agents on that account and model.
- When the model ends a turn with no answer, the switch note now says so, not "Provider error".
