### Fixed

- On a Mac with the lid closed, routines no longer start in the short wakes that macOS does while it
  sleeps with no network. Before, a routine could start in such a wake, fail with "Can't reach the
  API server (ENOTFOUND)", and the run was lost until its next time. Now, when macOS does not tell
  OpenBot that the Mac woke up, routines wait until the network is back, then a missed time runs one
  time. A routine that uses only a local model also waits for the network in this case.
