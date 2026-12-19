### Fixed

- On a Mac with the lid closed, routines no longer start in the short wakes that macOS does while it
  sleeps, also when the network is up in such a wake. Before, a routine could start in such a wake,
  the Mac slept again during the run, and the run could not use its MCP servers. Now, after the Mac
  wakes, routines wait until it has been awake for one minute, then a missed time runs one time.
