### Fixed

- A Pi agent that leaves a command running in the background after its turn now gets the result. OpenBot
  keeps the agent's Pi process open while that command runs, for up to 4 hours, instead of stopping it
  after 5 idle minutes.
