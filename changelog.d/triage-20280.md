### Fixed

- On Windows, OpenCode agents start again when an installed `opencode.cmd` waits for its input to end
  before it starts OpenCode. Since 0.81.3, OpenBot chose this copy, and the agent stopped with
  "OpenCode did not finish starting within 180 s". OpenBot now uses its own OpenCode in this case.
