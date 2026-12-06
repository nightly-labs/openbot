### Fixed

- When you move a routine from the chat to its own thread, or back, a run that still waits in the
  old place is now cancelled, and the chat shows it as cancelled. Before, that waiting run blocked
  the next scheduled runs, which showed "Skipped: the last run had not finished".
