### Fixed

- When an agent starts a routine run and then waits for its result, that run now continues the request.
  Before, the wait stayed open after the run completed, until the routine ran again.
