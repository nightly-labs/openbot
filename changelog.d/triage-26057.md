### Fixed

- When Claude stops a turn at a spend limit and its usage limit also resets later, the agent now
  moves to another pooled account or to its backup model, or the message waits for the reset. Before,
  the message failed with the "run /usage-credits" error and was lost.
