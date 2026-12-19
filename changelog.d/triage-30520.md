### Fixed

- A Pi agent whose background task (for example from a Pi extension) still runs after its turn now gets
  the result. OpenBot keeps the agent's Pi process open while that task runs, for up to 4 hours, instead
  of stopping it after 5 idle minutes.
