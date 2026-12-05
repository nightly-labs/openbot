### Fixed

- A new Signal process now reads the state of the old process, or its state file, in short steps.
  Before, a large state stopped all connections for up to 1 second while the new process started.
