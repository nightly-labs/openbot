### Fixed

- The agent chat no longer keeps a "Waiting for background work…" row after a routine run ends.
  Before, when a routine ended while a slow command or a helper still ran, the row stayed in the
  agent's chat with a growing timer until OpenBot restarted.
