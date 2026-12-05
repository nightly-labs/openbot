### Fixed

- A new Signal process now checks and imports the state of the old process, or its state file, in
  steps of 1000 items. Before, it did all of this in one step, and a large state stopped all
  connections for up to 1 second while the new process started.
