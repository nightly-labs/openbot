### Fixed

- Keep one connection to Discord while a Signal server updates. Before, when the new Signal process
  stopped answering during the update, the old and the new process could both stay connected to
  Discord for some minutes.
