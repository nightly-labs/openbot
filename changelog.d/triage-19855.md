### Fixed

- Keep a hosted server on when a routine is due 1 or 2 minutes after another routine runs. Before,
  the server could go to sleep in the minute that the first routine ran, and the next routines showed
  "Skipped: OpenBot was closed at the scheduled time." Your server does not need an update for this
  fix.
